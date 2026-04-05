// App 5: Schedule Conflict Detector — bitwise time-slot management
// A day is divided into slots (e.g., 48 half-hour slots = 48 bits).
// Each person's schedule is a BitSet where bit i = 1 means slot i is busy.
// Conflict = AND of schedules (any bit set = overlap).
// Free slots for a group = NOT(OR of all schedules).
// Demonstrates: union for merging, intersection for conflict, invert for free slots.

import { BitSet } from "./bitset";

const MAX_PEOPLE: u32 = 100;
const SLOTS: u32 = 48; // 48 half-hour slots in a day

const schedules = new StaticArray<BitSet>(MAX_PEOPLE);
let peopleCount: u32 = 0;

export function scheduleReset(): void {
  peopleCount = 0;
}

export function scheduleAddPerson(): u32 {
  const id = peopleCount;
  unchecked(schedules[id] = new BitSet(SLOTS));
  peopleCount++;
  return id;
}

// Mark a person as busy during [startSlot, endSlot)
export function scheduleSetBusy(personId: u32, startSlot: u32, endSlot: u32): void {
  const sched = unchecked(schedules[personId]);
  for (let s = startSlot; s < endSlot; s++) {
    sched.set(s);
  }
}

// Check if two people have a conflict (any overlapping busy slot)
export function scheduleHasConflict(personA: u32, personB: u32): bool {
  const overlap = BitSet.intersection(
    unchecked(schedules[personA]),
    unchecked(schedules[personB])
  );
  return !overlap.isEmpty();
}

// Count conflicting slots between two people
export function scheduleConflictCount(personA: u32, personB: u32): u32 {
  return unchecked(schedules[personA]).intersectionCount(unchecked(schedules[personB]));
}

// Find free slots across a group of people
// Returns a BitSet where 1 = everyone is free
export function scheduleFreeSlots(personIds: StaticArray<u32>): u32 {
  const merged = new BitSet(SLOTS);
  for (let i = 0; i < personIds.length; i++) {
    merged.unionWith(unchecked(schedules[unchecked(personIds[i])]));
  }
  merged.invert();
  return merged.popcount();
}

// Find the earliest free slot for a group
export function scheduleFirstFree(personIds: StaticArray<u32>): i32 {
  const merged = new BitSet(SLOTS);
  for (let i = 0; i < personIds.length; i++) {
    merged.unionWith(unchecked(schedules[unchecked(personIds[i])]));
  }
  merged.invert();
  return merged.firstSet();
}

// Naive baseline: array-based scheduling
export function naiveConflictCount(busyA: StaticArray<u32>, busyB: StaticArray<u32>): u32 {
  let count: u32 = 0;
  for (let i = 0; i < busyA.length; i++) {
    for (let j = 0; j < busyB.length; j++) {
      if (unchecked(busyA[i]) == unchecked(busyB[j])) {
        count++;
        break;
      }
    }
  }
  return count;
}
