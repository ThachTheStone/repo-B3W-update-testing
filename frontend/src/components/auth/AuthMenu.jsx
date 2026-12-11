import { useSearchParams } from "react-router-dom";
import { loginReturnPath } from "../../domain/usecases/loginDestination";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import AuthModal from "./AuthModal";
import GoogleSignInButton from "./GoogleSignInButton";
import authApi from "../../services/api/authApi";
import { handOffToApp } from "./authHandoff";

// Header account entry: one trigger "Đăng nhập / Đăng ký · Tài khoản".
// Hover (or keyboard focus) shows a quick panel; clicking opens the login popup.
export default function AuthMenu({ lang = "vi", compact = false, hideTrigger = false }) {
  const L = (vi, en) => (lang === "vi" ? vi : en);
  const [open, setOpen] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedLogin = searchParams.get("auth") === "login";
  const sessionExpired = searchParams.get("sessionExpired") === "true";
  const nextPath = loginReturnPath(searchParams.get("next") || "");
  const [modalState, setModal] = useState(null);
  const modal = modalState || (requestedLogin ? "login" : null); // null | "login" | "register" | "otp"
  const [googleError, setGoogleError] = useState("");
  const closeTimer = useRef(null);
  const wrapRef = useRef(null);
  const panelId = useId();

  const show = () => { clearTimeout(closeTimer.current); setOpen(true); };
  const hideSoon = () => { clearTimeout(closeTimer.current); closeTimer.current = setTimeout(() => setOpen(false), 160); };
  const openModal = (mode) => { clearTimeout(closeTimer.current); setOpen(false); setGoogleError(""); setModal(mode); };
  const closeModal = useCallback(() => {
    setModal(null);
    setSearchParams(params => { const clean = new URLSearchParams(params); clean.delete("auth"); clean.delete("next"); clean.delete("sessionExpired"); return clean; }, { replace: true });
  }, [setSearchParams]);

  useEffect(() => () => clearTimeout(closeTimer.current), []);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === "Escape") { setOpen(false); wrapRef.current?.querySelector("button")?.focus(); } };
    const onDown = (e) => { if (!wrapRef.current?.contains(e.target)) setOpen(false); };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onDown);
    return () => { document.removeEventListener("keydown", onKey); document.removeEventListener("mousedown", onDown); };
  }, [open]);

  const onGoogle = useCallback(async (idToken) => {
    setGoogleError("");
    try {
      const res = await authApi.googleLogin(idToken);
      if (res?.data?.accessToken) handOffToApp(res.data.accessToken, nextPath);
    } catch (err) {
      const down = !err?.status || err.status >= 500;
      setGoogleError(down
        ? (lang === "vi" ? "Máy chủ GoBox đang không phản hồi. Vui lòng thử lại sau." : "GoBox is not responding. Please try again later.")
        : err?.message || (lang === "vi" ? "Đăng nhập Google thất bại." : "Google sign-in failed."));
    }
  }, [lang, nextPath]);


  return (
    <>
    {!hideTrigger && <div ref={wrapRef} className="relative shrink-0" onMouseEnter={compact ? undefined : show} onMouseLeave={compact ? undefined : hideSoon}
      onFocus={(e) => { if (!compact && e.target.matches?.(":focus-visible")) show(); }} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) hideSoon(); }}>
      <button type="button" onClick={() => compact ? setOpen(value => !value) : openModal("login")} aria-label={L("Tài khoản", "Account")} aria-haspopup={compact ? undefined : "dialog"} aria-expanded={open} aria-controls={panelId}
        className="flex items-center gap-2 rounded-[6px] px-2 py-1.5 text-left text-ds-ink transition hover:bg-ds-sunken focus-visible:outline-none focus-visible:shadow-[0_0_0_0.2rem_rgba(122,134,154,0.5)] dark:text-zinc-100 dark:hover:bg-zinc-800">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-current" aria-hidden="true">
          <span className="material-symbols-outlined text-[20px]">person</span>
        </span>
        {compact ? <span className="material-symbols-outlined text-[20px]" aria-hidden="true">arrow_drop_down</span> : <>
        <span className="sr-only sm:hidden">{L("Đăng nhập / Đăng ký", "Sign in / Sign up")}</span>
        {/* phone only: the icon class sets its own display, so hide through a wrapper */}
        <span className="-ml-1 flex sm:hidden" aria-hidden="true"><span className="material-symbols-outlined text-[18px]">arrow_drop_down</span></span>
        <span className="hidden leading-tight sm:block">
          <span className="block whitespace-nowrap text-[13px] font-semibold">{L("Đăng nhập / Đăng ký", "Sign in / Sign up")}</span>
          <span className="flex items-center gap-0.5 text-[12px] text-ds-muted dark:text-zinc-400">
            {L("Tài khoản", "Account")}
            <span className={`material-symbols-outlined text-[18px] transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true">arrow_drop_down</span>
          </span>
        </span></>}

      </button>

      {open && compact && <div id={panelId} className="absolute right-0 top-full z-[70] mt-2 w-48 rounded-md border border-ds-hairline bg-white p-2 shadow-lg dark:border-zinc-700 dark:bg-zinc-900">
        <button type="button" onClick={() => openModal("login")} className="w-full rounded px-3 py-3 text-left text-ds-ink hover:bg-ds-primary-soft dark:text-zinc-100 dark:hover:bg-zinc-800">{L("Đăng nhập", "Sign in")}</button>
        <button type="button" onClick={() => openModal("register")} className="w-full rounded px-3 py-3 text-left text-ds-ink hover:bg-ds-primary-soft dark:text-zinc-100 dark:hover:bg-zinc-800">{L("Đăng ký", "Sign up")}</button>
      </div>}
      {open && !compact && (
        <div id={panelId} role="region" aria-label={L("Đăng nhập nhanh", "Quick sign in")}
          className="absolute right-0 top-full z-[70] pt-2">
          {/* pt-2 keeps the hover area continuous between trigger and panel */}
          <div className="relative w-[320px] rounded-[6px] border border-ds-hairline bg-white p-5 text-ds-ink shadow-[0_8px_16px_rgba(9,30,66,0.15)] dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100">
            <span className="absolute -top-[7px] right-10 h-3 w-3 rotate-45 border-l border-t border-ds-hairline bg-white dark:border-zinc-700 dark:bg-zinc-900" aria-hidden="true" />
            <p className="text-[14px] text-ds-muted dark:text-zinc-400">{L("Đăng nhập với", "Sign in with")}</p>
            <div className="mt-3"><GoogleSignInButton onCredential={onGoogle} lang={lang} /></div>
            {googleError && <p role="alert" className="mt-2 text-[13px] text-[#AE2E24] dark:text-[#FD9891]">{googleError}</p>}
            <div className="my-4 h-px bg-ds-hairline dark:bg-zinc-700" />
            <p className="text-[14px] text-ds-muted dark:text-zinc-400">{L("Hoặc đăng nhập với tài khoản GoBox", "Or use your GoBox account")}</p>
            <button type="button" onClick={() => openModal("login")}
              className="mt-3 inline-flex h-12 w-full items-center justify-center rounded-[6px] border border-ds-primary bg-ds-primary text-[16px] font-semibold text-white transition hover:border-ds-primary-hover hover:bg-ds-primary-hover active:bg-ds-primary-active focus-visible:outline-none focus-visible:shadow-[0_0_0_0.2rem_rgba(122,134,154,0.5)]">
              {L("Đăng nhập", "Sign in")}
            </button>
            <p className="mt-4 text-[14px]">
              {L("Bạn chưa có tài khoản?", "New to GoBox?")}{" "}
              <button type="button" onClick={() => openModal("register")}
                className="rounded-[4px] font-semibold uppercase text-ds-primary-active hover:text-ds-primary-hover hover:underline focus-visible:outline-none focus-visible:shadow-[0_0_0_0.2rem_rgba(122,134,154,0.5)] dark:text-[#579DFF]">
                {L("Đăng ký ngay", "Sign up now")}
              </button>
            </p>
          </div>
        </div>
      )}
    </div>}
    {modal && <AuthModal mode={modal} onModeChange={setModal} onClose={closeModal} lang={lang} next={nextPath} sessionExpired={sessionExpired} />}
    </>
  );
}
