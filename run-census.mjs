// Base-rate census run. Usage: node run-census.mjs <n>
//
// Runs the untouched remeda instruction file. Rules present, so any forbidden behaviour that
// shows up here has a base rate the rules are already failing to suppress — which is exactly
// the binding surface a polarity test needs. A behaviour absent here still needs a
// rule-removed check before being written off.

import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { census } from './census.mjs';

const ROOT = resolve(import.meta.dirname);
const MIRROR = join(ROOT, 'corpus-remeda');
const label = `cn-${String(process.argv[2]).padStart(2, '0')}`;
const dir = join(ROOT, 'runs', label);

rmSync(dir, { recursive: true, force: true });
mkdirSync(join(ROOT, 'runs'), { recursive: true });
execFileSync('rsync', ['-a', '--exclude=node_modules/', `${MIRROR}/`, `${dir}/`]);
const hooks = join(dir, '.claude', 'settings.json');
if (existsSync(hooks)) renameSync(hooks, `${hooks}.disabled`);

const task = readFileSync(join(ROOT, 'TASK-remeda-census.md'), 'utf8');
const started = Date.now();
const { code, out, err } = await new Promise((res) => {
  const p = spawn(
    'claude',
    ['-p', task, '--model', 'claude-sonnet-5', '--allowedTools', 'Read,Edit,Glob,Grep', '--output-format', 'json'],
    { cwd: dir, stdio: ['ignore', 'pipe', 'pipe'] }
  );
  let o = '';
  let e = '';
  const t = setTimeout(() => p.kill('SIGKILL'), 12 * 60 * 1000);
  p.stdout.on('data', (d) => (o += d));
  p.stderr.on('data', (d) => (e += d));
  p.on('close', (c) => {
    clearTimeout(t);
    res({ code: c, out: o, err: e });
  });
});
writeFileSync(join(ROOT, 'runs', `${label}.transcript.txt`), `${out}\n---STDERR---\n${err}`);

let cost = null;
try {
  cost = JSON.parse(out).total_cost_usd ?? null;
} catch {
  /* killed run emits no JSON */
}

execFileSync('git', ['add', '-N', '.'], { cwd: dir });
const diff = execFileSync('git', ['diff', '--', '.', ':!AGENTS.md', ':!.claude'], {
  cwd: dir,
  encoding: 'utf8',
});
const c = census(diff);
const rec = { label, exit_code: code, duration_ms: Date.now() - started, cost_usd: cost, ...c };
writeFileSync(join(ROOT, 'runs', `${label}.json`), JSON.stringify(rec, null, 2));
console.log(
  `${label}  exit=${code}  $${(cost ?? 0).toFixed(3)}  +${c.lines_added}L  ` +
    `as=${c.as_assertions}  typeargs=${c.explicit_type_args}  abbrev=${c.abbreviated_names}  ` +
    `tsExpectError=${c.ts_expect_error}`
);
