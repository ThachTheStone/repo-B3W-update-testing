import wordmark from "../assets/brand/gobox-wordmark.png";
import "../styles/brand-logo.css";

export default function BrandLogo({ inverted = false }) {
  return <img className={`gobox-brand-logo${inverted ? " is-inverted" : ""}`} src={wordmark}
    alt="GoBox — Hiring • Storage" width="2172" height="724" />;
}
