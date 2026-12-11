import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { getPortalRedirect } from "../config/portalOrigins";
import { portals } from "../config/portals";

export default function PortalBoundary({ children }) {
  const location = useLocation();
  const target = getPortalRedirect({ ...location, origin: window.location.origin }, portals);
  useEffect(() => {
    if (target) window.location.replace(target);
  }, [target]);
  return target ? null : children;
}
