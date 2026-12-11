/**
 * Centralized Application & Environment Configuration.
 * Decouples runtime environment variables from individual consumers.
 */

const rawTimeout = Number(import.meta.env.VITE_API_TIMEOUT_MS);
// No production fallback: a build without VITE_API_URL must never talk to production.
const defaultApiBaseUrl = "http://localhost:51283/api";
const configuredApiBaseUrl = (import.meta.env.VITE_API_URL || "").trim();

export const appConfig = Object.freeze({
  api: Object.freeze({
    baseUrl: import.meta.env.DEV ? "/api" : configuredApiBaseUrl || defaultApiBaseUrl,
    timeoutMs: Number.isFinite(rawTimeout) && rawTimeout > 0 ? rawTimeout : 30000,
  }),
  app: Object.freeze({
    name: import.meta.env.VITE_APP_NAME || "GoBox",
    mode: import.meta.env.MODE || "development",
    isProduction: Boolean(import.meta.env.PROD),
    isDevelopment: Boolean(import.meta.env.DEV),
    currency: import.meta.env.VITE_DEFAULT_CURRENCY || "VND",
  }),
});

export default appConfig;
