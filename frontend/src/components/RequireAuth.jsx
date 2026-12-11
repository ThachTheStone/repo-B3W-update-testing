import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { useLanguage } from "../context/LanguageContext";
import { hasAnyRole, getDefaultRouteForUser } from "../constants/roles";
import { loginReturnPath } from "../domain/usecases/loginDestination";

export function RequireAuth({ allowedRoles, children }) {
  const { user, loading } = useAuth();
  const { t } = useLanguage();
  const location = useLocation();
  if (loading) return <div role="status" className="flex min-h-[50vh] items-center justify-center p-8">{t("common.checking_credentials", "Đang xác thực thông tin đăng nhập...")}</div>;
  if (!user) {
    const next = loginReturnPath(`${location.pathname}${location.search}${location.hash}`);
    const loginPath = next ? `/login?next=${encodeURIComponent(next)}` : "/login";
    return <Navigate to={loginPath} state={{ from: location }} replace />;
  }
  if (getDefaultRouteForUser(user) === "/access-denied" || (allowedRoles?.length && !hasAnyRole(user.roles || [], allowedRoles))) {
    return <Navigate to={getDefaultRouteForUser(user)} replace />;
  }
  return children || <Outlet />;
}
export default RequireAuth;
