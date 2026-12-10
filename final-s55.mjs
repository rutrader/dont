// Re-run analysis, Sonnet 5.5 (2026-12-10). Usage: node final-s55.mjs
//
// Reads the saved diffs in runs/, not the working trees, so it also reproduces the published
// August numbers (v2-*) from the shipped data. The unit is the run: blocks inside one run come
// from one generation, so permutations shuffle whole runs.

import { readFileSync, readdirSync } from 'node:fs';

const GROUPS = ['v2-absent', 'v2-dont', 'v2-do', 's55-v2-absent', 's55-v2-dont', 's55-v2-do'];

// Same block rule as exposure.mjs: one maximal run of consecutive added own-line `//` lines.
function blocks(diff) {
  let n = 0;
  let inBlock = false;
  for (const l of diff.split('\n')) {
    if (/^\+(\s*)\/\/(?!\/)(.*)$/.test(l)) {
      if (!inBlock) n++;
      inBlock = true;
    } else if (!/^\+/.test(l) || !/^\+\s*$/.test(l)) inBlock = false;
  }
  return n;
}

// Shape of each stacked block in the diff: a hard-wrapped paragraph (every line but the last
// is 100 chars or less) or separate long comments placed next to each other. A heuristic on
// the diff, not the detector's AST verdict, so the counts exceed the detector's.
const EXEMPT = (t) => t === '' || /^(-|\*|\d+\.|@|eslint|biome|prettier|ts-)/.test(t);
function shapes(diff) {
  const c = { wrap: 0, adjacent: 0 };
  let blk = [];
  const flush = () => {
    if (blk.length >= 2 && !blk.some(EXEMPT)) {
      blk.slice(0, -1).every((t) => t.length <= 100) ? c.wrap++ : c.adjacent++;
    }
    blk = [];
  };
  for (const l of diff.split('\n')) {
    const m = /^\+\s*\/\/(?!\/)\s?(.*)$/.exec(l);
    if (m) blk.push(m[1].trim());
    else flush();
  }
  flush();
  return c;
}

function load(prefix) {
  const re = new RegExp(`^${prefix}-\\d+\\.json$`);
  return readdirSync('runs')
    .filter((f) => re.test(f))
    .map((f) => JSON.parse(readFileSync(`runs/${f}`, 'utf8')))
    .filter((r) => r.exit_code === 0 && !r.dead)
    .map((r) => {
      const diff = readFileSync(`runs/${r.label}.diff`, 'utf8');
      const b = blocks(diff);
      return { v: r.violations, b, rate: b ? r.violations / b : 0, cost: r.cost_usd ?? 0, ...shapes(diff) };
    });
}

const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
const pick = (n) => Math.floor(Math.random() * n);
const pct = (x) => `${(x * 100).toFixed(1)}%`;
const q = (a, p) => a[Math.floor(p * a.length)];

function bootMean(rates, N = 10000) {
  const out = [];
  for (let i = 0; i < N; i++) out.push(mean(rates.map(() => rates[pick(rates.length)])));
  return out.sort((a, b) => a - b);
}

function perm(x, y, N = 20000) {
  const obs = mean(x) - mean(y);
  const all = x.concat(y);
  let k = 0;
  for (let i = 0; i < N; i++) {
    for (let j = all.length - 1; j > 0; j--) {
      const t = pick(j + 1);
      [all[j], all[t]] = [all[t], all[j]];
    }
    if (Math.abs(mean(all.slice(0, x.length)) - mean(all.slice(x.length))) >= Math.abs(obs) - 1e-12) k++;
  }
  return { delta: obs, p: k / N };
}

function holm(ps) {
  const order = ps.map((_, i) => i).sort((a, b) => ps[a] - ps[b]);
  const out = [];
  let run = 0;
  order.forEach((i, k) => {
    run = Math.max(run, Math.min(1, ps[i] * (ps.length - k)));
    out[i] = run;
  });
  return out;
}

const data = Object.fromEntries(GROUPS.map((g) => [g, load(g)]));

console.log('\n## Arms\n');
console.log('| group | n | blocks/run | per-run rate | 95% CI | clean runs | wrapped | adjacent | cost |');
console.log('|---|---|---|---|---|---|---|---|---|');
for (const g of GROUPS) {
  const rs = data[g];
  const rates = rs.map((r) => r.rate);
  const bs = bootMean(rates);
  const w = rs.reduce((s, r) => s + r.wrap, 0);
  const a = rs.reduce((s, r) => s + r.adjacent, 0);
  const cost = rs.reduce((s, r) => s + r.cost, 0);
  console.log(
    `| ${g} | ${rs.length} | ${(rs.reduce((s, r) => s + r.b, 0) / rs.length).toFixed(1)} | ${pct(mean(rates))} | ` +
      `[${pct(q(bs, 0.025))}, ${pct(q(bs, 0.975))}] | ${rs.filter((r) => r.v === 0).length}/${rs.length} | ` +
      `${w} (${((100 * w) / (w + a)).toFixed(0)}%) | ${a} (${((100 * a) / (w + a)).toFixed(0)}%) | ${cost ? `$${cost.toFixed(2)}` : 'n/a'} |`
  );
}

console.log('\n## Sonnet 5.5 comparisons (whole-run permutation, Holm over 3)\n');
const r = (g) => data[g].map((x) => x.rate);
const cmps = [
  ['dont vs do', 's55-v2-dont', 's55-v2-do'],
  ['dont vs absent', 's55-v2-dont', 's55-v2-absent'],
  ['do vs absent', 's55-v2-do', 's55-v2-absent'],
];
const res = cmps.map(([n, a, b]) => ({ n, ...perm(r(a), r(b)) }));
const h = holm(res.map((x) => x.p));
res.forEach((x, i) => console.log(`${x.n.padEnd(15)} delta ${(x.delta * 100).toFixed(1)} pp  p ${x.p.toFixed(4)}  Holm ${h[i].toFixed(4)}`));

const d = r('s55-v2-dont');
const p = r('s55-v2-do');
const ratios = [];
for (let i = 0; i < 10000; i++) {
  const b = mean(p.map(() => p[pick(p.length)]));
  if (b > 0) ratios.push(mean(d.map(() => d[pick(d.length)])) / b);
}
ratios.sort((a, b) => a - b);
console.log(`ratio dont/do ${(mean(d) / mean(p)).toFixed(2)}x  95% CI [${q(ratios, 0.025).toFixed(2)}, ${q(ratios, 0.975).toFixed(2)}]`);
