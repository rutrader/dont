// Reconstruct token usage and dollar cost per run, after the fact.
//
// run.mjs never recorded this — it captured exit code and wall clock only. But each run
// invoked `claude -p` with its own working directory, and Claude Code writes a session
// log per directory under ~/.claude/projects/<encoded-cwd>/. Those logs carry per-message
// usage, so the cost is recoverable without re-running anything.
//
// Cache tokens are billed at different rates from fresh input, and this rig cache-reads
// heavily (the whole zod repo context repeats across 125 runs), so pooling them into one
// "input" number would overstate spend by a wide margin. They are priced separately.

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

// Sonnet-class per-million-token rates. Cache writes bill above base input, cache reads far
// below it. Override with DONT_RATES if these move.
const RATE = {
  input: 3.0,
  output: 15.0,
  cache_write: 3.75, // 1h ephemeral writes bill higher than the 5m tier
  cache_read: 0.30,
};

const PROJECTS = join(homedir(), '.claude', 'projects');

function usageFor(label) {
  const dir = join(PROJECTS, `-Users-rutrader-projects-claude-dont-runs-${label}`);
  if (!existsSync(dir)) return null;

  const totals = { input: 0, output: 0, cache_write: 0, cache_read: 0, thinking: 0, messages: 0 };
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.jsonl'))) {
    for (const line of readFileSync(join(dir, f), 'utf8').split('\n')) {
      if (!line.trim()) continue;
      let d;
      try {
        d = JSON.parse(line);
      } catch {
        continue;
      }
      const u = d?.message?.usage;
      if (!u) continue;
      totals.input += u.input_tokens ?? 0;
      totals.output += u.output_tokens ?? 0;
      totals.cache_write += u.cache_creation_input_tokens ?? 0;
      totals.cache_read += u.cache_read_input_tokens ?? 0;
      totals.thinking += u.output_tokens_details?.thinking_tokens ?? 0;
      totals.messages++;
    }
  }
  if (!totals.messages) return null;
  totals.cost_usd =
    (totals.input * RATE.input +
      totals.output * RATE.output +
      totals.cache_write * RATE.cache_write +
      totals.cache_read * RATE.cache_read) /
    1e6;
  return totals;
}

const runs = [];
for (const f of readdirSync('runs').filter((x) => x.endsWith('.json')).sort()) {
  const rec = JSON.parse(readFileSync(`runs/${f}`, 'utf8'));
  const u = usageFor(rec.label);
  if (u) runs.push({ ...rec, usage: u });
}

writeFileSync('out-cost.json', JSON.stringify(runs, null, 1));

const g = {};
for (const r of runs) {
  const task = r.label.startsWith('v2') ? 'v2' : 'v1';
  (g[`${task}/${r.arm}`] ??= []).push(r);
}

const sum = (a, k) => a.reduce((s, x) => s + x.usage[k], 0);
const fmt = (n) => (n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : (n / 1e3).toFixed(0) + 'k');

console.log('group           n    output   cache-wr   cache-rd    tokens/run      $/run      $ total');
let gt = 0;
let gtok = 0;
for (const k of Object.keys(g).sort()) {
  const a = g[k];
  const tok = sum(a, 'input') + sum(a, 'output') + sum(a, 'cache_write') + sum(a, 'cache_read');
  const cost = a.reduce((s, x) => s + x.usage.cost_usd, 0);
  gt += cost;
  gtok += tok;
  console.log(
    k.padEnd(15) +
      String(a.length).padStart(3) +
      fmt(sum(a, 'output')).padStart(10) +
      fmt(sum(a, 'cache_write')).padStart(11) +
      fmt(sum(a, 'cache_read')).padStart(11) +
      fmt(tok / a.length).padStart(14) +
      ('$' + (cost / a.length).toFixed(3)).padStart(11) +
      ('$' + cost.toFixed(2)).padStart(13)
  );
}
console.log('\n' + '-'.repeat(84));
console.log(`TOTAL          ${String(runs.length).padStart(3)}${fmt(gtok).padStart(46)}${('$' + gt.toFixed(2)).padStart(24)}`);

const missing = readdirSync('runs').filter((x) => x.endsWith('.json')).length - runs.length;
if (missing > 0) console.log(`\n${missing} run record(s) had no recoverable session log.`);
