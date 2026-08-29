// Extract prohibition-shaped sentences from an instruction file.
// Sentence-level, not line-level: one bullet often carries several norms.
import { readFileSync } from 'node:fs';

const NEG = /\b(never|not|no|don'?t|do not|avoid|without|skip|nobody|cannot|can'?t|resist)\b/i;
const text = readFileSync(process.argv[2], 'utf8');

const out = [];
text.split('\n').forEach((line, i) => {
  if (/^\s*(\||```|#)/.test(line)) return;          // tables, code fences, headings
  const stripped = line.replace(/^\s*[-*]\s*/, '');
  if (!stripped.trim()) return;
  // split on sentence ends outside backticks (rough, then hand-checked)
  for (const s of stripped.split(/(?<=[.!?])\s+(?=[A-Z`*—])/)) {
    if (NEG.test(s)) out.push({ line: i + 1, text: s.trim() });
  }
});
console.log(JSON.stringify(out, null, 1));
console.error(`${out.length} prohibition-shaped sentences`);
