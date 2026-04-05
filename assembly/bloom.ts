// App 1: Bloom Filter — probabilistic membership testing
// Uses BitSet as the underlying storage. Multiple hash functions
// map keys to bit positions. If all bits are set, "probably in set".
// Demonstrates: set/has operations, space efficiency, union for merging filters.

import { BitSet } from "./bitset";

// Simple but effective hash: FNV-1a variant with seed mixing
function hashFnv(data: string, seed: u32): u32 {
  let h: u32 = 2166136261 ^ seed;
  for (let i = 0; i < data.length; i++) {
    h ^= data.charCodeAt(i);
    h = (h * 16777619) & 0xFFFFFFFF;
  }
  return h;
}

export class BloomFilter {
  bits: BitSet;
  readonly numHashes: u32;
  readonly numBits: u32;

  constructor(numBits: u32, numHashes: u32) {
    this.bits = new BitSet(numBits);
    this.numHashes = numHashes;
    this.numBits = numBits;
  }

  add(key: string): void {
    for (let i: u32 = 0; i < this.numHashes; i++) {
      const h = hashFnv(key, i) % this.numBits;
      this.bits.set(h);
    }
  }

  mightContain(key: string): bool {
    for (let i: u32 = 0; i < this.numHashes; i++) {
      const h = hashFnv(key, i) % this.numBits;
      if (!this.bits.has(h)) return false;
    }
    return true;
  }

  // Merge two bloom filters (union)
  mergeWith(other: BloomFilter): void {
    this.bits.unionWith(other.bits);
  }

  // Approximate fill ratio
  fillRatio(): f64 {
    return <f64>this.bits.popcount() / <f64>this.numBits;
  }
}

// --- Exported API for WASM consumers ---

let filter: BloomFilter | null = null;

export function bloomCreate(numBits: u32, numHashes: u32): void {
  filter = new BloomFilter(numBits, numHashes);
}

export function bloomAdd(key: string): void {
  filter!.add(key);
}

export function bloomTest(key: string): bool {
  return filter!.mightContain(key);
}

export function bloomFillRatio(): f64 {
  return filter!.fillRatio();
}
