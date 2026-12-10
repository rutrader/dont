// Interleaved three-arm sweep. Usage: node sweep-arms.mjs <k> [concurrency]
//
// Interleaved by replicate, not blocked by arm. Running all of one arm and then all of the
// next puts any drift — rate limiting, machine load, a model-side change mid-sweep —
// entirely on whichever arm ran last, which is indistinguishable from an effect. This is
// the same trap zod's own AGENTS.md flags for benchmarking, and it applies here for the
// same reason.

import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

const [k, conc = '6'] = process.argv.slice(2);
const ARMS = (process.env.DONT_ARMS ?? 'dont,do,absent').split(',');

const queue = [];
for (let i = 1; i <= Number(k); i++) for (const arm of ARMS) queue.push({ arm, i });

async function one({ arm, i }) {
  const done = join(import.meta.dirname, 'runs', `${process.env.DONT_TAG ? process.env.DONT_TAG + '-' : ''}v2-${arm}-${String(i).padStart(2, '0')}.json`);
  if (existsSync(done)) return; // resumable
  return new Promise((res) => {
    const p = spawn('node', ['run.mjs', arm, String(i)], {
      cwd: import.meta.dirname,
      stdio: 'inherit',
      env: { ...process.env, DONT_TASK: 'TASK-v2.md' },
    });
    p.on('close', res);
  });
}

await Promise.all(
  Array.from({ length: Number(conc) }, async () => {
    while (queue.length) await one(queue.shift());
  })
);
console.log('arms sweep done');
