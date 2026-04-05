// BitSet: the core primitive
// Represents a set of integers [0, capacity) as a packed bit vector.
// All set operations compile to WASM's native bitwise instructions.
// Invariant: bit i is 1 ⟺ element i ∈ Set

// We use u64 words internally. Each word holds 64 elements.
// For a 256-element universe, that's 4 words — fits in a cache line.

const BITS_PER_WORD: u32 = 64;

export class BitSet {
  // Raw storage: array of u64 words
  data: StaticArray<u64>;
  // Number of bits this set can represent
  readonly capacity: u32;

  constructor(capacity: u32) {
    const words = (capacity + BITS_PER_WORD - 1) / BITS_PER_WORD;
    this.data = new StaticArray<u64>(words);
    this.capacity = capacity;
  }

  // --- Single-element operations ---

  @inline
  set(i: u32): void {
    this.data[i / BITS_PER_WORD] |= (1 as u64) << (i % BITS_PER_WORD);
  }

  @inline
  clear(i: u32): void {
    this.data[i / BITS_PER_WORD] &= ~((1 as u64) << (i % BITS_PER_WORD));
  }

  @inline
  toggle(i: u32): void {
    this.data[i / BITS_PER_WORD] ^= (1 as u64) << (i % BITS_PER_WORD);
  }

  @inline
  has(i: u32): bool {
    return (this.data[i / BITS_PER_WORD] & ((1 as u64) << (i % BITS_PER_WORD))) != 0;
  }

  // --- Bulk set operations (all O(words), i.e. O(capacity/64)) ---

  // Union: this = this | other
  @inline
  unionWith(other: BitSet): void {
    const len = this.data.length;
    for (let w = 0; w < len; w++) {
      unchecked(this.data[w] |= other.data[w]);
    }
  }

  // Intersection: this = this & other
  @inline
  intersectWith(other: BitSet): void {
    const len = this.data.length;
    for (let w = 0; w < len; w++) {
      unchecked(this.data[w] &= other.data[w]);
    }
  }

  // Difference: this = this & ~other
  @inline
  differenceWith(other: BitSet): void {
    const len = this.data.length;
    for (let w = 0; w < len; w++) {
      unchecked(this.data[w] &= ~other.data[w]);
    }
  }

  // Symmetric difference: this = this ^ other
  @inline
  symmetricDifferenceWith(other: BitSet): void {
    const len = this.data.length;
    for (let w = 0; w < len; w++) {
      unchecked(this.data[w] ^= other.data[w]);
    }
  }

  // --- Queries ---

  // Cardinality: count of set bits. Uses WASM's i64.popcnt.
  popcount(): u32 {
    let count: u32 = 0;
    const len = this.data.length;
    for (let w = 0; w < len; w++) {
      count += <u32>popcnt(unchecked(this.data[w]));
    }
    return count;
  }

  // Subset test: is this ⊆ other?
  // Invariant: (A & B) == A ⟺ A ⊆ B
  isSubsetOf(other: BitSet): bool {
    const len = this.data.length;
    for (let w = 0; w < len; w++) {
      if (unchecked((this.data[w] & other.data[w]) != this.data[w])) return false;
    }
    return true;
  }

  // Is the set empty?
  isEmpty(): bool {
    const len = this.data.length;
    for (let w = 0; w < len; w++) {
      if (unchecked(this.data[w]) != 0) return false;
    }
    return true;
  }

  // Count of set bits in intersection with other (without modifying either)
  intersectionCount(other: BitSet): u32 {
    let count: u32 = 0;
    const len = this.data.length;
    for (let w = 0; w < len; w++) {
      count += <u32>popcnt(unchecked(this.data[w] & other.data[w]));
    }
    return count;
  }

  // Find the lowest set bit index, or -1 if empty.
  // Uses WASM's i64.ctz (count trailing zeros).
  firstSet(): i32 {
    const len = this.data.length;
    for (let w = 0; w < len; w++) {
      const word = unchecked(this.data[w]);
      if (word != 0) {
        return <i32>(w * BITS_PER_WORD + <u32>ctz(word));
      }
    }
    return -1;
  }

  // --- Construction helpers ---

  // Clone this bitset
  clone(): BitSet {
    const bs = new BitSet(this.capacity);
    const len = this.data.length;
    for (let w = 0; w < len; w++) {
      unchecked(bs.data[w] = this.data[w]);
    }
    return bs;
  }

  // Clear all bits
  clearAll(): void {
    const len = this.data.length;
    for (let w = 0; w < len; w++) {
      unchecked(this.data[w] = 0);
    }
  }

  // Set all bits up to capacity
  setAll(): void {
    const len = this.data.length;
    for (let w = 0; w < len; w++) {
      unchecked(this.data[w] = ~(0 as u64));
    }
    // Mask off excess bits in the last word
    const excess = this.capacity % BITS_PER_WORD;
    if (excess > 0) {
      unchecked(this.data[len - 1] &= ((1 as u64) << excess) - 1);
    }
  }

  // Invert all bits (complement)
  invert(): void {
    const len = this.data.length;
    for (let w = 0; w < len; w++) {
      unchecked(this.data[w] = ~this.data[w]);
    }
    // Mask off excess bits in the last word
    const excess = this.capacity % BITS_PER_WORD;
    if (excess > 0) {
      unchecked(this.data[len - 1] &= ((1 as u64) << excess) - 1);
    }
  }

  // Equality check
  equals(other: BitSet): bool {
    const len = this.data.length;
    for (let w = 0; w < len; w++) {
      if (unchecked(this.data[w] != other.data[w])) return false;
    }
    return true;
  }

  // --- Static factory: union/intersection that return new sets ---

  static union(a: BitSet, b: BitSet): BitSet {
    const result = a.clone();
    result.unionWith(b);
    return result;
  }

  static intersection(a: BitSet, b: BitSet): BitSet {
    const result = a.clone();
    result.intersectWith(b);
    return result;
  }

  static difference(a: BitSet, b: BitSet): BitSet {
    const result = a.clone();
    result.differenceWith(b);
    return result;
  }
}
