// Single place for URLs so tests never hardcode hosts.
// Public site and role-based app run on the same Vite server: localhost vs app.localhost.
export const SITE_URL = process.env.E2E_BASE_URL || "http://localhost:5173";
const site = new URL(SITE_URL);
export const APP_URL = process.env.E2E_APP_URL || `${site.protocol}//app.${site.hostname === "127.0.0.1" ? "localhost" : site.hostname}${site.port ? `:${site.port}` : ""}`;
export const API_URL = (process.env.E2E_API_URL || "http://localhost:51283/api").replace(/\/$/, "");
export const appUrl = (path) => new URL(path, APP_URL).toString();
