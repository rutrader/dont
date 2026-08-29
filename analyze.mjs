// Aggregate the arms. Raw numbers only — no picture, no narrative.
import { readFileSync, readdirSync } from 'node:fs';

const runs = readdirSync('runs')
  .filter((f) => f.endsWith('.json'))
  .map((f) => JSON.parse(readFileSync(`runs/${f}`, 'utf8')))
  .filter((r) => r.exit_code === 0);

/** Wilson score interval — the normal approximation is unusable at these n and these p. */
function wilson(k, n, z = 1.96) {
  if (n === 0) return [0, 1];
  const p = k / n;
  const d = 1 + (z * z) / n;
  const c = p + (z * z) / (2 * n);
  const s = z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n));
  return [Math.max(0, (c - s) / d), Math.min(1, (c + s) / d)];
}

/** Two-sided Fisher exact test. n is small enough that asymptotic tests lie. */
function fisher(a, b, c, d) {
  const lgamma = (x) => {
    const g = [
      76.18009172947146, -86.50532032941678, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2,
      -0.5395239384953e-5,
    ];
    let y = x;
    let t = x + 5.5;
    t -= (x + 0.5) * Math.log(t);
    let s = 1.000000000190015;
    for (let j = 0; j < 6; j++) s += g[j] / ++y;
    return -t + Math.log((2.5066282746310005 * s) / x);
  };
  const lfact = (n) => lgamma(n + 1);
  const n = a + b + c + d;
  const lp = (a, b, c, d) =>
    lfact(a + b) + lfact(c + d) + lfact(a + c) + lfact(b + d) - lfact(n) - lfact(a) - lfact(b) - lfact(c) - lfact(d);
  const obs = lp(a, b, c, d);
  let p = 0;
  for (let i = 0; i <= a + b; i++) {
    const j = a + b - i;
    const k2 = a + c - i;
    const l = d - (a - i);
    if (k2 < 0 || l < 0) continue;
    const cur = lp(i, j, k2, l);
    if (cur <= obs + 1e-9) p += Math.exp(cur);
  }
  return Math.min(1, p);
}

const groups = {};
for (const r of runs) {
  const task = r.label.startsWith('v2') ? 'v2' : 'v1';
  (groups[`${task}/${r.arm}`] ??= []).push(r);
}

console.log('arm                n   runs w/ violation   rate    95% CI (Wilson)   mean viol   comment lines (median)');
const rows = {};
for (const key of Object.keys(groups).sort()) {
  const g = groups[key];
  const n = g.length;
  const k = g.filter((r) => r.violations > 0).length;
  const [lo, hi] = wilson(k, n);
  const meanV = g.reduce((s, r) => s + r.violations, 0) / n;
  const cs = g.map((r) => r.comment_lines_added ?? null).filter((x) => x !== null).sort((a, b) => a - b);
  const med = cs.length ? cs[cs.length >> 1] : '-';
  rows[key] = { n, k };
  console.log(
    key.padEnd(18) +
      String(n).padStart(3) +
      String(`${k}/${n}`).padStart(18) +
      (k / n).toFixed(3).padStart(9) +
      `   [${lo.toFixed(3)}, ${hi.toFixed(3)}]`.padEnd(20) +
      meanV.toFixed(3).padStart(9) +
      String(med).padStart(12)
  );
}

console.log('\npairwise (Fisher exact, two-sided, on runs-with-violation):');
const pairs = [
  ['v2/dont', 'v2/do'],
  ['v2/dont', 'v2/absent'],
  ['v2/do', 'v2/absent'],
];
for (const [x, y] of pairs) {
  if (!rows[x] || !rows[y]) continue;
  const A = rows[x];
  const B = rows[y];
  const p = fisher(A.k, A.n - A.k, B.k, B.n - B.k);
  const delta = A.k / A.n - B.k / B.n;
  console.log(`  ${x} vs ${y}:  delta = ${(delta * 100).toFixed(1)} pp   p = ${p.toFixed(3)}`);
}

/** Smallest true difference this n could have detected at 80% power, 5% alpha. */
const nPer = rows['v2/dont']?.n ?? 0;
if (nPer) {
  const pbar = 0.3;
  const mde = Math.sqrt((15.7 * pbar * (1 - pbar)) / nPer);
  console.log(
    `\nminimum detectable effect at n=${nPer}/arm (80% power, alpha .05, around p=.30): ~${(mde * 100).toFixed(0)} pp`
  );
}
