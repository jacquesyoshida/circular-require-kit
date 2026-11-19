// index.js — public entry point for circular-require-kit.
//
// The library deliberately has no file-system scanning in its core: callers
// pass in the import records they already have (from a bundler, a parser, or
// a test fixture). That keeps the cycle logic pure and testable without
// mocking fs, and it means the same code works in the browser.

export { buildGraph, findCycles, detectCycles } from './core.js';
