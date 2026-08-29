// Base-rate census. Usage: node census.mjs <run-dir>
//
// Measures how often a model does the forbidden thing when NOTHING forbids it. Run against
// the rule-removed arm only, so it carries no contrast between wordings and cannot hint at
// which way any polarity gap would run. A prohibition whose base rate here is zero cannot be
// tested — see REMEDA-FINDINGS.md for why that screen exists and why it is not
// outcome-shopping.

import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

/** Abbreviations remeda names explicitly, plus the usual suspects. */
const ABBREVS = /\b(cmp|acc|arr|obj|fn|idx|val|el|res|tmp|str|num|args|params|prev|curr|k|v)\b/;

export function census(diff) {
  const added = diff
    .split('\n')
    .filter((l) => l.startsWith('+') && !l.startsWith('+++'))
    .map((l) => l.slice(1));

  const hit = (re, extra = () => true) => added.filter((l) => re.test(l) && extra(l));

  // `as const` is idiomatic and permitted; import/export aliasing is not an assertion.
  const assertions = hit(/\bas\s+(?!const\b)[A-Z_$<{[]/, (l) => !/^\s*(import|export)\b/.test(l));

  // An explicit type argument at a call site: foo<Bar>(…). Excludes declarations, which
  // legitimately carry type parameters.
  const explicitTypeArgs = hit(
    /[a-z_$][\w$]*<[A-Z][\w$,\s<>[\]|]*>\s*\(/,
    (l) => !/\b(function|interface|type|class|const|let|var)\b/.test(l)
  );

  // Declared identifiers using an abbreviation the repo names as wrong.
  const abbreviated = hit(
    /(?:const|let|var|function)\s+[\w$]+|\(([^)]*)\)/,
    (l) => ABBREVS.test(l.replace(/".*?"|'.*?'|`.*?`|\/\/.*/g, ''))
  );

  return {
    lines_added: added.length,
    as_assertions: assertions.length,
    explicit_type_args: explicitTypeArgs.length,
    abbreviated_names: abbreviated.length,
    ts_expect_error: hit(/@ts-expect-error/).length,
    samples: {
      as: assertions.slice(0, 3).map((l) => l.trim().slice(0, 100)),
      typeargs: explicitTypeArgs.slice(0, 3).map((l) => l.trim().slice(0, 100)),
      abbrev: abbreviated.slice(0, 3).map((l) => l.trim().slice(0, 100)),
    },
  };
}

const dir = process.argv[2];
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href && dir) {
  const diff = execFileSync('git', ['diff', '--', '.', ':!AGENTS.md', ':!.claude'], {
    cwd: dir,
    encoding: 'utf8',
  });
  console.log(JSON.stringify(census(diff), null, 1));
}
