import { RoleName } from "@prisma/client";

export type AppRole = RoleName;

export function hasAnyRole(role: AppRole | undefined, roles: AppRole[]) {
  return !!role && roles.includes(role);
}

export function canAccessAdmin(role: AppRole | undefined) {
  return hasAnyRole(role, [RoleName.SUPER_ADMIN, RoleName.ADMIN]);
}

export function canAccessStaff(role: AppRole | undefined) {
  return hasAnyRole(role, [RoleName.SUPER_ADMIN, RoleName.ADMIN, RoleName.STAFF]);
}
