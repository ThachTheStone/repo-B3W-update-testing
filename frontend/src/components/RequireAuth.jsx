import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { useLanguage } from "../context/LanguageContext";
import { hasAnyRole, getDefaultRouteForUser } from "../constants/roles";

export function RequireAuth({ allowedRoles, children }) {
  const { user, loading } = useAuth();
  const { t } = useLanguage();
  const location = useLocation();
  if (loading) return <div role="status" className="flex min-h-[50vh] items-center justify-center p-8">{t("common.checking_credentials", "Đang xác thực thông tin đăng nhập...")}</div>;
  if (!user) return <Navigate to="/login" state={{ from: location }} replace />;
  if (getDefaultRouteForUser(user) === "/access-denied" || (allowedRoles?.length && !hasAnyRole(user.roles || [], allowedRoles))) {
    return <Navigate to={getDefaultRouteForUser(user)} replace />;
  }
  return children || <Outlet />;
}
export default RequireAuth;
