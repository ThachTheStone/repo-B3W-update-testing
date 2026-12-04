import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { appUrl } from "../config/portals";
import { useLanguage } from "../context/LanguageContext";
import { SESSION_REQUEST_KEY, SESSION_RESULT_PREFIX, readSessionResult } from "../config/publicSession";

export default function PublicAccount() {
  const { lang } = useLanguage();
  const navigate = useNavigate();
  const started = useRef(false);
  const [status, setStatus] = useState({ loading: true, account: null });
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    let pending;
    try { pending = JSON.parse(sessionStorage.getItem(SESSION_REQUEST_KEY)); } catch { /* No pending check. */ }
    const account = readSessionResult(window.location.hash, pending);
    if (account !== undefined) {
      sessionStorage.removeItem(SESSION_REQUEST_KEY);
      setStatus({ loading: false, account });
      navigate(pending.returnPath, { replace: true });
      return;
    }
    const request = {
      nonce: crypto.randomUUID(),
      returnPath: `/home${window.location.search}${window.location.hash.startsWith(SESSION_RESULT_PREFIX) ? "" : window.location.hash}`,
    };
    sessionStorage.setItem(SESSION_REQUEST_KEY, JSON.stringify(request));
    window.location.replace(appUrl(`/session-status#${encodeURIComponent(request.nonce)}`));
  }, [navigate]);
  useEffect(() => {
    const refreshRestoredPage = (event) => { if (event.persisted) window.location.reload(); };
    window.addEventListener("pageshow", refreshRestoredPage);
    return () => window.removeEventListener("pageshow", refreshRestoredPage);
  }, []);

  if (status.loading) return <span role="status">{lang === "vi" ? "Đang kiểm tra tài khoản…" : "Checking account…"}</span>;
  return status.account ? (
    <Link to={appUrl(status.account.destination)} className="flex items-center gap-2 rounded-full border border-[#dfe7f5] px-3 py-2">
      <span className="max-w-[130px] truncate">{status.account.name}</span>
      <span>{lang === "vi" ? "Vào dashboard →" : "Dashboard →"}</span>
    </Link>
  ) : (
    <div className="flex shrink-0 items-center gap-2">
      <Link to={appUrl("/login")} className="whitespace-nowrap px-3 py-2">{lang === "vi" ? "Đăng nhập" : "Sign in"}</Link>
      <Link to={appUrl("/register")} className="whitespace-nowrap rounded-full bg-zinc-900 px-3 py-2 text-white">{lang === "vi" ? "Đăng ký" : "Register"}</Link>
    </div>
  );
}
