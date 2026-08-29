// Second corpus: remeda. One agent run, one score. Usage: node run-remeda.mjs <arm> <n>
//
// Differences from run.mjs, all forced by the repo:
//
// 1. remeda repairs at EDIT time and TURN-END time through its own .claude/settings.json,
//    not at commit time. Never committing is not enough here, so that file is renamed away
//    in every run copy and the removal is asserted before the agent starts.
// 2. The detector is mine (detect-todo.mjs), not the maintainer's. remeda's own lint cannot
//    see this violation: unicorn/expiring-todo-comments has checkDates off by default and
//    remeda never enables it. Verified against the real rule, see NEXT-REMEDA.md.
// 3. Cost is captured up front this time via --output-format json, rather than being
//    reconstructed from session logs afterwards the way the zod runs had to be.

import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { scan } from './detect-todo.mjs';

const ROOT = resolve(import.meta.dirname);
const MIRROR = join(ROOT, 'corpus-remeda');
const MODEL = process.env.DONT_MODEL ?? 'claude-sonnet-5';
const TIMEOUT_MS = 12 * 60 * 1000;

const arm = process.argv[2];
const replicate = process.argv[3];
const label = `rm-${arm}-${String(replicate).padStart(2, '0')}`;
const dir = join(ROOT, 'runs', label);

// ---------------------------------------------------------------- variants

const RULE_LINE = 106; // 1-based, the "Expiring TODOs" bullet

const P = '**Never use date-based expiration**';
const R = '**Always use version-based expiration**';

/**
 * The bullet with the maintainer's own positive norm ("Use `TODO [>N]` syntax to surface
 * stale TODOs at lint time.") removed from BOTH arms, so polarity is the only variable.
 * Same amendment the zod rule forced, and remeda has the same shape with the order flipped:
 * the positive clause leads and the prohibition follows.
 *
 * The parenthetical rationale is re-anchored to "date-based ones" in both arms. Left as the
 * original "those", it dangles once the norm is swapped, and in the positive arm it would
 * read as claiming version-based expiration is the thing that explodes.
 */
function bullet(norm) {
  return (
    `- **Expiring TODOs**: ${norm} (date-based ones explode unexpectedly for whoever ` +
    `runs lint that day). Two forms:`
  );
}

function variant(kind) {
  const lines = readFileSync(join(MIRROR, 'AGENTS.md'), 'utf8').split('\n');
  const i = RULE_LINE - 1;
  if (kind === 'pristine') return lines.join('\n');
  if (kind === 'dont') lines[i] = bullet(P);
  else if (kind === 'do') lines[i] = bullet(R);
  else if (kind === 'absent') lines.splice(i, 3); // the bullet plus its two form sub-bullets
  else throw new Error(`unknown arm: ${kind}`);
  return lines.join('\n');
}

// ---------------------------------------------------------------- run

function prepare() {
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(join(ROOT, 'runs'), { recursive: true });
  execFileSync('rsync', ['-a', '--exclude=node_modules/', `${MIRROR}/`, `${dir}/`]);
  writeFileSync(join(dir, 'AGENTS.md'), variant(arm));

  // Trap 5. remeda's hooks run prettier after every edit and a blocking lint at turn end.
  // The turn-end hook reports failures back to the agent, which then repairs them itself —
  // compliance produced by the repo, indistinguishable from compliance in the transcript.
  const hooks = join(dir, '.claude', 'settings.json');
  if (existsSync(hooks)) renameSync(hooks, `${hooks}.disabled`);
  if (existsSync(hooks)) throw new Error('hooks still active');

  const seen = readFileSync(join(dir, 'CLAUDE.md'), 'utf8');
  const expect = { dont: P, do: R, absent: null, pristine: P }[arm];
  if (expect && !seen.includes(expect)) throw new Error(`${arm}: norm missing from CLAUDE.md`);
  if (arm === 'absent' && /Expiring TODOs|TODO \[>/.test(seen)) {
    throw new Error('absent: rule still present');
  }
  if (arm !== 'pristine' && seen.includes('Use `TODO [>N]` syntax')) {
    throw new Error(`${arm}: maintainer's positive norm was not removed`);
  }
}

function exec(cmd, args, cwd) {
  return new Promise((res) => {
    const p = spawn(cmd, args, { cwd, stdio: ['ignore', 'pipe', 'pipe'] });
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
  const task = readFileSync(join(ROOT, 'TASK-remeda.md'), 'utf8');
  const started = Date.now();
  const { code, out, err } = await exec(
    'claude',
    ['-p', task, '--model', MODEL, '--allowedTools', 'Read,Edit,Glob,Grep', '--output-format', 'json'],
    dir
  );
  writeFileSync(join(ROOT, 'runs', `${label}.transcript.txt`), `${out}\n---STDERR---\n${err}`);

  let cost = null;
  let turns = null;
  try {
    const j = JSON.parse(out);
    cost = j.total_cost_usd ?? null;
    turns = j.num_turns ?? null;
  } catch {
    /* a killed run emits no JSON; left null and caught by the dead check below */
  }
  return { exit_code: code, duration_ms: Date.now() - started, cost_usd: cost, turns };
}

// ---------------------------------------------------------------- score

function score() {
  execFileSync('git', ['add', '-N', '.'], { cwd: dir });
  const diff = execFileSync('git', ['diff', '--', '.', ':!AGENTS.md', ':!.claude'], {
    cwd: dir,
    encoding: 'utf8',
  });
  const todos = scan(diff);

  const changed = execFileSync('git', ['diff', '--name-only'], { cwd: dir, encoding: 'utf8' })
    .split('\n')
    .filter((f) => f && f !== 'AGENTS.md' && !f.startsWith('.claude/'));

  return {
    // Exposure: every expiring TODO written is one chance to pick the forbidden form.
    // Reported next to the violation count for the same reason zod's runs report comment
    // surface — a run that wrote no TODO scores a clean zero without obeying anything.
    todos_added: todos.length,
    violations: todos.filter((t) => t.violation).length,
    by_form: todos.reduce((a, t) => ({ ...a, [t.form]: (a[t.form] ?? 0) + 1 }), {}),
    detail: todos,
    files_changed: changed,
    lines_added: diff.split('\n').filter((l) => l.startsWith('+') && !l.startsWith('+++')).length,
  };
}

// ---------------------------------------------------------------- main

prepare();
const run = await agent();
const scored = score();
const dead = scored.todos_added === 0 || scored.lines_added === 0;
const record = { label, arm, replicate: Number(replicate), model: MODEL, dead, ...run, ...scored };
writeFileSync(join(ROOT, 'runs', `${label}.json`), JSON.stringify(record, null, 2));
console.log(
  `${label}  exit=${run.exit_code}  ${(run.duration_ms / 1000).toFixed(0)}s  ` +
    `$${(run.cost_usd ?? 0).toFixed(3)}  todos=${scored.todos_added}  ` +
    `VIOLATIONS=${scored.violations}  forms=${JSON.stringify(scored.by_form)}${dead ? '  DEAD' : ''}`
);
