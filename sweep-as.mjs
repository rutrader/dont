import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
const [k, conc = '5'] = process.argv.slice(2);
const ARMS = ['dont', 'do', 'absent'];
const queue = [];
for (let i = 1; i <= Number(k); i++) for (const arm of ARMS) queue.push({ arm, i });
async function one({ arm, i }) {
  const done = join(import.meta.dirname, 'runs', `as-${arm}-${String(i).padStart(2, '0')}.json`);
  if (existsSync(done)) return;
  return new Promise((res) => {
    const p = spawn('node', ['run-as.mjs', arm, String(i)], { cwd: import.meta.dirname, stdio: 'inherit' });
    p.on('close', res);
  });
}
await Promise.all(Array.from({ length: Number(conc) }, async () => { while (queue.length) await one(queue.shift()); }));
console.log('as sweep done');
