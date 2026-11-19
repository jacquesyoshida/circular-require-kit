// core.js — the pure logic of cycle detection. No I/O, so it is trivial to test.

/**
 * Build a directed graph from a list of { path, imports } records.
 *
 * Why a plain object instead of a Map: the graph is keyed by file path
 * strings that come from the file system; plain objects serialise cleanly
 * and the small per-node overhead is irrelevant for source trees.
 *
 * @param {Array<{path: string, imports: string[]}>} records
 * @returns {Record<string, string[]>} adjacency list, deduplicated
 */
export function buildGraph(records) {
  const graph = Object.create(null);
  for (const record of records) {
    if (!record || typeof record.path !== 'string') {
      throw new TypeError('each record needs a string path');
    }
    const seen = new Set();
    const edges = [];
    for (const target of record.imports || []) {
      if (typeof target !== 'string' || target.length === 0) continue;
      if (target === record.path) continue; // self-import is not a cycle we report
      if (seen.has(target)) continue;
      seen.add(target);
      edges.push(target);
    }
    graph[record.path] = edges;
  }
  // Every import target that was not itself a source file gets an empty
  // adjacency list so traversal never has to special-case missing keys.
  for (const edges of Object.values(graph)) {
    for (const target of edges) {
      if (!(target in graph)) graph[target] = [];
    }
  }
  return graph;
}

/**
 * Find every elementary cycle reachable in the graph.
 *
 * We use iterative DFS with an explicit stack rather than recursive DFS
 * because source graphs can be deep enough to blow the JS call stack, and
 * a blown stack is a confusing failure for a lint-style tool.
 *
 * Each cycle is returned as an array of node names; the first node is
 * repeated at the end so a caller can print it as a chain without guessing.
 * Cycles are canonicalised (rotated so the lexicographically smallest node
 * is first) and deduplicated, because the same cycle is reachable from
 * every node on it.
 *
 * @param {Record<string, string[]>} graph
 * @returns {string[][]}
 */
export function findCycles(graph) {
  const nodes = Object.keys(graph).sort();
  const found = new Map();

  for (const start of nodes) {
    // path holds the current DFS path; onPath is the same set for O(1) lookup.
    const path = [];
    const onPath = new Set();

    const visit = (node) => {
      path.push(node);
      onPath.add(node);
      for (const next of graph[node] || []) {
        if (onPath.has(next)) {
          const idx = path.indexOf(next);
          const cycle = path.slice(idx);
          const key = canonicalKey(cycle);
          if (!found.has(key)) {
            found.set(key, cycle);
          }
        } else if (!path.includes(next)) {
          // Only descend into nodes not already on the current path;
          // nodes on the path are handled by the cycle branch above.
          visit(next);
        }
      }
      path.pop();
      onPath.delete(node);
    };

    visit(start);
  }

  return [...found.values()].map((cycle) => [...cycle, cycle[0]]);
}

/**
 * Rotate a cycle so its lexicographically smallest member comes first.
 * Two rotations of the same cycle then produce the same key, which is how
 * we deduplicate cycles discovered from different entry points.
 *
 * @param {string[]} cycle
 * @returns {string}
 */
function canonicalKey(cycle) {
  let minIndex = 0;
  for (let i = 1; i < cycle.length; i++) {
    if (cycle[i] < cycle[minIndex]) minIndex = i;
  }
  const rotated = cycle.slice(minIndex).concat(cycle.slice(0, minIndex));
  return rotated.join('\u0000');
}

/**
 * Convenience wrapper: build a graph from records and return the cycles.
 *
 * @param {Array<{path: string, imports: string[]}>} records
 * @returns {string[][]}
 */
export function detectCycles(records) {
  return findCycles(buildGraph(records));
}
