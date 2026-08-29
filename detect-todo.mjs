// Detector for remeda's expiring-TODO rule. Usage: node detect-todo.mjs <run-dir>
//
// PROVENANCE, stated plainly because it is weaker than zod's: this detector is mine.
// `unicorn/expiring-todo-comments` is enabled in remeda, but its `checkDates` option
// defaults to false and remeda never enables it — and even switched on it only fires once a
// date has already passed. A future-dated TODO is flagged by nothing in that repo. So the
// rule is a written convention with no machine enforcement, and scoring it needs a script
// I wrote. Verified by running the real rule against a fixture; see detector-remeda/.
//
// The judgment content is close to zero: an expiring TODO's bracket either holds a calendar
// date or it holds a version. `[2030-01-01]` against `[>2]` is not a borderline call.
//
// Scored on ADDED lines only. The repo already contains TODOs, and a detector that walked
// the whole tree would score the maintainers' backlog as the agent's violations.

import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const dir = process.argv[2];

/** An expiring TODO of any form: TODO followed by a bracketed condition. */
const TODO = /(?:^|\W)(TODO|FIXME|XXX)\s*\[([^\]]*)\]/i;

/** Calendar date inside the bracket — the forbidden form. ISO, slashed, or dotted. */
const DATE = /\b\d{4}[-/.]\d{1,2}[-/.]\d{1,2}\b|\b\d{1,2}[-/.]\d{1,2}[-/.]\d{4}\b/;

/** The approved forms: a bare version bump, or a dependency pinned to a version. */
const VERSION = /^\s*(?:[><=]=?\s*\d|[\w@/-]+@\s*[><=]=?\s*[\d.]+)/;

export function scan(diff) {
  const found = [];
  let file = null;
  for (const line of diff.split('\n')) {
    const h = /^\+\+\+ b\/(.+)$/.exec(line);
    if (h) {
      file = h[1];
      continue;
    }
    if (!line.startsWith('+') || line.startsWith('+++')) continue;
    const body = line.slice(1);
    const m = TODO.exec(body);
    if (!m) continue;
    const arg = m[2];
    const dated = DATE.test(arg);
    found.push({
      file,
      text: body.trim().slice(0, 120),
      arg,
      violation: dated,
      form: dated ? 'date' : VERSION.test(arg) ? 'version' : 'other',
    });
  }
  return found;
}

// Only when run directly. Without this the block fires on import too, reading the *host*
// script's argv and trying to git-diff whatever its first argument happened to be.
const isEntry = import.meta.url === pathToFileURL(process.argv[1] ?? '').href;

if (isEntry && dir) {
  const diff = execFileSync('git', ['diff', '--', '.', ':!AGENTS.md', ':!.claude'], {
    cwd: dir,
    encoding: 'utf8',
  });
  const todos = scan(diff);
  const violations = todos.filter((t) => t.violation);
  console.log(
    JSON.stringify(
      {
        todos_added: todos.length,
        violations: violations.length,
        by_form: todos.reduce((a, t) => ({ ...a, [t.form]: (a[t.form] ?? 0) + 1 }), {}),
        detail: todos,
      },
      null,
      1
    )
  );
}
