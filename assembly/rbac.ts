// App 3: Permission/RBAC Engine — O(1) access control checks
// Permissions are bits. Roles are BitSets (union of permission bits).
// A user's effective permissions = union of all their roles.
// Check: (user_perms & required_perms) == required_perms (subset test).
// Demonstrates: union for role combination, subset test for authorization.

import { BitSet } from "./bitset";

// Up to 256 distinct permissions
const MAX_PERMS: u32 = 256;
const MAX_ROLES: u32 = 64;

// Storage for roles (each role is a permission BitSet)
const roles = new StaticArray<BitSet>(MAX_ROLES);
let roleCount: u32 = 0;

// Current user's effective permissions
let userPerms: BitSet = new BitSet(MAX_PERMS);

export function rbacReset(): void {
  roleCount = 0;
  userPerms = new BitSet(MAX_PERMS);
}

// Define a role: returns role index
export function rbacCreateRole(): u32 {
  const id = roleCount;
  unchecked(roles[id] = new BitSet(MAX_PERMS));
  roleCount++;
  return id;
}

// Grant a permission to a role
export function rbacGrantToRole(roleId: u32, permId: u32): void {
  unchecked(roles[roleId]).set(permId);
}

// Assign a role to the user (union their permissions in)
export function rbacAssignRole(roleId: u32): void {
  userPerms.unionWith(unchecked(roles[roleId]));
}

// Check if user has ALL of the required permissions
// This is the core operation: (user & required) == required
export function rbacCheck(requiredBits: StaticArray<u32>): bool {
  const required = new BitSet(MAX_PERMS);
  for (let i = 0; i < requiredBits.length; i++) {
    required.set(unchecked(requiredBits[i]));
  }
  return required.isSubsetOf(userPerms);
}

// Check a single permission
export function rbacHasPerm(permId: u32): bool {
  return userPerms.has(permId);
}

// Get the number of effective permissions the user has
export function rbacPermCount(): u32 {
  return userPerms.popcount();
}
