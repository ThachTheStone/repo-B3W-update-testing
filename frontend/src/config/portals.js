import { getPortalOrigins } from "./portalOrigins";
export const portals = getPortalOrigins(window.location.origin, import.meta.env);
export const appUrl = (path = "/login") => `${portals.app}${path}`;
export const siteUrl = (path = "/home") => `${portals.site}${path}`;
