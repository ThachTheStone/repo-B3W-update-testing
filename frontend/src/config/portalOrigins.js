// The same frontend build serves the public site and the application host.
export function getPortalOrigins(origin, env = {}) {
  const url = new URL(origin);
  const local = ["localhost", "127.0.0.1", "app.localhost"].includes(url.hostname);
  const gobox = ["gobox.com", "www.gobox.com", "app.gobox.com"].includes(url.hostname);
  const port = url.port ? `:${url.port}` : "";
  const site = env.VITE_SITE_ORIGIN || (local ? `${url.protocol}//localhost${port}` : gobox ? `${url.protocol}//gobox.com` : origin);
  const app = env.VITE_APP_ORIGIN || (local ? `${url.protocol}//app.localhost${port}` : gobox ? `${url.protocol}//app.gobox.com` : origin);
  return { site: new URL(site).origin, app: new URL(app).origin };
}

// Pages served on the public site; everything else lives on the app host.
export const PUBLIC_SITE_PATHS = ["/home", "/contact", "/locations"];

export function getPortalRedirect(location, origins) {
  // The public catalogue is also available on the app host to preserve customer sessions.
  if (location.pathname === "/storage" || location.pathname.startsWith("/storage/")) return null;
  const publicPage = PUBLIC_SITE_PATHS.includes(location.pathname) || (location.pathname === "/" && location.origin !== origins.app);
  const targetOrigin = publicPage ? origins.site : origins.app;
  return location.origin !== targetOrigin
    ? `${targetOrigin}${location.pathname}${location.search}${location.hash}`
    : null;
}
