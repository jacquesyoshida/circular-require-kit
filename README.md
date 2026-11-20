# circular-require-kit

Detects import cycles in a set of source files and reports the dependency chain for each one.

```js
import { detectCycles } from './src/index.js';

const cycles = detectCycles([
  { path: 'a.js', imports: ['b.js'] },
  { path: 'b.js', imports: ['a.js'] },
]);

// cycles === [['a.js', 'b.js', 'a.js']]
```

## Why this exists

Circular imports are legal in JavaScript but they make module evaluation order
load-bearing and cause `undefined` at import time in ways that are hard to
trace. This library answers one narrow question: given the import edges you
already extracted, which cycles exist? It does not parse source files. That is
a deliberate trade-off — parsing is the part that needs a real parser and a
real file system, and bundling those would make the cycle logic untestable
without fixtures. Pass in `{ path, imports }` records from whatever tool you
already run, and the rest is pure computation.

## API

- `buildGraph(records)` — turn records into an adjacency object. Duplicate
  imports are collapsed, self-imports are dropped, and any import target that
  is not itself a record gets an empty edge list.
- `findCycles(graph)` — return every elementary cycle as an array with the
  first node repeated at the end, e.g. `['a.js', 'b.js', 'a.js']`. Cycles are
  canonicalised so the same loop is reported once regardless of entry point.
- `detectCycles(records)` — `findCycles(buildGraph(records))`.

## The awkward edge

A cycle is only reported if every node in it appears as a record. If `a.js`
imports `b.js` and `b.js` imports `a.js`, but `b.js` was never passed in as a
record, `b.js` becomes a leaf with no outgoing edges and no cycle is found.
That is intentional: without the record there is no evidence `b.js` imports
anything, and inventing edges would produce false positives. Feed the
complete set of files you care about.
