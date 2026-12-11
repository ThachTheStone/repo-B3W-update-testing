import { useEffect, useRef, useState } from "react";

const CLIENT_ID =
  import.meta.env.VITE_GOOGLE_CLIENT_ID ||
  "241747258288-vld6ic9r803bgen03lf5d78h45e7lp2i.apps.googleusercontent.com";

// Every mounted button registers here; Google Identity calls one shared callback.
let activeHandler = null;

function ensureInitialized() {
  const gsi = window.google?.accounts?.id;
  if (!gsi) return false;
  if (!window.__goboxGsiReady) {
    gsi.initialize({
      client_id: CLIENT_ID,
      callback: (response) => { if (response?.credential) activeHandler?.(response.credential); },
      auto_select: false,
      cancel_on_tap_outside: true,
    });
    window.__goboxGsiReady = true;
    window.__gsiInitializedClientId = CLIENT_ID;
  }
  return true;
}

const LABELS = {
  signin_with: ["Đăng nhập bằng Google", "Sign in with Google"],
  signup_with: ["Đăng ký bằng Google", "Sign up with Google"],
  continue_with: ["Tiếp tục với Google", "Continue with Google"],
};

// Google's script keeps the language of the first button it drew on the page, so switching VIE/ENG
// did not change its text. We draw our own button face with the right words and lay Google's real
// button over it, invisible: the click and the sign-in still go through Google's own button.
// Official Google button (rendered by Google's script) sized to its container.
export default function GoogleSignInButton({ onCredential, text = "signin_with", lang = "vi" }) {
  const box = useRef(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    activeHandler = onCredential;
    return () => { if (activeHandler === onCredential) activeHandler = null; };
  }, [onCredential]);

  useEffect(() => {
    let tries = 0;
    const render = () => {
      if (!box.current) return true;
      if (!ensureInitialized()) return false;
      box.current.innerHTML = "";
      window.google.accounts.id.renderButton(box.current, {
        type: "standard",
        theme: "outline",
        size: "large",
        shape: "rectangular",
        text,
        logo_alignment: "center",
        locale: lang,
        width: Math.min(400, Math.max(200, Math.round(box.current.offsetWidth || 320))),
      });
      return true;
    };
    if (render()) return undefined;
    const timer = setInterval(() => {
      tries += 1;
      if (render()) clearInterval(timer);
      else if (tries > 40) { clearInterval(timer); setFailed(true); }
    }, 250);
    return () => clearInterval(timer);
  }, [text, lang]);

  if (failed) {
    return (
      <p className="rounded-[6px] border border-ds-line px-3 py-2.5 text-center text-[13px] text-ds-muted dark:border-zinc-700 dark:text-zinc-400">
        {lang === "vi" ? "Không tải được đăng nhập Google. Kiểm tra kết nối mạng." : "Google sign-in could not load. Check your connection."}
      </p>
    );
  }
  const label = LABELS[text] || LABELS.signin_with;
  return (
    <div className="relative h-[44px] w-full rounded-[6px] focus-within:shadow-[0_0_0_0.2rem_rgba(0,101,255,0.35)]">
      <div aria-hidden="true"
        className="pointer-events-none flex h-full w-full items-center justify-center gap-2.5 rounded-[6px] border border-ds-line bg-white text-[15px] font-medium text-ds-ink dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100">
        <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
          <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z" />
          <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.7 6c4.5-4.2 6.9-10.3 6.9-17.7z" />
          <path fill="#FBBC05" d="M10.5 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C.9 16.6 0 20.2 0 24s.9 7.4 2.6 10.7l7.9-6.1z" />
          <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.2 1.5-5 2.3-8.2 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.6 42.6 14.6 48 24 48z" />
        </svg>
        {lang === "vi" ? label[0] : label[1]}
      </div>
      <div ref={box} className="absolute inset-0 flex items-center justify-center overflow-hidden opacity-[0.01]" />
    </div>
  );
}
