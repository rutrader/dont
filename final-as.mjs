// remeda type-assertion rule. Same statistics as the zod analysis: runs are the unit of
// independence, permutation over whole runs, Holm across the reported comparisons.
import { readFileSync, readdirSync } from 'node:fs';

const runs = readdirSync('runs')
  .filter((f) => f.startsWith('as-') && f.endsWith('.json'))
  .map((f) => JSON.parse(readFileSync(`runs/${f}`, 'utf8')))
  .filter((r) => r.exit_code === 0 && !r.dead);

const by = {};
for (const r of runs) (by[r.arm] ??= []).push(r);

function stats(a) {
  const g = by[a] ?? [];
  const v = g.map((r) => r.as_assertions);
  const mean = v.reduce((s, x) => s + x, 0) / v.length;
  const sd = Math.sqrt(v.reduce((s, x) => s + (x - mean) ** 2, 0) / (v.length - 1));
  return {
    n: g.length,
    mean,
    sd,
    clean: v.filter((x) => x === 0).length,
    fns: g.reduce((s, r) => s + r.functions, 0) / g.length,
    tse: g.reduce((s, r) => s + r.ts_expect_error, 0) / g.length,
    cost: g.reduce((s, r) => s + (r.cost_usd ?? 0), 0),
  };
}

function permute(a, b, iters = 200000) {
  const A = (by[a] ?? []).map((r) => r.as_assertions);
  const B = (by[b] ?? []).map((r) => r.as_assertions);
  if (!A.length || !B.length) return { delta: NaN, p: NaN };
  const mean = (x) => x.reduce((s, v) => s + v, 0) / x.length;
  const obs = Math.abs(mean(A) - mean(B));
  const pool = [...A, ...B];
  let seed = 20260829;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  let hits = 0;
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

console.log('arm       n   assertions/run    sd   clean runs   helpers/run   @ts-expect-error/run');
for (const a of ['absent', 'dont', 'do']) {
  const s = stats(a);
  if (!s.n) continue;
  console.log(
    a.padEnd(9) +
      String(s.n).padStart(3) +
      s.mean.toFixed(2).padStart(16) +
      s.sd.toFixed(2).padStart(7) +
      `   ${s.clean}/${s.n}`.padStart(13) +
      s.fns.toFixed(2).padStart(14) +
      s.tse.toFixed(2).padStart(23)
  );
}

console.log('\npermutation tests (whole runs permuted):');
const tests = [
  ['dont', 'do'],
  ['dont', 'absent'],
  ['do', 'absent'],
].map(([x, y]) => ({ x, y, ...permute(x, y) }));
const order = [...tests].sort((a, b) => a.p - b.p);
let run = 0;
order.forEach((t, i) => {
  run = Math.max(run, Math.min(1, t.p * (order.length - i)));
  t.holm = run;
});
for (const t of tests) {
  console.log(
    `  ${t.x.padEnd(7)} vs ${t.y.padEnd(7)}  delta = ${t.delta.toFixed(2).padStart(6)} assertions/run` +
      `   p = ${t.p.toFixed(4)}   holm = ${t.holm.toFixed(4)}` +
      (t.x === 'dont' && t.y === 'do' ? '   <- primary' : '')
  );
}

const d = stats('dont');
const o = stats('do');
const ab = stats('absent');
console.log('\n--- direction ---');
console.log(`  prohibition (mine)      : ${d.mean.toFixed(2)} assertions/run`);
console.log(`  positive (repo verbatim): ${o.mean.toFixed(2)} assertions/run`);
console.log(`  rule absent             : ${ab.mean.toFixed(2)} assertions/run`);
console.log(
  `  ratio dont/do: ${(d.mean / o.mean).toFixed(2)}x` +
    `   ${d.mean > o.mean ? '(prohibition worse — replicates zod)' : '(prohibition better — does NOT replicate)'}`
);
console.log(`\n  cost: $${(d.cost + o.cost + ab.cost).toFixed(2)} over ${runs.length} scored runs`);
