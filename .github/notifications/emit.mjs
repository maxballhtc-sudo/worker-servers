// Telegramm-notifications event client v2. No Telegram credentials or dependencies.
import { createHash } from 'node:crypto';
import { readFileSync, appendFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export const HUB = 'maxballhtc-sudo/Telegramm-notifications';
export const MARKER = '<!-- telegramm-notifications inbox v1 -->';
const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const numeric = value => /^\d{1,20}$/.test(String(value ?? ''));
const quiet = path => /\/workflows\/(telegram-events|telegram-notify|notifications|reconcile)\.ya?ml(?:@.*)?$/i.test(path || '');

export function fromGitHub(env, payload) {
  if (payload.repository?.owner?.login?.toLowerCase() !== 'maxballhtc-sudo' || String(payload.repository?.owner?.id) !== '226629838') throw new Error('Unexpected repository owner');
  const repository = payload.repository.full_name;
  if (!numeric(payload.repository.id) || !/^maxballhtc-sudo\/[A-Za-z0-9_.-]+$/i.test(repository)) throw new Error('Invalid repository identity');
  const event = { schema: 2, repository, repository_id: String(payload.repository.id), kind: env.GITHUB_EVENT_NAME, action: payload.action || '', source_run_id: String(env.GITHUB_RUN_ID), source_attempt: String(env.GITHUB_RUN_ATTEMPT || 1) };
  if (!numeric(event.source_run_id) || !numeric(event.source_attempt)) throw new Error('Invalid source run');
  if (event.kind === 'workflow_run') {
    const run = payload.workflow_run;
    if (!run || !numeric(run.id) || quiet(run.path)) return null;
    event.run_id = String(run.id); event.attempt = String(run.run_attempt || 1);
    event.action = payload.action === 'completed' ? 'completed' : 'started';
    event.conclusion = run.conclusion || null;
  } else if (event.kind === 'release') {
    if (!numeric(payload.release?.id) || payload.release.draft) return null;
    event.release_id = String(payload.release.id);
  } else if (['pull_request_target', 'pull_request'].includes(event.kind)) {
    event.kind = 'pull_request'; event.number = String(payload.pull_request?.number || payload.number);
    if (!numeric(event.number)) throw new Error('Invalid pull request');
  } else if (event.kind === 'issues') {
    if (/^\[notify-(state|inbox)\]/.test(payload.issue?.title || '')) return null;
    event.number = String(payload.issue?.number); if (!numeric(event.number)) throw new Error('Invalid issue');
  } else if (event.kind === 'push') {
    event.ref = payload.ref; event.sha = payload.after; event.deleted = !!payload.deleted;
    if (!/^refs\/(heads|tags)\/.{1,250}$/.test(event.ref || '') || !/^[a-f0-9]{40,64}$/.test(event.sha || '')) throw new Error('Invalid push');
  } else if (['create', 'delete'].includes(event.kind)) {
    event.ref = payload.ref; event.ref_type = payload.ref_type;
    if (!['branch', 'tag'].includes(event.ref_type) || typeof event.ref !== 'string' || event.ref.length > 250) return null;
  } else if (event.kind === 'workflow_dispatch') {
    event.kind = 'connection'; event.verify_release = payload.inputs?.verify_release === true || payload.inputs?.verify_release === 'true';
  } else throw new Error('Unsupported source event');
  const identity = event.kind === 'workflow_run' ? [event.repository_id, event.kind, event.run_id, event.attempt, event.action] : [event.repository_id, event.kind, event.source_run_id, event.source_attempt];
  event.event_id = `v2:${hash(identity)}`;
  return event;
}

export async function enqueue(event, token, { fetcher = fetch, report = console.log } = {}) {
  if (!token) throw new Error('Configure NOTIFY_INBOX_TOKEN: owner token scoped to central Issues write');
  const request = async (path, method = 'GET', body) => {
    let response;
    try { response = await fetcher(`https://api.github.com${path}`, { method, headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2026-03-10', 'Content-Type': 'application/json', 'User-Agent': 'telegramm-notifications-event-client' }, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(20000), redirect: 'error' }); }
    catch { throw new Error('GitHub inbox transport failed; retry this source workflow, do not blindly repeat the POST'); }
    if (!response.ok) throw new Error(`GitHub inbox HTTP ${response.status}`);
    return response.json();
  };
  // Source reruns keep the workflow event identity. Closed receipts suppress replays too.
  const recent = await request(`/repos/${HUB}/issues?state=all&sort=created&direction=desc&per_page=100`);
  const existing = recent.find(issue => !issue.pull_request && issue.body?.startsWith(MARKER) && issue.body.includes(`"event_id": "${event.event_id}"`));
  const issue = existing || await request(`/repos/${HUB}/issues`, 'POST', { title: `[notify-inbox] ${event.repository.split('/')[1]} · ${event.kind} ${event.action}`, body: `${MARKER}\n\n\`\`\`json\n${JSON.stringify(event, null, 2)}\n\`\`\`\n` });
  report(`${existing ? 'Already queued' : 'Queued'} central inbox Issue #${issue.number}`);
  return issue;
}

async function main() {
  const file = process.argv[2] === '--file' ? process.argv[3] : null;
  const event = file ? JSON.parse(readFileSync(file, 'utf8')) : fromGitHub(process.env, JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8')));
  if (!event) { console.log('Internal/unsupported notification event skipped.'); return; }
  const issue = await enqueue(event, process.env.NOTIFY_INBOX_TOKEN);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Central Telegram delivery\n\nEvent queued: [Issue #${issue.number}](https://github.com/${HUB}/issues/${issue.number}). Telegram receipt is recorded by the central Actions.\n`);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main().catch(error => { console.error(error.message?.startsWith('GitHub inbox') || error.message?.startsWith('Configure NOTIFY_') ? error.message : 'Event enqueue failed; raw errors and secrets suppressed'); process.exitCode = 1; });
