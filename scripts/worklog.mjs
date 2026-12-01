#!/usr/bin/env node
// Daily private worklog of GitHub activity -> logs/YYYY/MM/YYYY-MM-DD.md
// Failure detail deliberately ignores schedule-triggered workflow runs (daily
// automation noise); only runs tied to pushes/PRs/manual dispatch are written up.

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const API = process.env.GITHUB_BASE_URL || 'https://api.github.com';
const IST_OFFSET_MS = 330 * 60 * 1000; // Asia/Kolkata, +05:30
const FAIL_CONCLUSIONS = new Set(['failure', 'timed_out', 'startup_failure']);
const MAX_REPOS = Number(process.env.MAX_REPOS || 200);
const MAX_FAILURES = Number(process.env.MAX_FAILURES || 15);
const MAX_LOG_JOBS = Number(process.env.MAX_LOG_JOBS || 10);
const DAY_MS = 24 * 60 * 60 * 1000;

const token = process.env.WORKLOG_PAT || process.env.GITHUB_TOKEN;
if (!token) {
  console.error('ERROR: set WORKLOG_PAT (or GITHUB_TOKEN) to a token with repo read access.');
  // Never fail the scheduled job while setup is pending; just skip the day.
  process.exit(process.env.GITHUB_ACTIONS ? 0 : 1);
}

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const dateArg = (args.find((a) => a.startsWith('--date=')) || '').split('=')[1];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function istDateString(d = new Date()) {
  return new Date(d.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
}
function istDayStart(dateStr) {
  return new Date(`${dateStr}T00:00:00.000+05:30`);
}
function istTime(iso) {
  if (!iso) return '';
  return new Date(new Date(iso).getTime() + IST_OFFSET_MS).toISOString().slice(11, 16);
}

const today = istDateString();
const logDate = dateArg && /^\d{4}-\d{2}-\d{2}$/.test(dateArg) ? dateArg : today;
const since = istDayStart(logDate);
const nextDay = new Date(since.getTime() + DAY_MS);
const until = nextDay < new Date() ? nextDay : new Date();

async function request(path) {
  const url = path.startsWith('http') ? path : API + path;
  let lastErr;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url, {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28',
          'User-Agent': 'techpulse-worklog',
        },
      });
      if (res.status === 403 || res.status === 429) {
        const reset = Number(res.headers.get('x-ratelimit-reset') || 0) * 1000;
        const wait = Math.min(Math.max(reset - Date.now(), 2000), 20000);
        if (attempt < 2) {
          await sleep(wait);
          continue;
        }
      }
      if (res.status >= 500 && attempt < 2) {
        await sleep(1000 * (attempt + 1));
        continue;
      }
      return res;
    } catch (e) {
      lastErr = e;
      if (attempt < 2) await sleep(1000 * (attempt + 1));
    }
  }
  throw lastErr || new Error(`request failed: ${url}`);
}

async function json(path, { soft = false } = {}) {
  const res = await request(path);
  if (!res.ok) {
    if (soft && (res.status === 404 || res.status === 409)) return null;
    throw new Error(`${res.status} ${res.statusText} for ${path}`);
  }
  return res.json();
}

async function jsonList(path) {
  const out = [];
  for (let page = 1; page <= 3; page++) {
    const sep = path.includes('?') ? '&' : '?';
    const batch = await json(`${path}${sep}per_page=100&page=${page}`);
    if (!Array.isArray(batch) || batch.length === 0) break;
    out.push(...batch);
    if (batch.length < 100) break;
  }
  return out;
}

async function textOf(path) {
  const res = await request(path);
  return res.ok ? res.text() : '';
}

function oneLine(s) {
  return String(s || '').replace(/\s+/g, ' ').trim();
}

function extractError(raw) {
  if (!raw) return '';
  const lines = raw
    .slice(-6000)
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => /error|fail|exception|fatal|✗/i.test(l) && l.length > 0);
  return [...new Set(lines)].slice(-8).join('\n').slice(-1500);
}

async function main() {
  let login;
  try {
    login = (await json('/user')).login;
  } catch {
    // Installation tokens (GITHUB_TOKEN) cannot call /user; fall back to the owner.
    login = process.env.GITHUB_REPOSITORY_OWNER || process.env.GITHUB_ACTOR;
    if (!login) throw new Error('cannot determine GitHub login; set WORKLOG_PAT');
  }
  process.stderr.write(
    `worklog: ${logDate} IST for ${login}; window ${since.toISOString()} .. ${until.toISOString()}\n`,
  );

  // Author search is UTC-dated, so start one UTC day back and trim client-side.
  const utcStart = since.toISOString().slice(0, 10);
  const q = `author:${login} updated:>=${utcStart}`;
  const [prData, issueData] = await Promise.all([
    json(`/search/issues?q=${encodeURIComponent(`is:pr ${q}`)}&per_page=100`),
    json(`/search/issues?q=${encodeURIComponent(`is:issue ${q}`)}&per_page=100`),
  ]);
  const inWindow = (iso) => Boolean(iso) && new Date(iso) >= since && new Date(iso) <= until;

  const prs = (prData.items || []).filter((i) => inWindow(i.updated_at));
  const issues = (issueData.items || []).filter((i) => inWindow(i.updated_at));

  const prsOpened = prs.filter((p) => inWindow(p.created_at));
  const prsMerged = prs.filter((p) => inWindow(p.pull_request?.merged_at));
  const prsClosed = prs.filter((p) => inWindow(p.closed_at) && !p.pull_request?.merged_at);
  const issuesOpened = issues.filter((i) => inWindow(i.created_at));
  const issuesClosed = issues.filter((i) => inWindow(i.closed_at));

  // Repos touched today (sorted by push time, so stop once we drop below the window).
  const repos = [];
  for (let page = 1; page <= 3; page++) {
    const batch = await json(
      `/user/repos?affiliation=owner,collaborator,organization_member&sort=pushed&direction=desc&per_page=100&page=${page}`,
    );
    let stop = false;
    for (const r of batch) {
      const pushed = r.pushed_at ? new Date(r.pushed_at) : new Date(0);
      if (pushed < since) {
        stop = true;
        break;
      }
      if (r.archived || r.disabled) continue;
      repos.push(r);
      if (repos.length >= MAX_REPOS) {
        stop = true;
        break;
      }
    }
    if (stop || batch.length < 100) break;
  }

  const commitsByRepo = [];
  const failedRuns = [];
  let suppressedScheduled = 0;

  for (const r of repos) {
    const [commits, runData] = await Promise.all([
      jsonList(
        `/repos/${r.full_name}/commits?author=${encodeURIComponent(login)}` +
          `&since=${encodeURIComponent(since.toISOString())}&until=${encodeURIComponent(until.toISOString())}`,
      ),
      json(
        `/repos/${r.full_name}/actions/runs?created=${encodeURIComponent('>=' + since.toISOString())}&per_page=100`,
        { soft: true },
      ),
    ]);

    if (commits.length) {
      commitsByRepo.push({
        name: r.full_name,
        url: r.html_url,
        commits: commits.map((c) => ({
          sha: (c.sha || '').slice(0, 7),
          url: c.html_url,
          message: oneLine(c.commit?.message).slice(0, 200),
          time: istTime(c.commit?.author?.date),
        })),
      });
    }

    for (const run of runData?.workflow_runs || []) {
      if (new Date(run.created_at) < since) continue;
      if (run.event === 'schedule') {
        if (FAIL_CONCLUSIONS.has(run.conclusion)) suppressedScheduled++;
        continue;
      }
      if (!FAIL_CONCLUSIONS.has(run.conclusion)) continue;
      failedRuns.push({
        repo: r.full_name,
        name: run.name,
        branch: run.head_branch,
        conclusion: run.conclusion,
        url: run.html_url,
        time: istTime(run.created_at),
        id: run.id,
      });
    }
  }

  // Pull failure detail for a bounded number of runs.
  let logBudget = MAX_LOG_JOBS;
  for (const f of failedRuns.slice(0, MAX_FAILURES)) {
    const jobs = await json(`/repos/${f.repo}/actions/runs/${f.id}/jobs?per_page=100`, { soft: true });
    const failedJobs = (jobs?.jobs || []).filter((j) => j.conclusion === 'failure');
    f.steps = failedJobs.flatMap((j) =>
      (j.steps || []).filter((s) => s.conclusion === 'failure').map((s) => `${j.name} › ${s.name}`),
    );
    if (logBudget > 0 && failedJobs.length) {
      logBudget--;
      f.excerpt = extractError(await textOf(`/repos/${f.repo}/actions/jobs/${failedJobs[0].id}/logs`));
    }
  }

  const totalCommits = commitsByRepo.reduce((n, r) => n + r.commits.length, 0);
  const md = buildMarkdown({
    login, totalCommits, reposTouched: commitsByRepo.length,
    prsOpened, prsMerged, prsClosed, issuesOpened, issuesClosed,
    commitsByRepo, failedRuns, suppressedScheduled,
  });

  if (dryRun) {
    process.stdout.write(md);
    return;
  }
  const outPath = resolve('logs', logDate.slice(0, 4), logDate.slice(5, 7), `${logDate}.md`);
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, md);
  process.stderr.write(`worklog: wrote ${outPath}\n`);
}

function buildMarkdown(d) {
  const L = [];
  L.push('---');
  L.push(`title: "GitHub worklog — ${logDate}"`);
  L.push(`date: ${logDate}T23:45:00+05:30`);
  L.push(`author: ${d.login}`);
  L.push('private: true');
  L.push('---', '');
  L.push(`_Generated ${logDate} 23:45 IST from GitHub for @${d.login}._`, '');
  L.push('## Summary', '');
  L.push(`- Commits: **${d.totalCommits}** across **${d.reposTouched}** repo(s)`);
  L.push(`- Pull requests: ${d.prsOpened.length} opened · ${d.prsMerged.length} merged · ${d.prsClosed.length} closed`);
  L.push(`- Issues: ${d.issuesOpened.length} opened · ${d.issuesClosed.length} closed`);
  L.push(`- CI failures written up: **${Math.min(d.failedRuns.length, MAX_FAILURES)}** of ${d.failedRuns.length}`);
  if (d.suppressedScheduled) {
    L.push(`- Scheduled automation runs excluded from failure detail: ${d.suppressedScheduled}`);
  }
  L.push('');

  if (d.totalCommits === 0 && d.prsOpened.length === 0 && d.prsMerged.length === 0 &&
      d.prsClosed.length === 0 && d.issuesOpened.length === 0 && d.issuesClosed.length === 0 &&
      d.failedRuns.length === 0) {
    L.push('No GitHub activity recorded today.', '');
    return L.join('\n');
  }

  if (d.commitsByRepo.length) {
    L.push('## Commits', '');
    for (const r of d.commitsByRepo) {
      L.push(`### [${r.name}](${r.url})`, '');
      for (const c of r.commits) {
        L.push(`- \`${c.sha}\` ${c.message} — [diff](${c.url}) (${c.time} IST)`);
      }
      L.push('');
    }
  }

  const grouped = (lists) => {
    const m = new Map();
    for (const [tag, items] of lists) {
      for (const it of items) {
        const e = m.get(it.html_url) || { item: it, tags: [] };
        if (!e.tags.includes(tag)) e.tags.push(tag);
        m.set(it.html_url, e);
      }
    }
    return [...m.values()];
  };
  const itemLine = (e) =>
    `- ${e.tags.join(' + ')} [${oneLine(e.item.title)}](${e.item.html_url}) · ${e.item.repository_url?.split('/repos/')[1] || ''}`;

  const prRows = grouped([['merged', d.prsMerged], ['closed', d.prsClosed], ['opened', d.prsOpened]]);
  if (prRows.length) {
    L.push('## Pull requests', '');
    for (const e of prRows) L.push(itemLine(e));
    L.push('');
  }

  const issueRows = grouped([['closed', d.issuesClosed], ['opened', d.issuesOpened]]);
  if (issueRows.length) {
    L.push('## Issues', '');
    for (const e of issueRows) L.push(itemLine(e));
    L.push('');
  }

  if (d.failedRuns.length) {
    L.push('## CI failures', '');
    for (const f of d.failedRuns.slice(0, MAX_FAILURES)) {
      L.push(`### ${f.repo} — ${f.name} (${f.branch || 'n/a'})`, '');
      L.push(`- Run: ${f.conclusion} at ${f.time} IST · [logs](${f.url})`);
      if (f.steps?.length) L.push(`- Failed at: ${f.steps.join('; ')}`);
      if (f.excerpt) {
        L.push('', '```text', f.excerpt, '```');
      }
      L.push('');
    }
  }

  return L.join('\n');
}

main().catch((err) => {
  console.error('worklog failed:', err?.stack || err);
  process.exitCode = 1;
});
