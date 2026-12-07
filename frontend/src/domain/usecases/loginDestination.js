import { canonicalPath } from "../../constants/routePaths.js";
import { ADMIN_ROLES, BUSINESS_OPERATIONS_ROLES, MANAGER_ROLES, STAFF_ROLES, CUSTOMER_ROLES, hasAnyRole, getDefaultRouteForUser } from "../../constants/roles.js";

export function loginReturnPath(path = "") {
  if (!path.startsWith("/") || path.startsWith("//") || /[\\\s]/.test(path)) return "";
  const route = path.split(/[?#]/)[0];
  return ["/", "/home", "/contact", "/login", "/register", "/auth-handoff"].includes(route) ? "" : canonicalPath(path);
}

export function resolveLoginDestination(user, path = "") {
  const next = loginReturnPath(path);
  const route = next.split(/[?#]/)[0];
  const roles = user?.roles || [];
  const groups = [
    ["/customer/", CUSTOMER_ROLES],
    ["/staff/", [...STAFF_ROLES, ...MANAGER_ROLES]],
    ["/manager/", [...MANAGER_ROLES, ...ADMIN_ROLES]],
    ["/ops/", [...BUSINESS_OPERATIONS_ROLES, ...ADMIN_ROLES]],
    ["/admin/", ADMIN_ROLES],
  ];
  if (route === "/account/profile" && getDefaultRouteForUser(user) !== "/access-denied") return next;
  if (groups.some(([prefix, allowed]) => route.startsWith(prefix) && hasAnyRole(roles, allowed))) return next;
  return getDefaultRouteForUser(user);
}
