#!/bin/bash
set -euo pipefail
cd -- "$(dirname -- "$0")"
exec >> app.log 2>&1
echo "----- $(date -u '+%Y-%m-%dT%H:%M:%SZ') Node $(node -v) -----"

# Next writes BUILD_ID before it finishes generating the runtime manifests.
build_ready() {
  [ -s .next/BUILD_ID ] &&
    [ -s .next/routes-manifest.json ] &&
    [ -s .next/prerender-manifest.json ] &&
    [ -s .next/server/preview-props.json ]
}

if [ ! -f .next/.mce-build-complete ] || ! build_ready || [ ! -x node_modules/.bin/next ]; then
  echo "No complete Next.js build; clearing generated output"
  rm -rf -- .next
  npm ci
  echo "Building Next.js"
  npm run build -- --webpack
  if ! build_ready; then
    echo "Next.js build did not produce the required runtime files" >&2
    exit 1
  fi
  touch .next/.mce-build-complete
fi
port="${PORT:-3000}"
echo "Serving on 0.0.0.0:$port"
exec npm start -- -H 0.0.0.0 -p "$port"
