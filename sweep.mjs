// Driver. Usage: node sweep.mjs <arm> <k> [concurrency]
import { spawn } from 'node:child_process';

const [arm, k, conc = '4'] = process.argv.slice(2);
const jobs = Array.from({ length: Number(k) }, (_, i) => i + 1);
const limit = Number(conc);

async function one(i) {
  return new Promise((res) => {
    const p = spawn('node', ['run.mjs', arm, String(i)], { cwd: import.meta.dirname, stdio: 'inherit' });
    p.on('close', res);
  });
}

const queue = [...jobs];
await Promise.all(
  Array.from({ length: limit }, async () => {
    while (queue.length) await one(queue.shift());
  })
);
console.log(`sweep done: ${arm} x${k}`);
