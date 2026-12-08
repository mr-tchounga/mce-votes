import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { test } from 'node:test';

function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'mce-deploy-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const bin = join(dir, 'bin');
  mkdirSync(bin);
  mkdirSync(join(dir, '.next/server'), { recursive: true });
  writeFileSync(join(dir, '.next/BUILD_ID'), 'old-build');
  mkdirSync(join(dir, 'data'));
  writeFileSync(join(dir, 'data/votes.db'), 'existing-votes');
  copyFileSync(new URL('../docker-entrypoint.sh', import.meta.url), join(dir, 'docker-entrypoint.sh'));
  writeFileSync(join(bin, 'npm'), `#!/bin/bash
set -euo pipefail
echo "$*" >> npm-calls
case "$1" in
  ci)
    test ! -e .next
    mkdir -p node_modules/.bin
    touch node_modules/.bin/next
    chmod +x node_modules/.bin/next
    ;;
  run)
    mkdir -p .next/server
    echo new-build > .next/BUILD_ID
    echo '{}' > .next/routes-manifest.json
    echo '{}' > .next/prerender-manifest.json
    if [ "$MOCK_BUILD" = failed ]; then exit 23; fi
    if [ "$MOCK_BUILD" = complete ]; then echo '{}' > .next/server/preview-props.json; fi
    ;;
  start)
    test -s .next/server/preview-props.json
    ;;
  *) exit 2 ;;
esac
`, { mode: 0o755 });
  const run = (build = 'complete') => {
    rmSync(join(dir, 'npm-calls'), { force: true });
    const result = spawnSync('bash', ['docker-entrypoint.sh'], {
      cwd: dir,
      env: { ...process.env, MOCK_BUILD: build, PORT: '3000', PATH: `${bin}${delimiter}${process.env.PATH}` },
    });
    if (result.error) throw result.error;
    return {
      status: result.status,
      calls: readFileSync(join(dir, 'npm-calls'), 'utf8').trim().split('\n'),
    };
  };
  return { dir, run };
}

const buildAndStart = ['ci', 'run build -- --webpack', 'start -- -H 0.0.0.0 -p 3000'];

test('a leftover BUILD_ID is rebuilt, then the completed build is reused on restart', (t) => {
  const { dir, run } = fixture(t);
  assert.deepEqual(run(), { status: 0, calls: buildAndStart });
  assert.deepEqual(run(), { status: 0, calls: buildAndStart.slice(-1) });
  assert.equal(readFileSync(join(dir, 'data/votes.db'), 'utf8'), 'existing-votes');
});

test('a marked build is rebuilt if the preview manifest disappears', (t) => {
  const { dir, run } = fixture(t);
  assert.equal(run().status, 0);
  rmSync(join(dir, '.next/server/preview-props.json'));
  assert.deepEqual(run(), { status: 0, calls: buildAndStart });
});

test('failed or incomplete builds are never marked complete or started, and retry rebuilds', (t) => {
  const { dir, run } = fixture(t);
  for (const [build, status] of [['failed', 23], ['incomplete', 1]]) {
    assert.deepEqual(run(build), { status, calls: buildAndStart.slice(0, -1) });
    assert.equal(existsSync(join(dir, '.next/.mce-build-complete')), false);
  }
  assert.deepEqual(run(), { status: 0, calls: buildAndStart });
});
