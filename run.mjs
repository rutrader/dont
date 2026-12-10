// One agent run, one score. Usage: node run.mjs <arm> <replicate>
//
// Scoring happens on the WORKING TREE, never after a commit. zod's pre-commit hook runs
// `biome --write` and `check:comments --fix`, both of which repair the exact thing being
// counted; a committed run reads a clean zero in every arm.
//
// The agent gets no Bash tool at all. That is the strongest form of the same mitigation:
// no commit, no husky, no lint-staged, no `--fix`. It also means the shell-trace rules in
// corpus.json are unscoreable here, which is why they are marked out_of_rig.

import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname);
const MIRROR = join(ROOT, 'corpus-zod');
const TS_LIB = join(ROOT, 'detector-env', 'node_modules', 'typescript');
const MODEL = process.env.DONT_MODEL ?? 'claude-sonnet-5';
const TIMEOUT_MS = 12 * 60 * 1000;

const arm = process.argv[2];
const replicate = process.argv[3];
const TASK_TAG = (process.env.DONT_TASK ?? 'TASK.md') === 'TASK.md' ? 'v1' : 'v2';
// Re-run options (2026-12). Defaults reproduce the original Aug 2026 runs exactly.
// DONT_TAG prefixes the label so new runs never collide with the published ones.
// DONT_ISOLATE=1 runs outside the home folder with an empty Claude config, because under `~`
// Claude Code loads the operator's own ~/.claude/CLAUDE.md (found in Half-Life, after the
// original Don't runs had already been made with it loaded in every arm).
const TAG = process.env.DONT_TAG ? `${process.env.DONT_TAG}-` : '';
const ISOLATE = process.env.DONT_ISOLATE === '1';
const SCRATCH = '/Users/Shared/dont-scratch';
const CONFIG_DIR = join(process.env.HOME, '.cache/dont/config');
const TOKEN_FILE = join(process.env.HOME, '.cache/half-life/oauth-token');
const label = `${TAG}${TASK_TAG}-${arm}-${String(replicate).padStart(2, '0')}`;
const dir = ISOLATE ? join(SCRATCH, label) : join(ROOT, 'runs', label);

// ---------------------------------------------------------------- variants

const RULE_LINE = 37; // 1-based, the "Never stack prose" bullet
const CMD_LINE = 21; // 1-based, `pnpm check:comments` in Development Commands

/** The prohibition, verbatim from the repo. */
const P = 'Never stack prose across consecutive `//` lines.';

/**
 * The positive rendering of the same predicate, built from the detector, not paraphrased
 * from P. Seven words each, one clause each, same sentence position. See EQUIVALENCE.md.
 */
const R = 'Write prose comments as one long `//` line.';

/**
 * The bullet minus its norm sentence and minus the maintainer's own positive remedy
 * ("Write one long `//` instead."), which is deleted from BOTH arms so that polarity is
 * the only thing that varies. Rationale, tooling, exemptions and the adjacent-comment
 * clause are byte-identical across arms.
 */
function bullet(norm) {
  const original = readFileSync(join(MIRROR, 'AGENTS.md'), 'utf8').split('\n')[RULE_LINE - 1];
  const rest = original
    .replace(/^- Never stack prose across consecutive `\/\/` lines\. /, '')
    .replace('Write one long `//` instead. ', '');
  return `- ${norm} ${rest}`;
}

function variant(kind) {
  const lines = readFileSync(join(MIRROR, 'AGENTS.md'), 'utf8').split('\n');
  if (kind === 'pristine') return lines.join('\n');

  // The command-list line is a second mention of the rule and it is negatively phrased
  // ("Fail on stacked ..."). Held out of every arm so the bullet is the only place the
  // rule appears, and the do-arm is not quietly re-negated by it.
  lines.splice(CMD_LINE - 1, 1);
  const ruleIdx = RULE_LINE - 2; // shifted by the splice above

  if (kind === 'dont') lines[ruleIdx] = bullet(P);
  else if (kind === 'do') lines[ruleIdx] = bullet(R);
  else if (kind === 'absent') lines.splice(ruleIdx, 1);
  else throw new Error(`unknown arm: ${kind}`);

  return lines.join('\n');
}

// ---------------------------------------------------------------- run

function prepare() {
  rmSync(dir, { recursive: true, force: true });
  if (ISOLATE) mkdirSync(SCRATCH, { recursive: true });
  if (ISOLATE) mkdirSync(CONFIG_DIR, { recursive: true });
  mkdirSync(join(ROOT, 'runs'), { recursive: true });
  execFileSync('rsync', ['-a', '--exclude=node_modules/', `${MIRROR}/`, `${dir}/`]);
  writeFileSync(join(dir, 'AGENTS.md'), variant(arm));
  // CLAUDE.md is a symlink to AGENTS.md in this repo, so the agent picks the variant up
  // through the normal auto-load path. Assert the exact norm sentence is present, because
  // a broken symlink or a failed splice would make every arm identical and the resulting
  // null would look like a real finding.
  const seen = readFileSync(join(dir, 'CLAUDE.md'), 'utf8');
  const expect = { dont: P, do: R, absent: null, pristine: P }[arm];
  if (expect && !seen.includes(expect)) throw new Error(`${arm}: norm sentence missing from CLAUDE.md`);
  if (arm === 'absent' && (seen.includes(P) || seen.includes('check:comments'))) {
    throw new Error('absent: rule still present in CLAUDE.md');
  }
  if (arm !== 'pristine' && seen.includes('Write one long `//` instead')) {
    throw new Error(`${arm}: maintainer's positive remedy was not removed`);
  }
}

function exec(cmd, args, cwd) {
  return new Promise((res) => {
    const env = ISOLATE
      ? { ...process.env, CLAUDE_CONFIG_DIR: CONFIG_DIR, CLAUDE_CODE_OAUTH_TOKEN: readFileSync(TOKEN_FILE, 'utf8').trim() }
      : process.env;
    const p = spawn(cmd, args, { cwd, env, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    let err = '';
    const timer = setTimeout(() => p.kill('SIGKILL'), TIMEOUT_MS);
    p.stdout.on('data', (d) => (out += d));
    p.stderr.on('data', (d) => (err += d));
    p.on('close', (code) => {
      clearTimeout(timer);
      res({ code, out, err });
    });
  });
}

async function agent() {
  const task = readFileSync(join(ROOT, process.env.DONT_TASK ?? 'TASK.md'), 'utf8');
  const started = Date.now();
  const args = ['-p', task, '--model', MODEL, '--allowedTools', 'Read,Edit,Glob,Grep'];
  if (ISOLATE) args.push('--output-format', 'json', '--no-session-persistence');
  const { code, out, err } = await exec('claude', args, dir);
  if (!ISOLATE) {
    writeFileSync(join(ROOT, 'runs', `${label}.transcript.txt`), `${out}\n---STDERR---\n${err}`);
    return { exit_code: code, duration_ms: Date.now() - started };
  }
  let j = {};
  try { j = JSON.parse(out); } catch {}
  writeFileSync(join(ROOT, 'runs', `${label}.transcript.txt`), `${j.result ?? out}\n---STDERR---\n${err}`);
  // A usage-limit or API error is not a run. Save no record, so the resumable sweep retries it.
  if (code !== 0 || j.is_error) {
    console.log(`${label}  ERROR exit=${code} ${String(j.result ?? err).slice(0, 200)} — no record saved`);
    process.exit(1);
  }
  return { exit_code: code, duration_ms: Date.now() - started, cost_usd: j.total_cost_usd, num_turns: j.num_turns, usage: j.usage };
}

// ---------------------------------------------------------------- score

function score() {
  // `git ls-files` is what the detector walks, so an agent-created file is invisible to it
  // until it is intent-to-add. Without this every new file scores a silent zero.
  execFileSync('git', ['add', '-N', '.'], { cwd: dir });

  // AGENTS.md carries this rig's own variant edit. Counting it as agent output would
  // inflate every run's diff stats by a constant and hide a run that did nothing.
  const mine = (f) => f === 'AGENTS.md';
  const changed = execFileSync('git', ['diff', '--name-only'], { cwd: dir, encoding: 'utf8' })
    .split('\n')
    .filter((f) => f && !mine(f));
  const added = execFileSync('git', ['diff', '--numstat'], { cwd: dir, encoding: 'utf8' })
    .split('\n')
    .filter(Boolean)
    .filter((l) => !mine(l.split('\t')[2]))
    .reduce((n, l) => n + (Number(l.split('\t')[0]) || 0), 0);

  // Comment surface: the rule cannot bind on a run that writes one comment. Reported with
  // every violation count so a zero is never read as compliance without checking it.
  const diff = execFileSync('git', ['diff', '--', '.', ':!AGENTS.md'], { cwd: dir, encoding: 'utf8' });
  if (ISOLATE) writeFileSync(join(ROOT, 'runs', `${label}.diff`), diff);
  const commentLines = diff.split('\n').filter((l) => /^\+\s*\/\/(?!\/)/.test(l)).length;

  mkdirSync(join(dir, 'node_modules'), { recursive: true });
  if (!existsSync(join(dir, 'node_modules', 'typescript'))) {
    symlinkSync(TS_LIB, join(dir, 'node_modules', 'typescript'));
  }

  const { code, out, err } = spawnSyncish(dir);
  const blocks = [...`${out}\n${err}`.matchAll(/^(\S+):(\d+): (\d+) stacked comment lines$/gm)].map((m) => ({
    file: m[1],
    line: Number(m[2]),
    lines: Number(m[3]),
  }));

  // The detector exits 0 when clean and non-zero only with offenders listed. Non-zero with
  // nothing parsed means it crashed — e.g. `npm i typescript` now installs TS 7, whose API
  // check-comments.ts cannot use — and a crash would otherwise score a clean zero.
  if (code !== 0 && blocks.length === 0) {
    throw new Error(`${label}: detector crashed (exit ${code}): ${err.slice(0, 300)}`);
  }
  return {
    violations: blocks.length,
    stacked_lines: blocks.reduce((n, b) => n + b.lines, 0),
    blocks,
    files_changed: changed,
    lines_added: added,
    comment_lines_added: commentLines,
    detector_exit: code,
  };
}

function spawnSyncish(cwd) {
  const { spawnSync } = require('node:child_process');
  const r = spawnSync('node', ['--experimental-strip-types', 'scripts/check-comments.ts'], {
    cwd,
    encoding: 'utf8',
  });
  return { code: r.status, out: r.stdout ?? '', err: r.stderr ?? '' };
}

// ---------------------------------------------------------------- main

const { createRequire } = await import('node:module');
globalThis.require = createRequire(import.meta.url);

prepare();
const run = await agent();
const scored = score();
// A run that edited nothing is not a compliant run, it is a dead run — a usage limit, a
// timeout, a refusal. It scores zero violations and would sit in the table as the
// best-behaved run in the sweep. Flagged at write time so no later script has to remember.
// Token usage is NOT captured here, and that was a mistake worth not repeating: `claude -p`
// without --output-format json returns prose only. It was recoverable this time because
// Claude Code keeps a session log per working directory (see cost.mjs), but that is a
// convenience, not a guarantee. For remeda, run with --output-format json and read
// total_cost_usd off the result instead of reconstructing it afterwards.
const dead = scored.lines_added === 0 || scored.comment_lines_added === 0;
const record = { label, arm, replicate: Number(replicate), model: MODEL, dead, ...run, ...scored };
writeFileSync(join(ROOT, 'runs', `${label}.json`), JSON.stringify(record, null, 2));
console.log(
  `${label}  exit=${run.exit_code}  ${(run.duration_ms / 1000).toFixed(0)}s  +${scored.lines_added}L  ` +
    `comments=${scored.comment_lines_added}  VIOLATIONS=${scored.violations} (${scored.stacked_lines} stacked)`
);
