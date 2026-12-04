import { useEffect } from "react";
import { useAuth } from "../hooks/useAuth";
import { siteUrl } from "../config/portals";
import { SESSION_RESULT_PREFIX } from "../config/publicSession";
import { getDefaultRouteForUser } from "../constants/roles";

// Read first-party storage at the top level; embedded storage may be partitioned.
export default function PortalSessionStatus() {
  const { user, loading } = useAuth();
  useEffect(() => {
    if (loading || window.parent !== window) return;
    const nonce = window.location.hash.slice(1);
    if (!/^[a-f0-9-]{36}$/.test(nonce)) {
      window.location.replace(siteUrl());
      return;
    }
    const result = {
      nonce,
      account: user ? {
        name: (user.fullName || user.email?.split("@")[0] || "Account").slice(0, 150),
        destination: getDefaultRouteForUser(user),
      } : null,
    };
    window.location.replace(`${siteUrl()}${SESSION_RESULT_PREFIX}${encodeURIComponent(JSON.stringify(result))}`);
  }, [user, loading]);
  return <div role="status" className="flex min-h-screen items-center justify-center">Đang kiểm tra tài khoản…</div>;
}
