// The same frontend build serves the public site and the application host.
export function getPortalOrigins(origin, env = {}) {
  const url = new URL(origin);
  const local = ["localhost", "127.0.0.1", "app.localhost"].includes(url.hostname);
  const gobox = ["gobox.com", "www.gobox.com", "app.gobox.com"].includes(url.hostname);
  const site = env.VITE_SITE_ORIGIN || (local ? `${url.protocol}//localhost:${url.port || "80"}` : gobox ? `${url.protocol}//gobox.com` : origin);
  const app = env.VITE_APP_ORIGIN || (local ? `${url.protocol}//app.localhost:${url.port || "80"}` : gobox ? `${url.protocol}//app.gobox.com` : origin);
  return { site: new URL(site).origin, app: new URL(app).origin };
}

export function getPortalRedirect(location, origins) {
  const publicPage = location.pathname === "/home" || (location.pathname === "/" && location.origin !== origins.app);
  const targetOrigin = publicPage ? origins.site : origins.app;
  return location.origin !== targetOrigin
    ? `${targetOrigin}${location.pathname}${location.search}${location.hash}`
    : null;
}
