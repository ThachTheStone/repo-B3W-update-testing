import { useCustomerText } from "../hooks/useCustomerText";
import { useCustomerActivity } from "../context/CustomerActivityContext";
import { Link, useSearchParams } from "react-router-dom";
import { CalendarClock, Receipt, Plus, UserRound } from "lucide-react";
import { useAuth } from "../hooks/useAuth";
import { useBilling } from "../hooks/useBilling";
import { summarizeRentals } from "../domain/usecases/customerSummary";
import courtyard from "../assets/customer/warehouse-courtyard.png";
import CustomerWarehouseScene from "../components/CustomerWarehouseScene";
import "../styles/customer-warehouse-dashboard.css";
import Header from "../components/Header";
import Footer from "../components/Footer";
import "../styles/customer-portal.css";

function RentalMiniatures({ count }) {
  const visible = Math.min(count, 3);
  if (!visible) return null;
  const width = 38 + (visible - 1) * 23;
  return <svg width={width} height="36" viewBox={`0 0 ${width} 36`} aria-hidden="true">
    {Array.from({ length: visible }, (_, i) => (
      <g key={i} transform={`translate(${(visible - i - 1) * 23} 0)`}>
        <ellipse cx="19" cy="32" rx="17" ry="2.5" fill="#6b5b3e" opacity=".14" />
        <path d="m2 9 12-6 22 4-12 7z" fill="#eee4d3" stroke="#ac997b" />
        <path d="m7 10 12-6m-6 7 12-6m-6 7 12-6" stroke="#c7b597" />
        <path d="m24 14 12-7v18l-12 7z" fill="#b7a68a" stroke="#99886c" />
        <path d="m2 9 22 5v18L2 27z" fill="#deceb4" stroke="#a8987d" />
        <path d="m5 14 16 3.5v11L5 25z" fill="#55685d" />
        <path d="m13 16 0 11m-3-6 6 1.3" stroke="#e1d4b9" />
      </g>
    ))}
  </svg>;
}

export default function CustomerDashboard() {
  const { tx, money, lang } = useCustomerText();
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const previewEmpty = import.meta.env.DEV && searchParams.get("preview") === "empty";
  const { rentals, rentalError: error, refresh } = useCustomerActivity();
  const loading = rentals == null && !error;
  const billing = useBilling();
  const { current, expiring } = summarizeRentals(previewEmpty ? [] : rentals || []);
  const due = billing.filteredInvoices.filter(i => i.status === "upcoming").reduce((sum, i) => sum + (Number(i.rawAmount) || 0), 0);
  const hasUnits = current.length > 0;
  const ready = previewEmpty || (!loading && !error);
  return <div className="customer-portal warehouse-page">
    <Header active="dashboard" />
    <main className="unit-home">
      <header className="unit-home-welcome">
        <span className="unit-home-avatar" aria-hidden="true">{user?.avatarUrl ? <img src={user.avatarUrl} alt="" /> : user?.fullName?.trim().split(/\s+/).at(-1)?.[0]?.toUpperCase() || <UserRound />}</span>
        <div className="unit-home-summary">
          <h1>{tx("Xin chào")}{user?.fullName ? `, ${user.fullName}` : ""}!</h1>
          {ready && <p className="unit-home-count"><RentalMiniatures count={current.length} />{tx("Bạn đang thuê")} <strong>{current.length}</strong> {lang === "en" ? (current.length === 1 ? "unit" : "units") : "kho"}</p>}
          {ready && hasUnits && <Link to="/storage"><Plus size={16} />{tx("Thuê thêm kho")}</Link>}
        </div>
        {ready && hasUnits && <CustomerWarehouseScene occupied compact />}
      </header>
      {previewEmpty && <p>{tx("Xem thử: chưa thuê kho")} · <Link to="/customer/dashboard">{tx("Về dữ liệu thật")}</Link></p>}
      {!previewEmpty && loading && <div className="warehouse-loading" role="status">{tx("Đang tải kho của bạn…")}</div>}
      {!previewEmpty && error && <div role="alert" className="customer-error">{tx("Chưa tải được thông tin kho đang thuê.")}<button onClick={refresh}>{tx("Thử lại")}</button></div>}
      {!previewEmpty && billing.error && <div role="alert" className="customer-error">{tx("Chưa tải được thông tin thanh toán.")}<button onClick={billing.reloadInvoices}>{tx("Thử lại")}</button></div>}
      <div className="unit-home-tasks">
        {!previewEmpty && !billing.loading && !billing.error && due > 0 && <Link className="warehouse-notice" to="/customer/billing"><Receipt size={20} aria-hidden="true" /><span>{tx("Chờ thanh toán")}: <b>{money(due)}</b></span><strong>{tx("Xem hóa đơn")} →</strong></Link>}
        {ready && expiring.length > 0 && <Link className="warehouse-notice" to="/customer/my-units"><CalendarClock size={20} aria-hidden="true" /><span>{expiring.length} {tx("hợp đồng hết hạn trong 7 ngày tới")}</span><strong>{tx("Xem kho của tôi")} →</strong></Link>}
      </div>
      {ready && !hasUnits && <section>
        <h2 className="unit-home-title">{tx("Kho đầu tiên của bạn bắt đầu ở đây")}</h2>
        <div className="unit-home-empty"><img className="warehouse-factory" src={courtyard} alt="" /><CustomerWarehouseScene occupied={false} /></div>
      </section>}
    </main>
    <Footer />
  </div>;
}
