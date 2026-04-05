// Bitset Algebra Showcase — main entry point
// One primitive (BitSet), five applications, all sharing the same core.

export {
  bloomCreate,
  bloomAdd,
  bloomTest,
  bloomFillRatio
} from "./bloom";

export {
  nqueensBitmask,
  nqueensNaive
} from "./nqueens";

export {
  rbacReset,
  rbacCreateRole,
  rbacGrantToRole,
  rbacAssignRole,
  rbacCheck,
  rbacHasPerm,
  rbacPermCount
} from "./rbac";

export {
  searchReset,
  searchAddDoc,
  searchTagDoc,
  searchQuery,
  searchResultDocId,
  searchResultScore,
  naiveSearchQuery
} from "./search";

export {
  scheduleReset,
  scheduleAddPerson,
  scheduleSetBusy,
  scheduleHasConflict,
  scheduleConflictCount,
  scheduleFreeSlots,
  scheduleFirstFree,
  naiveConflictCount
} from "./schedule";
