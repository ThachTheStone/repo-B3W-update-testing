import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import "../styles/start-booking.css";

// General "Đặt kho ngay" CTA always opens the unified Pricing selector (/storage)
// for both Guests and logged-in Customers without pre-selecting a unit or forcing login early.
export default function StartBookingLink({ children }) {
  return (
    <Link className="gobox-start-booking" to="/storage">
      {children}
      <ArrowUpRight size={20} aria-hidden="true" />
    </Link>
  );
}
