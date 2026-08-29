// Interleaved sweep for the remeda corpus. Usage: node sweep-remeda.mjs <k> <arms> [conc]
// Interleaved by replicate so drift cannot land on whichever arm ran last.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

const [k, armsArg = 'dont,do,absent', conc = '5'] = process.argv.slice(2);
const ARMS = armsArg.split(',');

const queue = [];
for (let i = 1; i <= Number(k); i++) for (const arm of ARMS) queue.push({ arm, i });

async function one({ arm, i }) {
  const done = join(import.meta.dirname, 'runs', `rm-${arm}-${String(i).padStart(2, '0')}.json`);
  if (existsSync(done)) return;
  return new Promise((res) => {
    const p = spawn('node', ['run-remeda.mjs', arm, String(i)], {
      cwd: import.meta.dirname,
      stdio: 'inherit',
    });
    p.on('close', res);
  });
}

await Promise.all(
  Array.from({ length: Number(conc) }, async () => {
    while (queue.length) await one(queue.shift());
  })
);
console.log('remeda sweep done');
