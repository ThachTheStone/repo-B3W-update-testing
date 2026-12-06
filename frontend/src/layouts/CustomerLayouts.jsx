import { useState } from "react";
import { Outlet, NavLink, Link, useLocation, useNavigate } from "react-router-dom";
import { Menu, X, LogOut } from "lucide-react";
import { useAuth } from "../hooks/useAuth";
import { CUSTOMER_ROLES, hasAnyRole } from "../constants/roles";
import { CustomerPortalContext } from "../context/CustomerPortalContext";
import { customerNavigation } from "../config/customerNavigation";
import Header from "../components/Header";
import BrandLogo from "../components/BrandLogo";
import "../styles/customer-portal.css";

export default function CustomerLayouts() {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const isPortal = user && hasAnyRole(user.roles || [], CUSTOMER_ROLES) && !["/home", "/contact"].includes(pathname);
  if (!isPortal) return <Outlet />;
  return <CustomerPortalContext.Provider value={true}>
    <div className="customer-portal">
      <aside className="customer-sidebar">
        <Link to="/dashboard" className="customer-brand"><BrandLogo /></Link>
        <div className="customer-nav-heading">KHÁCH HÀNG</div>
        <button className="customer-mobile-toggle" aria-label="Mở menu khách hàng" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</button>
        <nav aria-label="Chức năng khách hàng" className={open ? "is-open" : ""}>
          {customerNavigation.filter(item => ["/dashboard", "/unknown-storage", "/my-units", "/access-control"].includes(item.to)).map(({ to, label, icon: Icon }) => <NavLink key={to} to={to} end onClick={() => setOpen(false)}><Icon size={21} /><span>{label}</span></NavLink>)}
        </nav>
        <div className="customer-sidebar-user"><span className="customer-avatar">{(user.fullName || "K").slice(0,1)}</span><div><strong>{user.fullName || "Khách hàng"}</strong><small>Khách hàng</small></div><button aria-label="Đăng xuất" onClick={() => { logout(); navigate("/home"); }}><LogOut size={19} /></button></div>
      </aside>
      <div className="customer-workspace">
        <Header customerPortal hideCustomerNav />
        <div className="customer-content"><Outlet /></div>
      </div>
    </div>
  </CustomerPortalContext.Provider>;
}
