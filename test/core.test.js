import test from 'node:test';
import assert from 'node:assert/strict';
import { buildGraph, findCycles, detectCycles } from '../src/index.js';

test('buildGraph deduplicates repeated imports', () => {
  const graph = buildGraph([
    { path: 'a.js', imports: ['b.js', 'b.js', 'c.js'] },
  ]);
  assert.deepEqual(graph['a.js'], ['b.js', 'c.js']);
});

test('buildGraph ignores self-imports', () => {
  const graph = buildGraph([{ path: 'a.js', imports: ['a.js'] }]);
  assert.deepEqual(graph['a.js'], []);
});

test('buildGraph creates empty entries for unknown import targets', () => {
  const graph = buildGraph([{ path: 'a.js', imports: ['missing.js'] }]);
  assert.deepEqual(graph['missing.js'], []);
});

test('buildGraph rejects records without a string path', () => {
  assert.throws(() => buildGraph([{ imports: [] }]), TypeError);
});

test('findCycles returns a two-node cycle with the first node repeated', () => {
  const graph = buildGraph([
    { path: 'a.js', imports: ['b.js'] },
    { path: 'b.js', imports: ['a.js'] },
  ]);
  const cycles = findCycles(graph);
  assert.equal(cycles.length, 1);
  assert.deepEqual(cycles[0], ['a.js', 'b.js', 'a.js']);
});

test('findCycles canonicalises the rotation so one cycle is reported once', () => {
  // Same cycle, but discovered starting from b.js.
  const graph = buildGraph([
    { path: 'b.js', imports: ['a.js'] },
    { path: 'a.js', imports: ['b.js'] },
  ]);
  const cycles = findCycles(graph);
  assert.equal(cycles.length, 1);
  assert.deepEqual(cycles[0], ['a.js', 'b.js', 'a.js']);
});

test('findCycles finds a three-node cycle', () => {
  const graph = buildGraph([
    { path: 'a.js', imports: ['b.js'] },
    { path: 'b.js', imports: ['c.js'] },
    { path: 'c.js', imports: ['a.js'] },
  ]);
  const cycles = findCycles(graph);
  assert.equal(cycles.length, 1);
  assert.deepEqual(cycles[0], ['a.js', 'b.js', 'c.js', 'a.js']);
});

test('findCycles finds two independent cycles', () => {
  const graph = buildGraph([
    { path: 'a.js', imports: ['b.js'] },
    { path: 'b.js', imports: ['a.js'] },
    { path: 'x.js', imports: ['y.js'] },
    { path: 'y.js', imports: ['x.js'] },
  ]);
  const cycles = findCycles(graph);
  assert.equal(cycles.length, 2);
  const keys = cycles.map((c) => c.join(',')).sort();
  assert.deepEqual(keys, ['a.js,b.js,a.js', 'x.js,y.js,x.js']);
});

test('findCycles does not report a shared dependency as a cycle', () => {
  const graph = buildGraph([
    { path: 'a.js', imports: ['common.js'] },
    { path: 'b.js', imports: ['common.js'] },
    { path: 'common.js', imports: [] },
  ]);
  assert.deepEqual(findCycles(graph), []);
});

test('findCycles returns nothing for an acyclic diamond', () => {
  const graph = buildGraph([
    { path: 'a.js', imports: ['b.js', 'c.js'] },
    { path: 'b.js', imports: ['d.js'] },
    { path: 'c.js', imports: ['d.js'] },
    { path: 'd.js', imports: [] },
  ]);
  assert.deepEqual(findCycles(graph), []);
});

test('findCycles handles a cycle with a tail hanging off it', () => {
  const graph = buildGraph([
    { path: 'entry.js', imports: ['a.js'] },
    { path: 'a.js', imports: ['b.js'] },
    { path: 'b.js', imports: ['a.js'] },
    { path: 'leaf.js', imports: [] },
  ]);
  graph['b.js'].push('leaf.js');
  const cycles = findCycles(graph);
  assert.equal(cycles.length, 1);
  assert.deepEqual(cycles[0], ['a.js', 'b.js', 'a.js']);
});

test('detectCycles is buildGraph + findCycles in one call', () => {
  const cycles = detectCycles([
    { path: 'one.js', imports: ['two.js'] },
    { path: 'two.js', imports: ['one.js'] },
  ]);
  assert.deepEqual(cycles, [['one.js', 'two.js', 'one.js']]);
});
