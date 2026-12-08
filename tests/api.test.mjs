// End-to-end API test. Run `npm run build` first, then `npm test`. Uses a throwaway database.
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';

const dir = mkdtempSync(join(tmpdir(), 'mce-')), port = 3999, base = `http://localhost:${port}`;
const server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', String(port)], {
  stdio: ['ignore', 'ignore', 'inherit'],
  env: { ...process.env, ADMIN_KEY: 'test-admin-key', SESSION_SECRET: 'x'.repeat(40), DATABASE_URL: `file:${join(dir, 't.db')}` },
});

function client(ip = '10.0.0.1') {
  const jar = {};
  const call = async (path, data, method) => {
    const res = await fetch(base + path, {
      method: method || (data === undefined ? 'GET' : 'POST'),
      headers: { 'Content-Type': 'application/json', 'x-forwarded-for': ip, cookie: Object.entries(jar).map((e) => e.join('=')).join('; ') },
      body: data === undefined ? undefined : JSON.stringify(data),
    });
    for (const c of res.headers.getSetCookie()) { const [k, v] = c.split(';')[0].split('='); jar[k] = v; }
    return { status: res.status, ...(await res.json().catch(() => ({}))) };
  };
  return call;
}

let passed = 0;
const check = (label, condition) => { assert.ok(condition, label); passed++; console.log('ok  ', label); };

try {
  for (let i = 0; ; i++) {
    try { await fetch(base + '/api/categories'); break; } catch (e) { if (i > 50) throw e; await new Promise((r) => setTimeout(r, 200)); }
  }
  const admin = client(), act = (action, p) => admin('/api/admin', { action, ...p });
  check('admin data needs sign-in', (await admin('/api/admin')).status === 401);
  check('wrong admin key refused', (await admin('/api/admin/session', { key: 'nope' })).status === 401);
  check('admin signs in', (await admin('/api/admin/session', { key: 'test-admin-key' })).status === 200);
  check('admin login is recorded', (await admin('/api/admin/access')).entries.some((e) => e.kind === 'admin' && e.action === 'in'));

  await act('addGroup', { name: 'Paroisse A' });
  await act('addGroup', { name: 'Paroisse B' });
  await act('addCategory', { name: 'Single', mode: '' });
  await act('addCategory', { name: 'Multi', mode: 'multiple' });
  await act('addCategory', { name: 'Rating', mode: 'rating' });
  await act('addCategory', { name: 'Secret', mode: 'single', is_private: true });
  let d = await admin('/api/admin');
  const [single, multi, rating, secret] = d.categories, [g1, g2] = d.groups;
  check('category follows event mode', single.eff_mode === 'single');
  check('location follows the event', single.eff_locate === 1 && multi.eff_locate === 1);
  check('private category has a 6-char code', /^[A-Z2-9]{6}$/.test(secret.access_code));
  for (const c of d.categories) for (const n of ['X', 'Y']) await act('addNominee', { name: `${c.name} ${n}`, category_id: c.id, group_id: g1.id });
  d = await admin('/api/admin');
  const noms = (c) => d.nominees.filter((n) => n.category_id === c.id).map((n) => n.id);

  const voter = client('10.0.0.2');
  const geo = { lat: 4.05, lng: 9.7, accuracy: 12 };
  const ballot = (c, extra) => ({ category_id: c.id, first_name: 'Jean', last_name: 'Test', phone: '699000001', group_id: g1.id, ...geo, ...extra });

  check('rating category not ready without criteria', (await voter(`/api/ballot/${rating.id}`)).error === 'not_ready');
  await act('addCriterion', { category_id: rating.id, name: 'Seven', score: 7 });
  check('criteria cannot exceed 100', (await act('addCriterion', { category_id: rating.id, name: 'Too much', score: 94 })).error === 'over100');
  await act('addCriterion', { category_id: rating.id, name: 'Rest', score: 93 });
  const page = await voter(`/api/ballot/${rating.id}`);
  check('rating category ready at 100', page.criteria?.length === 2);
  const [k1, k2] = page.criteria;

  const publicList = JSON.stringify(await voter('/api/categories'));
  check('public list never carries codes', !publicList.includes(secret.access_code) && !publicList.includes('access_code'));

  check('single refuses two nominees', (await voter('/api/vote', ballot(single, { nominees: noms(single) }))).error === 'bad_selection');
  check('foreign nominee refused', (await voter('/api/vote', ballot(single, { nominees: [noms(multi)[0]] }))).error === 'bad_selection');
  check('location required', (await voter('/api/vote', ballot(single, { nominees: [noms(single)[0]], lat: undefined }))).error === 'geo_required');
  check('bad phone refused', (await voter('/api/vote', ballot(single, { nominees: [noms(single)[0]], phone: '123' }))).error === 'bad_phone');
  check('single vote saved', (await voter('/api/vote', ballot(single, { nominees: [noms(single)[0]] }))).status === 200);
  check('a successful vote is recorded', (await admin('/api/admin/access')).entries.some((e) => e.kind === 'vote'
    && e.name === 'Jean Test' && e.phone === '699000001' && e.category === 'Single'));
  check('same number (+237 form) refused', (await voter('/api/vote', ballot(single, { nominees: [noms(single)[1]], phone: '+237 699 000 001' }))).error === 'dup');
  const jeanVote = (await admin('/api/admin/results?q=699000001')).latest.find((b) => b.category === 'Single');
  check('admin can delete a vote so the number can vote again', jeanVote && (await act('removeBallot', { id: jeanVote.id })).ok === true
    && !(await admin('/api/admin/results?q=699000001')).latest.some((b) => b.category === 'Single'));
  const removed = (await admin('/api/admin/results?q=699000001')).deleted.find((b) => b.category === 'Single');
  check('a deleted vote can be restored before that number votes again', removed && removed.taken === false
    && (await act('restoreBallot', { id: removed.id })).ok === true
    && (await admin('/api/admin/results?q=699000001')).latest.some((b) => b.category === 'Single')
    && !(await admin('/api/admin/results?q=699000001')).deleted.some((b) => b.category === 'Single'));
  const restored = (await admin('/api/admin/results?q=699000001')).latest.find((b) => b.category === 'Single');
  check('deleting the restored vote lets the number vote again', (await act('removeBallot', { id: restored.id })).ok === true
    && (await voter('/api/vote', ballot(single, { nominees: [noms(single)[0]] }))).status === 200);
  const blocked = (await admin('/api/admin/results?q=699000001')).deleted.find((b) => b.category === 'Single');
  check('restore is refused once that number has voted again', blocked?.taken === true
    && (await act('restoreBallot', { id: blocked.id })).error === 'voted_again');
  check('category can turn location off', (await act('categorySettings', { id: multi.id, mode: 'multiple', locate: '0' })).status === 200);
  const located = await admin('/api/admin');
  check('that category no longer requires location', located.categories.find((c) => c.id === multi.id).eff_locate === 0);
  check('other categories still inherit location', located.categories.find((c) => c.id === single.id).eff_locate === 1);
  check('vote saved without location', (await voter('/api/vote', ballot(multi, { nominees: noms(multi), lat: undefined, lng: undefined }))).status === 200);

  const [r1, r2] = noms(rating);
  const full = { [r1]: { [k1.id]: '7', [k2.id]: '93' }, [r2]: { [k1.id]: '0', [k2.id]: '50' } };
  check('rating needs every nominee', (await voter('/api/vote', ballot(rating, { scores: { [r1]: full[r1] } }))).error === 'bad_scores');
  check('8 on a criterion of 7 refused', (await voter('/api/vote', ballot(rating, { scores: { ...full, [r1]: { [k1.id]: 8, [k2.id]: 1 } } }))).error === 'bad_scores');
  check('rating requires every nominee by default', (await admin('/api/admin')).categories.find((c) => c.id === rating.id).rate_all === 1);
  check('rating can make nominees optional', (await act('categorySettings', { id: rating.id, mode: 'rating', locate: '', rate_all: 0 })).status === 200);
  check('optional rating refuses a half-scored nominee', (await voter('/api/vote', ballot(rating, { phone: '655111001', scores: { [r1]: { [k1.id]: 7 } } }))).error === 'bad_scores');
  check('optional rating accepts one complete nominee', (await voter('/api/vote', ballot(rating, { phone: '655111001', scores: { [r1]: full[r1] } }))).status === 200);
  check('rating saved', (await voter('/api/vote', ballot(rating, { scores: full }))).status === 200);
  check('rate-all can change after votes', (await act('categorySettings', { id: rating.id, mode: 'rating', locate: '', rate_all: 1 })).status === 200);

  check('locked category shows no nominees', (await voter(`/api/ballot/${secret.id}`)).locked === true);
  check('locked category refuses a vote', (await voter('/api/vote', ballot(secret, { nominees: [noms(secret)[0]] }))).status === 403);
  check('wrong code refused', (await voter(`/api/ballot/${secret.id}/unlock`, { code: 'AAAAAA' })).status === 401);
  check('right code unlocks', (await voter(`/api/ballot/${secret.id}/unlock`, { code: secret.access_code.toLowerCase() })).status === 200);
  check('unlocked page lists nominees', (await voter(`/api/ballot/${secret.id}`)).nominees?.length === 2);
  await act('categoryCode', { id: secret.id });
  check('code reset locks it again', (await voter(`/api/ballot/${secret.id}`)).locked === true);

  // Simultaneous submissions from one number: exactly one is kept.
  const race = await Promise.all([1, 2, 3, 4].map(() => voter('/api/vote', ballot(multi, { phone: '677000002', group_id: g2.id, nominees: [noms(multi)[0]] }))));
  check('concurrent duplicates: one accepted', race.filter((r) => r.status === 200).length === 1 && race.filter((r) => r.error === 'dup').length === 3);

  const res = await admin('/api/admin/results');
  const values = (c) => res.categories.find((x) => x.id === c.id).nominees.map((n) => n.value);
  check('single results count votes', String(values(single)) === '1,0');
  check('multiple results count selections', String(values(multi)) === '2,1');
  check('rating results are averages /100', String(values(rating)) === '100,50');
  check('totals', res.votes === 5 && res.voters === 3);
  check('each vote has the time it was cast', res.latest.every((b) => b.created_at > 0));

  check('a category can be renamed after votes', (await act('categorySettings', { id: single.id, name: 'Single renamed', mode: '', locate: '' })).ok === true
    && (await admin('/api/admin')).categories.find((c) => c.id === single.id).name === 'Single renamed');
  await act('categorySettings', { id: single.id, name: 'Single', mode: '', locate: '' });
  check('a criterion can be renamed without passing 100', (await act('setCriterion', { id: k1.id, name: 'Ponctualité', score: 7 })).ok === true);
  check('criterion points cannot drop below a vote already cast', (await act('setCriterion', { id: k1.id, name: 'Ponctualité', score: 6 })).error === 'score_low');
  check('criterion points still cannot exceed 100', (await act('setCriterion', { id: k2.id, name: 'Rest', score: 94 })).error === 'over100');
  await act('setCriterion', { id: k1.id, name: 'Seven', score: 7 });
  const reorder = (c, ids) => act('reorderCriteria', { category_id: c.id, ids });
  const adminCriteria = async (c) => (await admin('/api/admin')).criteria.filter((k) => k.category_id === c.id);
  check('criteria can be reordered after votes', (await reorder(rating, [k2.id, k1.id])).ok === true
    && String((await adminCriteria(rating)).map((k) => k.id)) === String([k2.id, k1.id]));
  const reorderedBallot = await voter(`/api/ballot/${rating.id}`);
  check('the ballot follows the configured order with the same points', String(reorderedBallot.criteria.map((k) => `${k.id}:${k.score}`))
    === String([`${k2.id}:93`, `${k1.id}:7`]));
  await act('addCategory', { name: 'Ordering fixture', mode: 'rating' });
  const fixture = (await admin('/api/admin')).categories.find((c) => c.name === 'Ordering fixture');
  await act('addCriterion', { category_id: fixture.id, name: 'First', score: 20 });
  await act('addCriterion', { category_id: fixture.id, name: 'Second', score: 30 });
  const [first, second] = await adminCriteria(fixture);
  check('invalid reorder requests leave order unchanged', (await reorder(rating, [k1.id, k1.id])).error === 'invalid'
    && (await reorder(rating, [k1.id])).status === 409
    && (await reorder(rating, [k1.id, first.id])).status === 409
    && String((await adminCriteria(rating)).map((k) => k.id)) === String([k2.id, k1.id]));
  await reorder(fixture, [second.id, first.id]);
  check('a new criterion is appended after a custom order', (await act('addCriterion', { category_id: fixture.id, name: 'Third', score: 50 })).ok === true
    && String((await adminCriteria(fixture)).map((k) => k.name)) === 'Second,First,Third');
  await act('remove', { type: 'category', id: fixture.id });
  const reorderedResults = await admin('/api/admin/results');
  check('reordering preserves ranking totals', String(reorderedResults.categories.find((c) => c.id === rating.id).nominees.map((n) => n.value)) === String(values(rating)));
  const renamed = noms(single)[0];
  check('a nominee can be renamed', (await act('setNomineeName', { id: renamed, name: 'Single Renamed' })).ok === true
    && (await admin('/api/admin')).nominees.find((n) => n.id === renamed).name === 'Single Renamed');
  await act('setNomineeName', { id: renamed, name: 'Single X' });
  check('a nominee can record years, responsibilities and a note', (await act('setNomineeProfile', { id: renamed, years: '6', roles: '- animateur\nchargé de communication', about: 'Papier hygiénique' })).ok === true);
  const profiled = (await admin('/api/admin')).nominees.find((n) => n.id === renamed);
  check('responsibilities are kept as separate lines', profiled.years === 6 && profiled.roles === 'animateur\nchargé de communication' && profiled.about === 'Papier hygiénique');
  const published = (await voter('/api/public')).nominees.find((n) => n.id === renamed);
  check('the public page receives that profile', published.roles === 'animateur\nchargé de communication' && published.about === 'Papier hygiénique');
  const ballotNominee = (await voter(`/api/ballot/${single.id}`)).nominees.find((n) => n.id === renamed);
  check('voters can read the same details on the ballot', ballotNominee.years === published.years
    && ballotNominee.roles === published.roles && ballotNominee.about === published.about);
  check('nominee years stay within range', (await act('setNomineeProfile', { id: renamed, years: 81, roles: '', about: '' })).error === 'invalid');
  await act('setNomineeProfile', { id: renamed, years: '', roles: '', about: '' });
  check('a group can be renamed', (await act('setGroup', { id: g2.id, name: 'Paroisse B2' })).ok === true
    && (await admin('/api/admin')).groups.find((g) => g.id === g2.id).name === 'Paroisse B2');
  await act('setGroup', { id: g2.id, name: 'Paroisse B' });
  check('mode locked once voted', (await act('categorySettings', { id: multi.id, mode: 'single', locate: '0' })).error === 'locked_mode');
  check('location locked once voted', (await act('categorySettings', { id: multi.id, mode: 'multiple', locate: '1' })).error === 'locked_locate');
  check('event mode locked when a default category has votes', (await act('saveEvent', { ...d.settings, mode: 'rating' })).error === 'locked_mode');
  check('event location locked when a default category has votes', (await act('saveEvent', { ...d.settings, locate: 0 })).error === 'locked_locate');
  const multiVotes = res.latest.filter((b) => b.category === 'Multi');
  check('no coordinates stored when location is off', multiVotes.length === 2 && multiVotes.every((b) => b.lat == null && b.lng == null));
  check('voted nominee cannot be deleted', (await act('remove', { type: 'nominee', id: r1 })).error === 'in_use');
  check('used criterion cannot be deleted', (await act('remove', { type: 'criterion', id: k1.id })).error === 'in_use');
  check('used group cannot be deleted', (await act('remove', { type: 'group', id: g1.id })).error === 'in_use');
  await act('addGroup', { name: 'Paroisse C' });
  const g3 = (await admin('/api/admin')).groups.find((g) => g.name === 'Paroisse C');
  await act('addNominee', { name: 'Only C', category_id: single.id, group_id: g3.id });
  check('a parish used only by a nominee cannot be deleted', (await act('remove', { type: 'group', id: g3.id })).error === 'in_use');
  const only = (await admin('/api/admin')).nominees.find((n) => n.name === 'Only C');
  check('a nominee can be moved to another parish', (await act('setNomineeGroup', { id: only.id, group_id: g2.id })).ok === true);
  await act('remove', { type: 'nominee', id: only.id });
  check('an unused parish can be deleted', (await act('remove', { type: 'group', id: g3.id })).ok === true);

  await act('addPerson', { role: 'chief', name: 'Chief', group_id: g1.id });
  const chiefRow = (await admin('/api/admin')).people.find((p) => p.role === 'chief');
  check('a representative can be renamed and moved', (await act('setPerson', { id: chiefRow.id, name: 'Chief B', group_id: g2.id })).ok === true
    && (await admin('/api/admin')).people.find((p) => p.id === chiefRow.id).group_id === g2.id);
  await act('setPerson', { id: chiefRow.id, name: 'Chief', group_id: g1.id });
  await act('addPerson', { role: 'jury', name: 'Judge' });
  d = await admin('/api/admin');
  const chiefId = d.people.find((p) => p.role === 'chief').id;
  const { code } = await act('personCode', { id: chiefId });
  check('person code returned once, never listed', /^[A-Z2-9]{6}$/.test(code) && !JSON.stringify(await admin('/api/admin')).includes(code));
  const chief = client('10.0.0.3');
  check('voter list needs a code', (await chief('/api/access/voters')).status === 401);
  check('representative signs in', (await chief('/api/access', { code })).status === 200);
  const accessSession = await chief('/api/access');
  check('access sessions expire in thirty minutes', accessSession.user?.expires_at > Date.now() + 25 * 60e3
    && accessSession.user.expires_at <= Date.now() + 30 * 60e3 + 5000);
  check('representative login is recorded with the name from the code', (await admin('/api/admin/access')).entries.some((e) => e.kind === 'chief' && e.action === 'in' && e.name === 'Chief'));
  const list = await chief('/api/access/voters');
  check('sees all groups', list.total === 3 && new Set(list.voters.map((v) => v.group_id)).size === 2);
  check('representative never sees choices or location', !/nominee|"lat"|score|ballot/.test(JSON.stringify(list.voters)));
  const juryId = d.people.find((p) => p.role === 'jury').id;
  const { code: juryCode } = await act('personCode', { id: juryId });
  const judge = client('10.0.0.4');
  check('jury signs in', (await judge('/api/access', { code: juryCode })).status === 200);
  check('jury login is recorded with the name from the code', (await admin('/api/admin/access')).entries.some((e) => e.kind === 'jury' && e.action === 'in' && e.name === 'Judge'));
  check('jury sign-out is recorded', (await judge('/api/access', undefined, 'DELETE')).status === 200
    && (await admin('/api/admin/access')).entries.some((e) => e.kind === 'jury' && e.action === 'out' && e.name === 'Judge'));
  check('jury can sign back in after signing out', (await judge('/api/access', { code: juryCode })).status === 200);
  const seen = await judge('/api/access/voters');
  const jean = seen.voters.find((v) => v.phone === '699000001');
  const ratingPick = jean.ballots.find((b) => b.category === 'Rating').picks.find((p) => p.nominee === 'Rating X');
  check('jury sees selections', jean.ballots.some((b) => b.picks.some((p) => p.nominee === 'Single X'))
    && jean.ballots.some((b) => b.picks.map((p) => p.nominee).sort().join() === 'Multi X,Multi Y'));
  check('jury sees rating scores', ratingPick.total === 100 && ratingPick.scores.length === 2);
  check('jury sees saved scores in the new criterion order', String(ratingPick.scores.map((s) => `${s.criterion}:${s.score}`)) === 'Rest:93,Seven:7');
  check('jury does not see location', !/"lat"/.test(JSON.stringify(seen.voters)));
  check('search and group filter', (await chief('/api/access/voters?q=677')).total === 1 && (await chief(`/api/access/voters?group=${g1.id}`)).total === 2);
  check('representative is not admin', (await chief('/api/admin')).status === 401 && (await chief('/api/admin/results')).status === 401);
  await act('personCode', { id: chiefId });
  check('code reset ends the session', (await chief('/api/access/voters')).status === 401);

  const publicRanking = () => voter('/api/ranking');
  check('ranking hidden by default, nothing leaked', (await publicRanking()).enabled === false && !('categories' in (await publicRanking())));
  await act('saveEvent', { ...d.settings, show_ranking: 1, tagline: 'Hello', ends_at: null });
  let rank = await publicRanking();
  const one = rank.categories.find((c) => c.id === single.id);
  check('one ballot shows the ranking, not the raw count', one.enough === true && one.nominees[0].id === noms(single)[0] && one.nominees[0].rank === 1 && one.nominees[0].share === 100 && !('value' in one.nominees[0]));
  for (let i = 0; i < 4; i++) await client(`10.0.1.${i}`)('/api/vote', ballot(multi, { phone: `65500010${i}`, nominees: [noms(multi)[1]] }));
  rank = await publicRanking();
  const m = rank.categories.find((c) => c.id === multi.id);
  check('ranking shows order and share, not raw counts', m.nominees[0].id === noms(multi)[1] && m.nominees[0].rank === 1 && m.nominees[0].share === 83.3 && !('value' in m.nominees[0]));
  check('private category ranking stays closed', rank.categories.find((c) => c.id === secret.id).locked === true && !rank.categories.find((c) => c.id === secret.id).nominees);
  const secretNow = (await admin('/api/admin')).categories.find((c) => c.id === secret.id);
  const insider = client('10.0.0.8');
  check('insider unlocks the private category', (await insider(`/api/ballot/${secret.id}/unlock`, { code: secretNow.access_code })).status === 200);
  check('private category accepts a vote', (await insider('/api/vote', ballot(secret, { phone: '655000111', nominees: [noms(secret)[0]] }))).status === 200);
  check('public ranking can be opened for a private category', (await act('categorySettings', { id: secret.id, mode: 'single', is_private: true, rank_public: 1 })).status === 200);
  const opened = await client('10.0.0.7')('/api/ranking');
  const shown = opened.categories.find((c) => c.id === secret.id);
  check('that ranking is visible without the code', shown.locked !== true && shown.nominees[0].name === 'Secret X' && shown.nominees[0].share === 100 && !JSON.stringify(opened).includes(secretNow.access_code));
  check('a public ranking does not reveal the nominees list', !(await client('10.0.0.7')('/api/public')).nominees.some((n) => n.category_id === secret.id));
  check('private ranking can be closed again', (await act('categorySettings', { id: secret.id, mode: 'single', is_private: true, rank_public: 0 })).status === 200
    && (await client('10.0.0.7')('/api/ranking')).categories.find((c) => c.id === secret.id).locked === true);
  await act('setNomineeProfile', { id: noms(secret)[0], years: 6, roles: 'Mentor', about: 'Category nominee profile' });
  check('public nominees can be opened for a private category', (await act('categorySettings', { id: secret.id, mode: 'single', is_private: true, noms_public: 1 })).status === 200);
  const listed = await client('10.0.0.7')('/api/public');
  check('those nominees are visible without the code', listed.categories.find((c) => c.id === secret.id).locked === true
    && listed.nominees.some((n) => n.name === 'Secret X' && n.category_id === secret.id) && !JSON.stringify(listed).includes(secretNow.access_code));
  check('public nominee visibility includes the full profile', listed.nominees.some((n) => n.id === noms(secret)[0]
    && n.years === 6 && n.roles === 'Mentor' && n.about === 'Category nominee profile'));
  check('seeing nominees does not open voting', (await client('10.0.0.7')(`/api/ballot/${secret.id}`)).locked === true
    && (await client('10.0.0.7')('/api/vote', ballot(secret, { phone: '655000222', nominees: [noms(secret)[1]] }))).status === 403);
  check('private nominees can be hidden again', (await act('categorySettings', { id: secret.id, mode: 'single', is_private: true, noms_public: 0 })).status === 200
    && !(await client('10.0.0.7')('/api/public')).nominees.some((n) => n.category_id === secret.id));
  const home = await voter('/api/public');
  check('welcome data: private nominees withheld, no codes', home.settings.tagline === 'Hello' && !home.nominees.some((n) => n.category_id === secret.id) && !JSON.stringify(home).includes('access_code'));
  check('public nominees show their parish or district', home.nominees.length > 0 && home.nominees.every((n) => n.group_name === 'Paroisse A'));
  const { starts_at, ...eventConfig } = (await admin('/api/admin')).settings;
  check('voting can open immediately without a start date', starts_at === null && home.settings.accepting && !home.settings.scheduled);
  const now = Date.now(), future = now + 60_000, end = now + 120_000;
  check('admin can schedule an opening and closing date', (await act('saveEvent', { ...eventConfig, starts_at: future, ends_at: end })).ok === true);
  const timeVoter = client('10.0.0.10');
  const timedBallot = ballot(single, { phone: '655000999', nominees: [noms(single)[0]] });
  const info = (await timeVoter('/api/public')).settings;
  check('voters can see the upcoming opening date', info.starts_at === future && info.scheduled && !info.accepting);
  check('ballot form is unavailable before the opening date', (await timeVoter(`/api/ballot/${single.id}`)).error === 'not_started');
  const early = await timeVoter('/api/vote', timedBallot);
  check('voting before the opening is refused by the server', early.status === 403 && early.error === 'not_started');
  check('the opening date must precede the closing date', (await act('saveEvent', { ...eventConfig, starts_at: future, ends_at: future })).error === 'voting_dates_order');
  check('a malformed opening date is rejected', (await act('saveEvent', { ...eventConfig, starts_at: 'yesterday' })).error === 'invalid');
  check('omitting the opening date in an update preserves it', (await act('saveEvent', { ...eventConfig, ends_at: end })).ok === true
    && (await admin('/api/admin')).settings.starts_at === future);
  await act('saveEvent', { ...eventConfig, starts_at: now - 60_000, ends_at: end });
  check('voting and the ballot form are available during the scheduled window', (await timeVoter(`/api/ballot/${single.id}`)).status === 200
    && (await timeVoter('/api/vote', timedBallot)).status === 200);
  await act('saveEvent', { ...eventConfig, starts_at: now - 60_000, ends_at: now - 1000 });
  check('voting closes at the closing time', (await timeVoter('/api/vote', timedBallot)).error === 'closed');
  await act('saveEvent', { ...eventConfig, is_open: false, starts_at: future, ends_at: end });
  const paused = (await timeVoter('/api/public')).settings;
  check('the voting switch overrides the schedule', !paused.scheduled && !paused.accepting && (await timeVoter('/api/vote', timedBallot)).error === 'closed');
  check('admin can clear both dates', (await act('saveEvent', { ...eventConfig, starts_at: null, ends_at: null })).ok === true
    && (await timeVoter('/api/public')).settings.accepting);
  check('admin sign-out is recorded', (await admin('/api/admin/session', undefined, 'DELETE')).status === 200
    && (await admin('/api/admin/session', { key: 'test-admin-key' })).status === 200
    && (await admin('/api/admin/access')).entries.some((e) => e.kind === 'admin' && e.action === 'out'));
  check('clearing the access log needs the administrator key', (await admin('/api/admin/access', { key: 'nope' }, 'DELETE')).status === 401
    && (await admin('/api/admin/access')).total > 0);
  check('admin can clear the access log with the key', (await admin('/api/admin/access', { key: 'test-admin-key' }, 'DELETE')).ok === true
    && (await admin('/api/admin/access')).total === 0);

  const guesser = client('10.0.0.9');
  let last;
  for (let i = 0; i < 11; i++) last = await guesser('/api/access', { code: 'ZZZZZZ' });
  check('code guessing is throttled', last.status === 429);
  console.log(`\n${passed} checks passed`);
} catch (e) {
  console.error('FAIL', e.message);
  process.exitCode = 1;
} finally {
  server.kill();
  rmSync(dir, { recursive: true, force: true });
}
