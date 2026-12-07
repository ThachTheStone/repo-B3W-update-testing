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
  return <div ref={box} className="flex min-h-[44px] w-full justify-center" />;
}
