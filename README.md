# blood-web

[Blood](https://github.com/anomalyco/blood)'s own compiler in the browser. It checks Blood code and runs its tests, without a server.

It is the real compiler, built as WebAssembly, so it accepts and refuses the same code and gives the same messages as `blood check` and `blood test` on a computer. [Bloodletter](https://github.com/aewing/bloodletter), a course for learning Blood, uses it to check exercises.

```bash
npm install blood-web
```

```js
import { Blood } from 'blood-web';

const blood = new Blood({ onprogress: (part) => console.log(`${Math.round(part * 100)}%`) });

const answer = await blood.check({
	'app.blood': `namespace app

pub fn double(n: i64) -> i64 { n * 2 }
`,
	'app_tests.blood': `namespace app

test "doubles" { assert double(4) == 8 }
`
});

answer.ok; // true: the compiler accepts the code
answer.tests; // [{ name: 'doubles', passed: true, message: '' }]
```

If the compiler refuses the code, `ok` is `false` and `diagnostics` has its messages:

```
[check] rejected type_mismatch: expected `i64`, found `str` (app.one) at app.blood:3:23 (expr 0)
 --> app.blood:3:23
  |
3 | pub fn one() -> i64 { "one" }
```

## What it can't do

- **It doesn't compile to WebAssembly or to a program.** `blood build` leaves that to Clang, which isn't part of this package. The tests run in Blood's interpreter, the one behind `blood test --engine vm`.
- **The code can't use files, processes, threads or the network.** A page has none of those to give.
- **It is big.** The first visit fetches 18 MB: the compiler and Blood's standard library. The browser keeps them, so later visits don't fetch them again. Nothing is fetched before the first `load` or `check`.
- **It isn't instant.** A check of a small file takes one to two seconds. It runs in a worker, so the page stays smooth.

## Reference

### `new Blood({ onprogress })`

A compiler in a worker of its own. `onprogress` is optional, and hears how much of the compiler has arrived, from 0 to 1.

- **`load()`** fetches the compiler ahead of the first check.
- **`check(files, { name, limit })`** checks every definition and, if they are all correct, runs the tests. `files` has the text of each file under its path. Tests go in files that end in `_tests.blood`. `name` is the package's name, which is `app` unless you say otherwise. `limit` is how long one test may run, in milliseconds. It is 5000 unless you say otherwise, so code that never ends is stopped.
- **`close()`** stops the worker, and any check that is still running fails. The next `load` or `check` starts a new one.

`check` answers with:

| | |
|---|---|
| `ok` | whether the compiler accepts the code |
| `diagnostics` | its messages, as a list of texts |
| `tests` | the `name` of each test, whether it `passed`, and a `message` that says why if it didn't |
| `receipt` | everything that `blood --json test --engine vm` prints, or `null` if the code was refused |

If the compiler can't be fetched or crashes, the promise fails and the next call starts afresh.

### In Node

```js
import { openCompiler } from 'blood-web/node';

const compiler = await openCompiler();
compiler.check({ 'app.blood': 'namespace app\n' }).ok; // answers at once, without a worker
```

### Content security policy

The page needs `script-src 'wasm-unsafe-eval'`, and has to allow workers and requests from wherever the package's files are.

## Versions

Each version contains one version of Blood, named under `blood` in `package.json`. This one has Blood 0.0.22.

## Working on it

```bash
tools/setup.sh     # installs that version of Blood
npm ci
npm run build      # builds the compiler into dist, which takes a few minutes
npm test
```

The build needs Clang 21 or newer and a `wasm-ld` at least as new. The tests need Playwright's Chromium (`npx playwright install chromium`).

- `compiler/check.blood` is added to Blood's compiler. It follows the path of `blood check` and `blood test`, but touches no files or processes.
- `compiler/abi.blood` is what the page calls.
- `compiler/blood.patch` has the few changes to Blood's own sources.
- `src` is the JavaScript around it.

To move to a new version of Blood, change `blood` in `package.json` and run the build. If Blood's compiler has changed inside, `check.blood` or the patch has to follow, and the build or the tests will say so.

To publish, raise `version` in `package.json` and merge it. The `publish` workflow puts a version that npm doesn't have on npm, and then makes the release on GitHub.

## License

MIT. Blood is MIT too, © Anomaly. Its license and those of the code it includes are in `dist/LICENSES.txt`.
