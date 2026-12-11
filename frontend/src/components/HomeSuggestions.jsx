import { useState } from "react";
import { SUPPORT_EMAIL } from "../constants/brand";
import "../styles/home-suggestions.css";

export default function HomeSuggestions({ label }) {
  const [opened, setOpened] = useState(false);
  function submit(event) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const name = String(data.get("name")).trim();
    const email = String(data.get("email")).trim();
    const message = String(data.get("message")).trim();
    if (!name || !message) return;
    const subject = `[GoBox] ${label("Góp ý", "Feedback")} — ${name}`;
    const body = `${label("Họ tên", "Name")}: ${name}\nEmail: ${email}\n\n${message}`;
    window.location.href = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    setOpened(true);
  }
  return <section className="gobox-suggestions" aria-labelledby="suggestions-heading">
    <div className="gobox-suggestions-panel">
    <div className="gobox-suggestions-intro">
      <h2 id="suggestions-heading">{label("Góp ý", "Your feedback")}</h2>
      <p>{label("Bạn muốn GoBox tốt hơn ở điểm nào?", "What could GoBox do better?")}</p>
    </div>
    <form onSubmit={submit} onChange={() => setOpened(false)}>
      <div className="gobox-suggestions-fields">
        <label>{label("Họ và tên", "Full name")}<input name="name" autoComplete="name" required maxLength={100} pattern=".*\S.*" /></label>
        <label>Email<input name="email" type="email" autoComplete="email" required maxLength={254} /></label>
        <label className="gobox-suggestions-message">{label("Nội dung góp ý", "Your message")}<textarea name="message" required rows={4} maxLength={2000} onInput={event => event.currentTarget.setCustomValidity(event.currentTarget.value.trim() ? "" : label("Vui lòng nhập nội dung góp ý.", "Please enter your feedback."))} /></label>
      </div>
      <div className="gobox-suggestions-actions">
        <p>{label("Mở ứng dụng email để gửi tới", "Opens your mail app to write to")} <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.</p>
        <button type="submit">{label("Gửi qua email", "Send via email")} <span aria-hidden="true">↗</span></button>
      </div>
      {opened && <p role="status">{label("Nếu ứng dụng email chưa mở, bạn có thể gửi trực tiếp tới địa chỉ trên. Góp ý chỉ được gửi khi bạn nhấn Gửi trong email.", "If your mail app did not open, write to the address above. Your feedback is sent only after you press Send in your mail app.")}</p>}
    </form>
    </div>
  </section>;
}
