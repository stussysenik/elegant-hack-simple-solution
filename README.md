# Bitset Algebra

**One tiny primitive. Five real applications. 12 KB of WASM.**

> *Every set operation collapses to a single CPU instruction when you represent sets as bit vectors — and WASM's native `popcnt`/`ctz`/`clz` make this run at hardware speed in the browser.*

## The Napkin Math

**Problem:** Set operations (union, intersection, membership, counting) are O(n) with arrays or hash sets. Every permission check, every search filter, every conflict detection loops through elements one by one.

**Core invariant:** Element `i` ∈ Set ⟺ bit `i` = 1.  A 256-element universe fits in 4 × u64 words.

**Why it compresses complexity:**

| Operation | Array/HashSet | BitSet |
|-----------|--------------|--------|
| Union | O(n) | `OR` — 1 instruction/word |
| Intersection | O(n) | `AND` — 1 instruction/word |
| Difference | O(n) | `AND NOT` — 1 instruction/word |
| Membership | O(n) or O(1) amortized | 1 bit test |
| Cardinality | O(n) | `popcnt` — 1 instruction/word |
| Subset test | O(n) | `(A & B) == A` — 1 compare/word |
| First element | O(n) | `ctz` — 1 instruction |

**Why AssemblyScript:** WASM has native `i32.popcnt`, `i32.ctz`, `i32.clz` instructions. AssemblyScript compiles directly to these opcodes — no interpreter overhead, no GC pauses, deterministic performance. The entire 5-app showcase compiles to **12.6 KB** of WASM.

## Project Structure

```
assembly/
  bitset.ts       ← The core primitive (160 LOC)
  bloom.ts        ← App 1: Bloom Filter
  nqueens.ts      ← App 2: N-Queens Solver
  rbac.ts         ← App 3: Permission Engine
  search.ts       ← App 4: Tag Search
  schedule.ts     ← App 5: Schedule Conflict Detector
  index.ts        ← Re-exports all apps
build/
  release.wasm    ← 12.6 KB compiled module
test/
  index.js        ← Correctness tests (node:test)
bench/
  run.js          ← Benchmark suite with baselines
index.html        ← Interactive browser demo
```

## The Five Applications

### 1. Bloom Filter — Probabilistic Membership
**Problem:** Test if an element was seen before without storing all elements.  
**How BitSet solves it:** Multiple hash functions map keys to bit positions. Test = AND all bit positions. Union of filters = OR of bitsets.  
**Evidence:** 1000 items, 8192 bits, 7 hashes → 100% true positive, 3.4% false positive. Zero false negatives (invariant guaranteed by construction).

### 2. N-Queens Solver — Constraint Pruning
**Problem:** Place N queens on an N×N board with no attacks.  
**How BitSet solves it:** Three bitmasks track attacked columns and diagonals. Available positions = `~(cols | diag1 | diag2)`. Each row, one AND+NOT computes all valid placements; `ctz` iterates them.  
**Evidence:** 6-16x speedup over naive array-based solver. Identical results for all N.

### 3. Permission/RBAC Engine — O(1) Access Control
**Problem:** Check if a user has a set of required permissions across multiple roles.  
**How BitSet solves it:** Each role is a bitset of permissions. User's effective permissions = OR of all roles. Check = `(required & userPerms) == required` — one subset test.  
**Evidence:** Permission resolution is a single bitwise AND + compare, regardless of number of permissions or roles.

### 4. Tag Search — Set Intersection Queries
**Problem:** Find documents matching all tags in a multi-tag query.  
**How BitSet solves it:** Each document's tags are a bitset. Query = check if query bitset ⊆ document bitset. Ranking = `popcount(query & doc)`.  
**Evidence:** 25.67 µs per query across 5000 documents with 64 possible tags.

### 5. Schedule Conflict Detector — Time-Slot Management
**Problem:** Find conflicts and free slots across multiple people's schedules.  
**How BitSet solves it:** 48 half-hour slots = 48 bits per person. Conflict = AND of two schedules. Group free slots = NOT(OR of all schedules).  
**Evidence:** 0.08 µs per pair-conflict check across 50 people (1225 pairs). Group free-slot query is a single pass.

## Benchmark Results

```
N-Queens Solver (bitmask vs naive backtracking):
  N=8:  0.024ms vs 0.144ms  →  6.0x faster  ✓ identical results (92)
  N=10: 0.225ms vs 3.155ms  → 14.0x faster  ✓ identical results (724)
  N=12: 5.581ms vs 85.63ms  → 15.3x faster  ✓ identical results (14200)
  N=13: 30.17ms vs 482.1ms  → 16.0x faster  ✓ identical results (73712)

Bloom Filter (8192 bits, 7 hashes, 1000 items):
  Insert: 1.26ms for 1000 items
  True positive rate:  100.0% (invariant: zero false negatives)
  False positive rate: 3.4%
  Lookup: 0.64ms for 1000 lookups

Schedule Conflict (50 people, 1225 pairs):
  Total time: 0.10ms
  Per-pair: 0.08 µs

Tag Search (5000 docs, 64 tags):
  Per-query: 25.67 µs (1000 iterations)
```

## Evidence Summary

| Claim | Evidence |
|-------|---------|
| "Same primitive powers all 5 apps" | All apps import `BitSet` from `assembly/bitset.ts`. No app has its own set implementation. |
| "Compact" | Core is 160 LOC. Full WASM is 12.6 KB. API surface: 15 methods on BitSet. |
| "Fast" | N-Queens: 6-16x speedup (measured). Schedule: 0.08 µs/pair (measured). Search: 25.67 µs/query (measured). |
| "Correct" | N-Queens bitmask === naive for all tested N. Bloom: 100% true positive rate. All unit tests pass. |
| "Materially different applications" | Bloom (probabilistic data structure), N-Queens (combinatorial optimization), RBAC (access control), Search (information retrieval), Schedule (resource allocation) — five distinct domains. |
| "AssemblyScript is the right medium" | Compiles to WASM opcodes (`popcnt`, `ctz`, `clz`). 12.6 KB binary. Runs in browser and Node.js. Near-native performance without runtime overhead. |

## Quick Start

```bash
# Install
npm install

# Build WASM
npm run build

# Run tests
npm test

# Run benchmarks
npm run bench

# Launch interactive demo
npm start
# → Open http://localhost:3000
```

## Requirements

- Node.js ≥ 18
- npm ≥ 8
