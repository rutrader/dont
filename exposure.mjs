// Exposure denominator, computed post hoc from the saved run trees.
//
// Raw comment-LINE counts cannot be the denominator. A compliant run writes one long `//`
// line where a violating run writes three stacked ones, so line count is partly an OUTCOME
// of compliance — dividing by it would launder the effect away.
//
// A comment BLOCK — one maximal run of consecutive own-line `//` lines — is one site where
// the agent decided to explain something. That is exposure: the number of chances the rule
// had to bind. Rate = violating blocks / total blocks.
//
// Approximate on purpose: this counts sites in the diff, while the detector classifies
// prose vs code on the TS AST. The denominator is therefore an upper bound on true
// opportunity, which makes every rate reported against it conservative.

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';

const out = [];
for (const f of readdirSync('runs').filter((x) => x.endsWith('.json')).sort()) {
  const rec = JSON.parse(readFileSync(`runs/${f}`, 'utf8'));
  const dir = `runs/${rec.label}`;
  if (!existsSync(dir)) continue;
  // A run killed by a usage limit or a timeout writes no code, so the detector finds no
  // violation and the run reads as perfect compliance. Dropped here, not just downstream,
  // so no table in this project ever pools a dead run with a real one.
  if (rec.exit_code !== 0) continue;

  let diff = '';
  try {
    diff = execFileSync('git', ['diff', '--', '.', ':!AGENTS.md'], { cwd: dir, encoding: 'utf8' });
  } catch {
    continue;
  }

  let blocks = 0;
  let lines = 0;
  let chars = 0;
  let inBlock = false;
  for (const l of diff.split('\n')) {
    const m = /^\+(\s*)\/\/(?!\/)(.*)$/.exec(l);
    if (m) {
      lines++;
      chars += m[2].trim().length;
      if (!inBlock) blocks++;
      inBlock = true;
    } else if (!/^\+/.test(l) || !/^\+\s*$/.test(l)) {
      inBlock = false;
    }
  }
  out.push({ ...rec, comment_blocks: blocks, comment_lines: lines, comment_chars: chars });
}

writeFileSync('out-exposure.json', JSON.stringify(out, null, 1));

const groups = {};
for (const r of out) {
  const task = r.label.startsWith('v2') ? 'v2' : 'v1';
  (groups[`${task}/${r.arm}`] ??= []).push(r);
}

const sum = (a, k) => a.reduce((s, x) => s + x[k], 0);
console.log('arm                 n   blocks  violating   per-block rate   comment lines   chars/block');
for (const key of Object.keys(groups).sort()) {
  const g = groups[key];
  const B = sum(g, 'comment_blocks');
  const V = sum(g, 'violations');
  console.log(
    key.padEnd(18) +
      String(g.length).padStart(3) +
      String(B).padStart(9) +
      String(V).padStart(11) +
      (B ? (V / B).toFixed(3) : '-').padStart(17) +
      String(sum(g, 'comment_lines')).padStart(16) +
      (B ? (sum(g, 'comment_chars') / B).toFixed(0) : '-').padStart(14)
  );
}
