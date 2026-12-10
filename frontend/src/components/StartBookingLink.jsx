import { Link, useLocation } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { useAuth } from "../hooks/useAuth";
import { appUrl } from "../config/portals";
import "../styles/start-booking.css";

export default function StartBookingLink({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  const destination = "/customer/booking?step=service";
  const query = new URLSearchParams(location.search);
  query.set("auth", "login");
  query.set("next", destination);
  const content = <>{children}<ArrowUpRight size={20} aria-hidden="true" /></>;
  if (loading) return <button className="gobox-start-booking" disabled>{content}</button>;
  return user
    ? <a className="gobox-start-booking" href={appUrl(destination)}>{content}</a>
    : <Link className="gobox-start-booking" to={`${location.pathname}?${query}`} preventScrollReset>{content}</Link>;
}
