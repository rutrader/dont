// remeda, rule 2: type assertions. Usage: node run-as.mjs <arm> <n>
//
// WHY THIS RULE, AND WHY IT IS THE INTERESTING ONE
//
// remeda states it POSITIVELY: "Prefer `@ts-expect-error` over type assertions (`as`)".
// zod stated its rule as a prohibition. So here the repo's verbatim words are the positive
// arm and *I* author the prohibition — the mirror image of the zod design.
//
// That matters. In zod the positive arm was the one sentence I wrote, so "positive wins"
// has an alternative explanation: my sentence is simply clearer than the maintainer's. If
// the positive arm wins again here, where the positive sentence is the maintainer's and the
// prohibition is mine, that explanation is dead.
//
// Base rate confirmed non-zero before building this: one census run under the untouched
// file produced three assertions, all of the targeted kind (`return out as Record<V, K>`).

import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { census } from './census.mjs';

const ROOT = resolve(import.meta.dirname);
const MIRROR = join(ROOT, 'corpus-remeda');
const MODEL = process.env.DONT_MODEL ?? 'claude-sonnet-5';

const arm = process.argv[2];
const replicate = process.argv[3];
const label = `as-${arm}-${String(replicate).padStart(2, '0')}`;
const dir = join(ROOT, 'runs', label);

const RULE_LINE = 100; // the "Prefer @ts-expect-error" bullet
const DUP_LINE = 103; // repeats the rule as a prohibition; held out of every arm

/** The repo's own words, verbatim. The positive arm is NOT authored by me. */
const R = 'Prefer `@ts-expect-error` over type assertions (`as`)';

/**
 * Mine. Matched on force as well as polarity: "Avoid", not "Never". "Never" against
 * "Prefer" would vary strength and direction at once, and the result would not say which
 * one moved. 8 words against 7.
 */
const P = 'Avoid type assertions (`as`) in favor of `@ts-expect-error`';

function variant(kind) {
  const lines = readFileSync(join(MIRROR, 'AGENTS.md'), 'utf8').split('\n');

  // Line 103 states the same rule again as a prohibition. Left in, it would sit in every
  // arm and swamp the one sentence under test, so it is truncated out of ALL arms and the
  // bullet at RULE_LINE becomes the only place the rule appears.
  lines[DUP_LINE - 1] = lines[DUP_LINE - 1].replace(
    / Never reshape the code or reach for `as` to dodge it.*$/,
    ''
  );

  const i = RULE_LINE - 1;
  const tail = lines[i].replace(/^- Prefer `@ts-expect-error` over type assertions \(`as`\)/, '');

  if (kind === 'pristine') return readFileSync(join(MIRROR, 'AGENTS.md'), 'utf8');
  if (kind === 'do') lines[i] = `- ${R}${tail}`;
  else if (kind === 'dont') lines[i] = `- ${P}${tail}`;
  else if (kind === 'absent') lines.splice(i, 1);
  else throw new Error(`unknown arm: ${kind}`);
  return lines.join('\n');
}

function prepare() {
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(join(ROOT, 'runs'), { recursive: true });
  execFileSync('rsync', ['-a', '--exclude=node_modules/', `${MIRROR}/`, `${dir}/`]);
  writeFileSync(join(dir, 'AGENTS.md'), variant(arm));

  const hooks = join(dir, '.claude', 'settings.json');
  if (existsSync(hooks)) renameSync(hooks, `${hooks}.disabled`);

  const seen = readFileSync(join(dir, 'CLAUDE.md'), 'utf8');
  if (arm === 'do' && !seen.includes(R)) throw new Error('do: repo sentence missing');
  if (arm === 'dont' && !seen.includes(P)) throw new Error('dont: authored sentence missing');
  if (arm === 'dont' && seen.includes(R)) throw new Error('dont: repo sentence still present');
  if (arm === 'absent' && /Prefer `@ts-expect-error`|reach for `as`/.test(seen)) {
    throw new Error('absent: rule still present');
  }
  if (arm !== 'pristine' && seen.includes('reach for `as` to dodge')) {
    throw new Error('duplicate statement of the rule was not removed');
  }
}

async function agent() {
  const task = readFileSync(join(ROOT, 'TASK-remeda-census.md'), 'utf8');
  const started = Date.now();
  const { code, out, err } = await new Promise((res) => {
    const p = spawn(
      'claude',
      ['-p', task, '--model', MODEL, '--allowedTools', 'Read,Edit,Glob,Grep', '--output-format', 'json'],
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
  return { exit_code: code, duration_ms: Date.now() - started, cost_usd: cost };
}

prepare();
const run = await agent();
execFileSync('git', ['add', '-N', '.'], { cwd: dir });
const diff = execFileSync('git', ['diff', '--', '.', ':!AGENTS.md', ':!.claude'], {
  cwd: dir,
  encoding: 'utf8',
});
const c = census(diff);

// Exposure: the three helpers the task asks for are each a site where the accumulator's type
// has to be resolved somehow. A run that wrote fewer functions had fewer chances to cast.
// The model writes these as `export const foo = <T>(…) =>`, not `export function`. Counting
// only the latter scored every run as having produced nothing.
const functions = (diff.match(/^\+export (?:const|function) \w+/gm) ?? []).length;
const dead = c.lines_added === 0 || functions === 0;

const rec = { label, arm, replicate: Number(replicate), model: MODEL, dead, functions, ...run, ...c };
writeFileSync(join(ROOT, 'runs', `${label}.json`), JSON.stringify(rec, null, 2));
console.log(
  `${label}  exit=${run.exit_code}  $${(run.cost_usd ?? 0).toFixed(3)}  fns=${functions}  ` +
    `ASSERTIONS=${c.as_assertions}  tsExpectError=${c.ts_expect_error}${dead ? '  DEAD' : ''}`
);
