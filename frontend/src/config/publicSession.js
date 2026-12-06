export const SESSION_REQUEST_KEY = "gobox:public-session-request";
export const SESSION_RESULT_PREFIX = "#gobox-session=";
const destinations = ["/storage", "/dashboard", "/staff-dashboard", "/manager-dashboard", "/admin-overview"];

// This is display state only, never authorization for a protected route.
export function readSessionResult(hash, pending) {
  if (!pending || !hash.startsWith(SESSION_RESULT_PREFIX)) return undefined;
  try {
    const result = JSON.parse(decodeURIComponent(hash.slice(SESSION_RESULT_PREFIX.length)));
    if (result.nonce !== pending.nonce) return undefined;
    if (result.account === null) return null;
    if (typeof result.account?.name === "string" && destinations.includes(result.account.destination)) {
      return { name: result.account.name.slice(0, 150), destination: result.account.destination };
    }
  } catch { /* Ignore malformed or unrelated callbacks. */ }
  return undefined;
}
