import { useEffect, useRef, useState } from "react";
import authApi from "../services/api/authApi";
import STORAGE_KEYS from "../constants/storageKeys";
import { getDefaultRouteForUser } from "../constants/roles";
import { HANDOFF_PREFIX } from "../components/auth/authHandoff";

// Receives the session from the home-page sign-in popup (see components/auth/authHandoff.js).
export default function AuthHandoff() {
  const [failed, setFailed] = useState(false);
  const started = useRef(false);

  useEffect(() => {
    // Run once: React StrictMode re-runs effects in development, and the second run would
    // find the token already removed from the address bar and bounce to /login.
    if (started.current) return;
    started.current = true;
    const hash = window.location.hash;
    // Same-site page to return to (only a local path; never another host).
    const nextRaw = new URLSearchParams(window.location.search).get("next") || "";
    const next = nextRaw.startsWith("/") && !nextRaw.startsWith("//") && !nextRaw.startsWith("/auth-handoff") ? nextRaw : "";
    // Remove the token from the address bar and history before doing anything else.
    window.history.replaceState(null, "", window.location.pathname);
    const token = hash.startsWith(HANDOFF_PREFIX) ? decodeURIComponent(hash.slice(HANDOFF_PREFIX.length)) : "";
    if (!/^[\w-]+\.[\w-]+\.[\w-]+$/.test(token)) {
      window.location.replace("/login");
      return;
    }
    sessionStorage.setItem(STORAGE_KEYS.ACCESS_TOKEN, token);
    localStorage.setItem(STORAGE_KEYS.ACCESS_TOKEN, token);
    authApi.getCurrentUser()
      .then((res) => {
        const user = res?.data;
        if (!user) throw new Error("no user");
        const serialized = JSON.stringify(user);
        sessionStorage.setItem(STORAGE_KEYS.CURRENT_USER, serialized);
        localStorage.setItem(STORAGE_KEYS.CURRENT_USER, serialized);
        // Full reload so AuthProvider starts from the stored session.
        window.location.replace(next || getDefaultRouteForUser(user));
      })
      .catch(() => setFailed(true));
  }, []);

  return (
    <div role="status" className="flex min-h-screen flex-col items-center justify-center gap-3 p-6 text-center text-ds-ink dark:text-zinc-100">
      {failed ? (
        <>
          <p>Không xác nhận được phiên đăng nhập. Vui lòng đăng nhập lại.</p>
          <a href="/login" className="font-semibold text-ds-primary-active hover:underline">Đi tới trang đăng nhập</a>
        </>
      ) : (
        <>
          <span className="material-symbols-outlined animate-spin text-[32px] text-ds-primary" aria-hidden="true">progress_activity</span>
          <p>Đang đăng nhập…</p>
        </>
      )}
    </div>
  );
}
