import { useEffect, useState } from "react";
import { ArrowUp } from "lucide-react";
import "../styles/back-to-top.css";

export default function BackToTop({ label }) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const update = () => setVisible(window.scrollY > 400);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);
  function toTop() {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (window.__goboxLenis) window.__goboxLenis.scrollTo(0, { immediate: reduced });
    else window.scrollTo({ top: 0, behavior: reduced ? "instant" : "smooth" });
  }
  if (!visible) return null;
  return <button className="gobox-back-to-top" type="button" onClick={toTop}
    aria-label={label("Trở về đầu trang", "Back to top")} title={label("Trở về đầu trang", "Back to top")}>
    <ArrowUp size={22} strokeWidth={1.8} aria-hidden="true" />
  </button>;
}
