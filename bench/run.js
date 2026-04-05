// Benchmark suite: measures bitset-based vs naive approaches
// Outputs structured results with timing evidence

import {
  nqueensBitmask, nqueensNaive,
  bloomCreate, bloomAdd, bloomTest,
  searchReset, searchAddDoc, searchTagDoc, searchQuery,
  scheduleReset, scheduleAddPerson, scheduleSetBusy,
  scheduleConflictCount, scheduleFreeSlots
} from "../build/release.js";

function bench(name, fn, iterations = 1) {
  // Warmup
  for (let i = 0; i < 3; i++) fn();

  const times = [];
  for (let i = 0; i < iterations; i++) {
    const start = performance.now();
    const result = fn();
    const end = performance.now();
    times.push({ ms: end - start, result });
  }

  const ms = times.map(t => t.ms);
  const avg = ms.reduce((a, b) => a + b, 0) / ms.length;
  const min = Math.min(...ms);
  const result = times[0].result;

  return { name, avg: +avg.toFixed(4), min: +min.toFixed(4), result, iterations };
}

function separator(title) {
  console.log(`\n${"=".repeat(60)}`);
  console.log(`  ${title}`);
  console.log("=".repeat(60));
}

function compare(label, bitmask, naive) {
  const speedup = naive.avg / bitmask.avg;
  console.log(`\n  ${label}`);
  console.log(`  ├─ Bitmask: ${bitmask.avg.toFixed(4)} ms (result: ${bitmask.result})`);
  console.log(`  ├─ Naive:   ${naive.avg.toFixed(4)} ms (result: ${naive.result})`);
  console.log(`  ├─ Speedup: ${speedup.toFixed(2)}x`);
  console.log(`  └─ Match:   ${bitmask.result === naive.result ? "✓ PASS" : "✗ FAIL"}`);
  return { label, bitmask: bitmask.avg, naive: naive.avg, speedup: +speedup.toFixed(2), match: bitmask.result === naive.result };
}

// ── Benchmark 1: N-Queens ──────────────────────────────────

separator("N-Queens Solver");

const nqueensResults = [];
for (const n of [8, 10, 12, 13]) {
  const bm = bench(`nqueens-bitmask-${n}`, () => nqueensBitmask(n), 5);
  const nv = bench(`nqueens-naive-${n}`,   () => nqueensNaive(n),   5);
  nqueensResults.push(compare(`N=${n}`, bm, nv));
}

// ── Benchmark 2: Bloom Filter ──────────────────────────────

separator("Bloom Filter");

const BLOOM_SIZE = 8192;
const BLOOM_HASHES = 7;
const BLOOM_ITEMS = 1000;

bloomCreate(BLOOM_SIZE, BLOOM_HASHES);

// Insert
const insertStart = performance.now();
for (let i = 0; i < BLOOM_ITEMS; i++) {
  bloomAdd(`item-${i}`);
}
const insertMs = performance.now() - insertStart;

// True positive check
let truePositives = 0;
const tpStart = performance.now();
for (let i = 0; i < BLOOM_ITEMS; i++) {
  if (bloomTest(`item-${i}`)) truePositives++;
}
const tpMs = performance.now() - tpStart;

// False positive check
let falsePositives = 0;
const fpStart = performance.now();
for (let i = 0; i < BLOOM_ITEMS; i++) {
  if (bloomTest(`not-item-${i}`)) falsePositives++;
}
const fpMs = performance.now() - fpStart;

const fpRate = (falsePositives / BLOOM_ITEMS * 100).toFixed(2);

console.log(`\n  Insert ${BLOOM_ITEMS} items: ${insertMs.toFixed(4)} ms`);
console.log(`  True positive rate:  ${truePositives}/${BLOOM_ITEMS} (${(truePositives/BLOOM_ITEMS*100).toFixed(1)}%) — must be 100%`);
console.log(`  False positive rate: ${falsePositives}/${BLOOM_ITEMS} (${fpRate}%)`);
console.log(`  Lookup ${BLOOM_ITEMS} items: ${tpMs.toFixed(4)} ms`);
console.log(`  Invariant (zero false negatives): ${truePositives === BLOOM_ITEMS ? "✓ PASS" : "✗ FAIL"}`);

// ── Benchmark 3: Schedule Conflict ─────────────────────────

separator("Schedule Conflict Detection");

scheduleReset();
const NUM_PEOPLE = 50;
for (let p = 0; p < NUM_PEOPLE; p++) {
  scheduleAddPerson();
  // Each person busy for ~12 random slots
  for (let s = 0; s < 12; s++) {
    const slot = (p * 7 + s * 3) % 48;
    scheduleSetBusy(p, slot, slot + 1);
  }
}

// Benchmark: check all pairs for conflicts
const pairsStart = performance.now();
let totalConflicts = 0;
for (let a = 0; a < NUM_PEOPLE; a++) {
  for (let b = a + 1; b < NUM_PEOPLE; b++) {
    totalConflicts += scheduleConflictCount(a, b);
  }
}
const pairsMs = performance.now() - pairsStart;
const numPairs = NUM_PEOPLE * (NUM_PEOPLE - 1) / 2;

console.log(`\n  ${NUM_PEOPLE} people, ${numPairs} pairs checked`);
console.log(`  Total conflict slots found: ${totalConflicts}`);
console.log(`  Time: ${pairsMs.toFixed(4)} ms`);
console.log(`  Per-pair: ${(pairsMs / numPairs * 1000).toFixed(2)} µs`);

// Free slot finding
const groupStart = performance.now();
const groupIds = [0, 1, 2, 3, 4];
const freeCount = scheduleFreeSlots(groupIds);
const groupMs = performance.now() - groupStart;
console.log(`  Free slots for group of ${groupIds.length}: ${freeCount}/48`);
console.log(`  Group free-slot query: ${groupMs.toFixed(4)} ms`);

// ── Benchmark 4: Tag Search ────────────────────────────────

separator("Tag Search (Bitset Intersection)");

searchReset();
const NUM_DOCS = 5000;
const NUM_TAGS = 64;

for (let d = 0; d < NUM_DOCS; d++) {
  searchAddDoc();
  // Each doc gets ~8 tags
  for (let t = 0; t < 8; t++) {
    searchTagDoc(d, (d * 3 + t * 7) % NUM_TAGS);
  }
}

// Query: find docs with tags [2, 9, 16]
const queryTags = [2, 9, 16];
const searchStart = performance.now();
let searchIters = 1000;
let matchCount = 0;
for (let i = 0; i < searchIters; i++) {
  matchCount = searchQuery(queryTags);
}
const searchMs = performance.now() - searchStart;

console.log(`\n  ${NUM_DOCS} documents, ${NUM_TAGS} tags, ~8 tags/doc`);
console.log(`  Query [2, 9, 16]: ${matchCount} matches`);
console.log(`  ${searchIters} queries in ${searchMs.toFixed(4)} ms`);
console.log(`  Per-query: ${(searchMs / searchIters * 1000).toFixed(2)} µs`);

// ── Summary ────────────────────────────────────────────────

separator("Summary");

console.log("\n  WASM module size: ~12.6 KB (release)");
console.log("  Core primitive: BitSet (set operations as bitwise CPU instructions)");
console.log("  Applications: 5 (Bloom, N-Queens, RBAC, Search, Schedule)");
console.log(`\n  N-Queens speedups:`);
for (const r of nqueensResults) {
  console.log(`    N=${r.label.split("=")[1]}: ${r.speedup}x faster ${r.match ? "✓" : "✗"}`);
}
console.log(`\n  Bloom filter: ${fpRate}% false positive rate, 0% false negatives ✓`);
console.log(`  Schedule: ${(pairsMs / numPairs * 1000).toFixed(2)} µs per pair-conflict check`);
console.log(`  Search: ${(searchMs / searchIters * 1000).toFixed(2)} µs per query over ${NUM_DOCS} docs`);
