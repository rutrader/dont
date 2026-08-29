// Final analysis. Raw numbers only.
//
// The unit of independence is the RUN, not the comment block. Blocks within a run share a
// model, a prompt and a single generation, so they are correlated; a Fisher test over
// pooled blocks treats 88 correlated blocks as 88 independent trials and will report a
// p-value far smaller than the data supports. Everything below permutes whole runs.

import { readFileSync } from 'node:fs';

const all = JSON.parse(readFileSync('out-exposure.json', 'utf8')).filter((r) => r.exit_code === 0);
const v2 = all.filter((r) => r.label.startsWith('v2'));
const arms = ['dont', 'do', 'absent', 'pristine'];

const by = {};
for (const a of arms) by[a] = v2.filter((r) => r.arm === a);

/** Per-run rate, undefined when a run created no comment block at all (no exposure). */
const rate = (r) => (r.comment_blocks > 0 ? r.violations / r.comment_blocks : null);

function describe(a) {
  const g = by[a];
  const rs = g.map(rate).filter((x) => x !== null);
  const B = g.reduce((s, r) => s + r.comment_blocks, 0);
  const V = g.reduce((s, r) => s + r.violations, 0);
  const mean = rs.reduce((s, x) => s + x, 0) / rs.length;
  const sd = Math.sqrt(rs.reduce((s, x) => s + (x - mean) ** 2, 0) / (rs.length - 1));
  const sorted = [...rs].sort((x, y) => x - y);
  return {
    arm: a,
    n: g.length,
    blocks: B,
    violations: V,
    pooled: V / B,
    meanRunRate: mean,
    sd,
    se: sd / Math.sqrt(rs.length),
    median: sorted[sorted.length >> 1],
    cleanRuns: rs.filter((x) => x === 0).length,
  };
}

/** Two-sided permutation test on the difference in mean per-run rate. */
function permute(a, b, iters = 200000) {
  const A = by[a].map(rate).filter((x) => x !== null);
  const B = by[b].map(rate).filter((x) => x !== null);
  const pool = [...A, ...B];
  const mean = (x) => x.reduce((s, v) => s + v, 0) / x.length;
  const obs = Math.abs(mean(A) - mean(B));
  let hits = 0;
  // Deterministic LCG so the reported p-value is reproducible from the same inputs.
  let seed = 20260828;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  for (let i = 0; i < iters; i++) {
    const s = [...pool];
    for (let j = s.length - 1; j > 0; j--) {
      const k = Math.floor(rnd() * (j + 1));
      [s[j], s[k]] = [s[k], s[j]];
    }
    if (Math.abs(mean(s.slice(0, A.length)) - mean(s.slice(A.length))) >= obs - 1e-12) hits++;
  }
  return { delta: mean(A) - mean(B), p: (hits + 1) / (iters + 1) };
}

console.log('=== per-run violation rate (violating blocks / comment blocks in that run) ===\n');
console.log('arm         n   blocks  viol   pooled   mean/run     sd    clean runs');
for (const a of arms) {
  const d = describe(a);
  console.log(
    d.arm.padEnd(10) +
      String(d.n).padStart(3) +
      String(d.blocks).padStart(9) +
      String(d.violations).padStart(6) +
      d.pooled.toFixed(3).padStart(9) +
      d.meanRunRate.toFixed(3).padStart(11) +
      d.sd.toFixed(3).padStart(7) +
      `   ${d.cleanRuns}/${d.n}`.padStart(13)
  );
}

console.log('\n=== permutation tests on mean per-run rate (whole runs permuted) ===\n');
// dont-vs-do is the pre-specified primary comparison; the rest are scale and corroboration
// checks. Holm-adjusted across all five is reported anyway, because reporting only the
// uncorrected p for the one comparison the experiment exists to make is how a marginal
// result gets published as a finding.
const tests = [
  ['dont', 'do'],
  ['dont', 'absent'],
  ['do', 'absent'],
  ['pristine', 'dont'],
  ['pristine', 'do'],
].map(([x, y]) => ({ x, y, ...permute(x, y) }));

const order = [...tests].sort((a, b) => a.p - b.p);
let running = 0;
order.forEach((t, i) => {
  running = Math.max(running, Math.min(1, t.p * (order.length - i)));
  t.holm = running;
});

for (const t of tests) {
  console.log(
    `  ${t.x.padEnd(9)} vs ${t.y.padEnd(9)}  delta = ${(t.delta * 100).toFixed(1).padStart(6)} pp` +
      `   p = ${t.p.toFixed(4)}   holm = ${t.holm.toFixed(4)}${t.x === 'dont' && t.y === 'do' ? '   <- primary' : ''}`
  );
}

const d = describe('dont');
const o = describe('do');
const ab = describe('absent');
console.log('\n=== the number ===\n');
console.log(`  compliance gap (dont - do), per-run mean: ${((d.meanRunRate - o.meanRunRate) * 100).toFixed(1)} pp`);
console.log(`  ratio: prohibition violates ${(d.meanRunRate / o.meanRunRate).toFixed(2)}x more per opportunity`);
console.log(`  scale (absent - best arm): ${((ab.meanRunRate - Math.min(d.meanRunRate, o.meanRunRate)) * 100).toFixed(1)} pp`);
console.log(
  `  gap as a fraction of the rule's total effect: ${(
    ((d.meanRunRate - o.meanRunRate) / (ab.meanRunRate - Math.min(d.meanRunRate, o.meanRunRate))) * 100
  ).toFixed(0)}%`
);
