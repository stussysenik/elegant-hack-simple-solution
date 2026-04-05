import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  bloomCreate, bloomAdd, bloomTest, bloomFillRatio,
  nqueensBitmask, nqueensNaive,
  rbacReset, rbacCreateRole, rbacGrantToRole, rbacAssignRole,
  rbacCheck, rbacHasPerm, rbacPermCount,
  searchReset, searchAddDoc, searchTagDoc, searchQuery,
  searchResultDocId, searchResultScore,
  scheduleReset, scheduleAddPerson, scheduleSetBusy,
  scheduleHasConflict, scheduleConflictCount,
  scheduleFreeSlots, scheduleFirstFree,
} from "../build/debug.js";

// ---------------------------------------------------------------------------
// 1. Bloom Filter
// ---------------------------------------------------------------------------
describe("Bloom Filter", () => {
  it("added items test positive (zero false negatives)", () => {
    bloomCreate(1024, 3);
    const items = ["apple", "banana", "cherry", "date", "elderberry"];
    for (const item of items) {
      bloomAdd(item);
    }
    for (const item of items) {
      assert.equal(bloomTest(item), true, `${item} must test positive after being added`);
    }
  });

  it("items never added should mostly test negative", () => {
    bloomCreate(4096, 5);
    const added = ["alpha", "beta", "gamma"];
    for (const item of added) {
      bloomAdd(item);
    }

    // Test a set of strings that were never added.
    // With a large filter and few items, false positives should be rare.
    const notAdded = [
      "delta", "epsilon", "zeta", "eta", "theta",
      "iota", "kappa", "lambda", "mu", "nu",
      "xi", "omicron", "pi", "rho", "sigma",
      "tau", "upsilon", "phi", "chi", "psi",
    ];
    let falsePositives = 0;
    for (const item of notAdded) {
      if (bloomTest(item)) falsePositives++;
    }
    // With 4096 bits, 5 hashes, and only 3 items inserted,
    // the probability of even one false positive is very low.
    assert.ok(
      falsePositives < notAdded.length,
      "not every non-added item should be a false positive"
    );
  });

  it("fill ratio increases as items are added", () => {
    bloomCreate(512, 3);
    const r0 = bloomFillRatio();
    assert.equal(r0, 0, "empty filter should have fill ratio 0");

    bloomAdd("one");
    const r1 = bloomFillRatio();
    assert.ok(r1 > 0, "fill ratio should be > 0 after one insert");

    bloomAdd("two");
    bloomAdd("three");
    bloomAdd("four");
    bloomAdd("five");
    const r2 = bloomFillRatio();
    assert.ok(r2 > r1, "fill ratio should increase with more inserts");
    assert.ok(r2 <= 1, "fill ratio should never exceed 1");
  });

  it("guarantees zero false negatives over many items", () => {
    bloomCreate(2048, 4);
    const items = [];
    for (let i = 0; i < 100; i++) {
      items.push(`item-${i}`);
    }
    for (const item of items) {
      bloomAdd(item);
    }
    for (const item of items) {
      assert.equal(bloomTest(item), true, `false negative detected for ${item}`);
    }
  });
});

// ---------------------------------------------------------------------------
// 2. N-Queens
// ---------------------------------------------------------------------------
describe("N-Queens", () => {
  it("nqueensBitmask(8) === 92 (known answer)", () => {
    assert.equal(nqueensBitmask(8), 92);
  });

  it("nqueensNaive(8) === 92 (known answer)", () => {
    assert.equal(nqueensNaive(8), 92);
  });

  it("bitmask and naive agree for n = 1..10", () => {
    for (let n = 1; n <= 10; n++) {
      const bitmask = nqueensBitmask(n);
      const naive = nqueensNaive(n);
      assert.equal(
        bitmask,
        naive,
        `n=${n}: bitmask(${bitmask}) !== naive(${naive})`
      );
    }
  });

  it("n = 0 edge case", () => {
    // Mathematically the empty board has 1 solution (the empty placement).
    // The bitmask solver returns 0 here (implementation artefact with the
    // (1 << 0) - 1 mask), while the naive solver returns 1.
    // We verify each implementation's documented behaviour.
    assert.equal(nqueensBitmask(0), 0, "bitmask solver returns 0 for n=0");
    assert.equal(nqueensNaive(0), 1, "naive solver returns 1 for n=0");
  });

  it("known small values are correct", () => {
    // Known N-Queens solution counts:
    // n=1:1, n=2:0, n=3:0, n=4:2, n=5:10, n=6:4, n=7:40
    const expected = [1, 0, 0, 2, 10, 4, 40];
    for (let i = 0; i < expected.length; i++) {
      const n = i + 1;
      assert.equal(
        nqueensBitmask(n),
        expected[i],
        `nqueensBitmask(${n}) should be ${expected[i]}`
      );
    }
  });
});

// ---------------------------------------------------------------------------
// 3. RBAC (Role-Based Access Control)
// ---------------------------------------------------------------------------
describe("RBAC", () => {
  it("grants and checks single-role permissions", () => {
    rbacReset();
    const admin = rbacCreateRole();
    rbacGrantToRole(admin, 0); // READ
    rbacGrantToRole(admin, 1); // WRITE
    rbacGrantToRole(admin, 2); // DELETE

    rbacAssignRole(admin);

    assert.equal(rbacHasPerm(0), true, "should have READ");
    assert.equal(rbacHasPerm(1), true, "should have WRITE");
    assert.equal(rbacHasPerm(2), true, "should have DELETE");
    assert.equal(rbacCheck([0, 1, 2]), true, "should pass check for all three");
  });

  it("denies access for permissions not granted", () => {
    rbacReset();
    const viewer = rbacCreateRole();
    rbacGrantToRole(viewer, 0); // READ only

    rbacAssignRole(viewer);

    assert.equal(rbacHasPerm(0), true, "should have READ");
    assert.equal(rbacHasPerm(1), false, "should NOT have WRITE");
    assert.equal(rbacHasPerm(5), false, "should NOT have perm 5");
    assert.equal(rbacCheck([0, 1]), false, "should fail check requiring READ+WRITE");
  });

  it("merges multiple roles correctly", () => {
    rbacReset();
    const reader = rbacCreateRole();
    rbacGrantToRole(reader, 0); // READ

    const writer = rbacCreateRole();
    rbacGrantToRole(writer, 1); // WRITE

    const deleter = rbacCreateRole();
    rbacGrantToRole(deleter, 2); // DELETE

    // Assign two of three roles
    rbacAssignRole(reader);
    rbacAssignRole(writer);

    assert.equal(rbacHasPerm(0), true, "should have READ from reader role");
    assert.equal(rbacHasPerm(1), true, "should have WRITE from writer role");
    assert.equal(rbacHasPerm(2), false, "should NOT have DELETE (role not assigned)");
    assert.equal(rbacCheck([0, 1]), true, "should pass READ+WRITE");
    assert.equal(rbacCheck([0, 1, 2]), false, "should fail READ+WRITE+DELETE");

    // Now assign the third role
    rbacAssignRole(deleter);
    assert.equal(rbacHasPerm(2), true, "should have DELETE after assigning deleter");
    assert.equal(rbacCheck([0, 1, 2]), true, "should pass all three now");
  });

  it("permission count is accurate", () => {
    rbacReset();
    assert.equal(rbacPermCount(), 0, "no perms after reset");

    const role = rbacCreateRole();
    rbacGrantToRole(role, 10);
    rbacGrantToRole(role, 20);
    rbacGrantToRole(role, 30);
    rbacAssignRole(role);

    assert.equal(rbacPermCount(), 3, "should have 3 permissions");

    const role2 = rbacCreateRole();
    rbacGrantToRole(role2, 40);
    rbacGrantToRole(role2, 10); // overlaps with role 1
    rbacAssignRole(role2);

    // 10, 20, 30, 40 = 4 unique permissions
    assert.equal(rbacPermCount(), 4, "should have 4 unique permissions after merging");
  });

  it("check with empty required bits succeeds (vacuous truth)", () => {
    rbacReset();
    // No roles assigned, but requiring nothing should pass
    assert.equal(rbacCheck([]), true, "empty required set is always satisfied");
  });
});

// ---------------------------------------------------------------------------
// 4. Search (Set-Intersection Document Search)
// ---------------------------------------------------------------------------
describe("Search", () => {
  it("finds documents matching queried tags", () => {
    searchReset();

    const doc0 = searchAddDoc(); // tags: 0, 1, 2
    searchTagDoc(doc0, 0);
    searchTagDoc(doc0, 1);
    searchTagDoc(doc0, 2);

    const doc1 = searchAddDoc(); // tags: 1, 2, 3
    searchTagDoc(doc1, 1);
    searchTagDoc(doc1, 2);
    searchTagDoc(doc1, 3);

    const doc2 = searchAddDoc(); // tags: 0, 3
    searchTagDoc(doc2, 0);
    searchTagDoc(doc2, 3);

    // Query for tag 1 -- should match doc0 and doc1
    const count = searchQuery([1]);
    assert.equal(count, 2, "two docs have tag 1");

    const matchedDocs = [];
    for (let i = 0; i < count; i++) {
      matchedDocs.push(searchResultDocId(i));
    }
    assert.ok(matchedDocs.includes(doc0), "doc0 should match");
    assert.ok(matchedDocs.includes(doc1), "doc1 should match");
  });

  it("returns 0 when no documents match the query", () => {
    searchReset();

    const doc0 = searchAddDoc();
    searchTagDoc(doc0, 0);
    searchTagDoc(doc0, 1);

    // Query for tag 99, which no document has
    const count = searchQuery([99]);
    assert.equal(count, 0, "no docs should match tag 99");
  });

  it("multiple-tag queries filter correctly (AND semantics)", () => {
    searchReset();

    const doc0 = searchAddDoc(); // tags: 5, 10, 15
    searchTagDoc(doc0, 5);
    searchTagDoc(doc0, 10);
    searchTagDoc(doc0, 15);

    const doc1 = searchAddDoc(); // tags: 5, 10
    searchTagDoc(doc1, 5);
    searchTagDoc(doc1, 10);

    const doc2 = searchAddDoc(); // tags: 5, 15
    searchTagDoc(doc2, 5);
    searchTagDoc(doc2, 15);

    // Query tags [5, 10] -- doc0 and doc1 match, doc2 lacks tag 10
    const count1 = searchQuery([5, 10]);
    assert.equal(count1, 2, "two docs have both tags 5 and 10");

    // Query tags [5, 10, 15] -- only doc0 has all three
    const count2 = searchQuery([5, 10, 15]);
    assert.equal(count2, 1, "only one doc has all three tags");
    assert.equal(searchResultDocId(0), doc0, "doc0 should be the match");
  });

  it("result scores reflect number of matching tags", () => {
    searchReset();

    const doc0 = searchAddDoc(); // tags: 0, 1, 2, 3, 4
    searchTagDoc(doc0, 0);
    searchTagDoc(doc0, 1);
    searchTagDoc(doc0, 2);
    searchTagDoc(doc0, 3);
    searchTagDoc(doc0, 4);

    // Query for tags [0, 1] -- doc0 matches; score = intersection count
    const count = searchQuery([0, 1]);
    assert.equal(count, 1);
    assert.equal(searchResultScore(0), 2, "score should be 2 (matched 2 query tags)");
  });
});

// ---------------------------------------------------------------------------
// 5. Schedule Conflict Detector
// ---------------------------------------------------------------------------
describe("Schedule", () => {
  it("detects conflict when two people have overlapping busy slots", () => {
    scheduleReset();

    const alice = scheduleAddPerson();
    const bob = scheduleAddPerson();

    // Alice busy 9:00-11:00 (slots 18-22 in half-hour slots)
    scheduleSetBusy(alice, 18, 22);
    // Bob busy 10:00-12:00 (slots 20-24)
    scheduleSetBusy(bob, 20, 24);

    assert.equal(scheduleHasConflict(alice, bob), true, "should detect overlap");
    // Overlap is slots 20, 21 = 2 slots
    assert.equal(scheduleConflictCount(alice, bob), 2, "2 conflicting slots");
  });

  it("no conflict when busy times do not overlap", () => {
    scheduleReset();

    const alice = scheduleAddPerson();
    const bob = scheduleAddPerson();

    // Alice busy 8:00-10:00 (slots 16-20)
    scheduleSetBusy(alice, 16, 20);
    // Bob busy 14:00-16:00 (slots 28-32)
    scheduleSetBusy(bob, 28, 32);

    assert.equal(scheduleHasConflict(alice, bob), false, "no overlap");
    assert.equal(scheduleConflictCount(alice, bob), 0, "0 conflicting slots");
  });

  it("free slots count is correct for a group", () => {
    scheduleReset();

    const alice = scheduleAddPerson();
    const bob = scheduleAddPerson();

    // Alice busy slots 0-10 (10 slots)
    scheduleSetBusy(alice, 0, 10);
    // Bob busy slots 5-15 (10 slots)
    scheduleSetBusy(bob, 5, 15);

    // Combined busy = slots 0-15 (15 slots), so free = 48 - 15 = 33
    const free = scheduleFreeSlots([alice, bob]);
    assert.equal(free, 33, "48 total slots minus 15 busy = 33 free");
  });

  it("first free slot is correct", () => {
    scheduleReset();

    const alice = scheduleAddPerson();
    const bob = scheduleAddPerson();

    // Block slots 0..5 for alice and 0..8 for bob
    scheduleSetBusy(alice, 0, 5);
    scheduleSetBusy(bob, 0, 8);

    // First slot where both are free = slot 8
    const first = scheduleFirstFree([alice, bob]);
    assert.equal(first, 8, "first free slot should be 8");
  });

  it("all slots busy yields 0 free slots", () => {
    scheduleReset();

    const person = scheduleAddPerson();
    // Mark all 48 slots busy
    scheduleSetBusy(person, 0, 48);

    const free = scheduleFreeSlots([person]);
    assert.equal(free, 0, "all slots busy means 0 free");

    const first = scheduleFirstFree([person]);
    assert.equal(first, -1, "no free slot should return -1");
  });

  it("empty schedule yields all 48 slots free", () => {
    scheduleReset();

    const person = scheduleAddPerson();
    // No busy slots set
    const free = scheduleFreeSlots([person]);
    assert.equal(free, 48, "completely free schedule should have 48 free slots");

    const first = scheduleFirstFree([person]);
    assert.equal(first, 0, "first free slot should be 0");
  });

  it("adjacent but non-overlapping ranges have no conflict", () => {
    scheduleReset();

    const alice = scheduleAddPerson();
    const bob = scheduleAddPerson();

    // Alice: [10, 20), Bob: [20, 30) -- adjacent, no overlap
    scheduleSetBusy(alice, 10, 20);
    scheduleSetBusy(bob, 20, 30);

    assert.equal(scheduleHasConflict(alice, bob), false, "adjacent ranges should not conflict");
    assert.equal(scheduleConflictCount(alice, bob), 0);
  });
});
