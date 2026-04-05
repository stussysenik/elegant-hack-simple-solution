// App 4: Set Intersection Search — multi-tag document search
// Each document has a tag BitSet. A query is also a tag BitSet.
// Matching = AND the query with each document's tags, popcount for relevance.
// Demonstrates: intersection for filtering, popcount for ranking.

import { BitSet } from "./bitset";

const MAX_DOCS: u32 = 10000;
const MAX_TAGS: u32 = 256;

const docTags = new StaticArray<BitSet>(MAX_DOCS);
let docCount: u32 = 0;

// Result buffer: [docId, score, docId, score, ...]
const resultBuf = new StaticArray<u32>(MAX_DOCS * 2);

export function searchReset(): void {
  docCount = 0;
}

export function searchAddDoc(): u32 {
  const id = docCount;
  unchecked(docTags[id] = new BitSet(MAX_TAGS));
  docCount++;
  return id;
}

export function searchTagDoc(docId: u32, tagId: u32): void {
  unchecked(docTags[docId]).set(tagId);
}

// Query: find all docs that match ALL query tags, ranked by total tag overlap
// Returns number of matches found
export function searchQuery(queryTagIds: StaticArray<u32>): u32 {
  const query = new BitSet(MAX_TAGS);
  for (let i = 0; i < queryTagIds.length; i++) {
    query.set(unchecked(queryTagIds[i]));
  }

  let matchCount: u32 = 0;
  for (let d: u32 = 0; d < docCount; d++) {
    // Key operation: does this doc have ALL query tags?
    // query ⊆ docTags[d] ⟺ (query & docTags[d]) == query
    if (query.isSubsetOf(unchecked(docTags[d]))) {
      // Score = total tags in common (richer overlap = higher relevance)
      const score = query.intersectionCount(unchecked(docTags[d]));
      unchecked(resultBuf[matchCount * 2] = d);
      unchecked(resultBuf[matchCount * 2 + 1] = score);
      matchCount++;
    }
  }
  return matchCount;
}

// Access result buffer
export function searchResultDocId(index: u32): u32 {
  return unchecked(resultBuf[index * 2]);
}

export function searchResultScore(index: u32): u32 {
  return unchecked(resultBuf[index * 2 + 1]);
}

// Naive baseline: array-of-arrays approach for benchmark comparison
const naiveDocTags = new StaticArray<StaticArray<u32>>(MAX_DOCS);

export function naiveSearchReset(): void {
  // reuse docCount from above for fairness
}

export function naiveAddDoc(docId: u32, tags: StaticArray<u32>): void {
  unchecked(naiveDocTags[docId] = tags);
}

export function naiveSearchQuery(queryTagIds: StaticArray<u32>, numDocs: u32): u32 {
  let matchCount: u32 = 0;
  for (let d: u32 = 0; d < numDocs; d++) {
    const tags = unchecked(naiveDocTags[d]);
    let allMatch = true;
    for (let q = 0; q < queryTagIds.length; q++) {
      let found = false;
      for (let t = 0; t < tags.length; t++) {
        if (unchecked(tags[t]) == unchecked(queryTagIds[q])) {
          found = true;
          break;
        }
      }
      if (!found) {
        allMatch = false;
        break;
      }
    }
    if (allMatch) matchCount++;
  }
  return matchCount;
}
