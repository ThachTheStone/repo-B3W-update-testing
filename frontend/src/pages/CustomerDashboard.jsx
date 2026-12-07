import { useCustomerText } from "../hooks/useCustomerText";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Package, CalendarClock, Receipt, ArrowRight, Warehouse } from "lucide-react";
import { useAuth } from "../hooks/useAuth";
import rentalService from "../api/customerRentalService";
import { useBilling } from "../hooks/useBilling";
import { summarizeRentals } from "../domain/usecases/customerSummary";
import { customerNavigation } from "../config/customerNavigation";
import Header from "../components/Header";
import Footer from "../components/Footer";
import "../styles/customer-portal.css";

export default function CustomerDashboard() {
  const { tx, money } = useCustomerText();
  const { user } = useAuth();
  const [rentals, setRentals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const billing = useBilling();
  useEffect(() => {
    let active = true;
    setLoading(true); setError("");
    rentalService.getMyRentals().then(data => { if (active) setRentals(Array.isArray(data) ? data : []); })
      .catch(() => { if (active) setError("Chưa tải được thông tin kho đang thuê."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [user?.id, retry]);
  const { current, expiring } = summarizeRentals(rentals);
  const due = billing.filteredInvoices.filter(i => i.status === "upcoming").reduce((sum, i) => sum + (Number(i.rawAmount) || 0), 0);
  const stats = [
    { label: tx("Kho đang thuê"), value: loading || error ? "—" : current.length, unit: tx("ô kho"), icon: Package, to: "/customer/my-units", tone: "blue" },
    { label: tx("Hợp đồng sắp hết hạn"), value: loading || error ? "—" : expiring.length, unit: tx("trong 7 ngày tới"), icon: CalendarClock, to: "/customer/my-units", tone: "amber" },
    { label: tx("Chờ thanh toán"), value: billing.loading || billing.error ? "—" : money(due), icon: Receipt, to: "/customer/billing", tone: "red" },
  ];
  return <div className="customer-portal">
    <Header active="dashboard" />
    <main className="customer-dashboard">
    <div className="customer-welcome"><div><h1>{tx("Chào khách hàng")} {user?.fullName || ""}!</h1><p>{tx("Quản lý kho và dịch vụ của bạn tại GoBox.")}</p></div></div>
    <section className="customer-stats" aria-label={tx("Tổng quan tài khoản")}>{stats.map(({ label, value, unit, icon: Icon, to, tone }) => <Link to={to} key={tx(label)} className="customer-stat"><div><h2>{tx(label)}</h2><strong>{value}</strong>{unit && <small>{unit}</small>}</div><span className={`customer-stat-icon ${tone}`}><Icon size={25} /></span></Link>)}</section>
    {(error || billing.error) && <div role="alert" className="customer-error">{tx(error) || tx("Chưa tải được thông tin thanh toán.")}<button onClick={() => { setRetry(retry + 1); billing.reloadInvoices(); }}>{tx("Thử lại")}</button></div>}
    <section className="customer-rental-panel" aria-label={tx("Kho đang thuê")}>
      <span className="customer-rental-icon"><Warehouse size={34} /></span>
      <div>{loading ? <h2>{tx("Đang tải kho của bạn…")}</h2> : error ? <h2>{tx("Thông tin kho tạm thời chưa có")}</h2> : current.length === 0 ? <><h2>{tx("Bạn chưa có kho nào đang được thuê")}</h2><p>{tx("Chọn ô kho phù hợp và bắt đầu thuê trên hệ thống GoBox.")}</p></> : <><h2>{tx("Bạn đang thuê")} {current.length} {tx("ô kho")}</h2><p>{tx("Xem thông tin hợp đồng, gia hạn và quản lý kho của bạn.")}</p></>}</div>
      {!loading && !error && <Link className="customer-primary" to={current.length ? "/customer/my-units" : "/customer/booking"}>{current.length ? tx("Xem kho của tôi") : tx("Thuê ô kho")}<ArrowRight size={18} /></Link>}
    </section>
    <section className="customer-services"><h2>{tx("Dịch vụ và tiện ích")}</h2><div className="customer-services-grid">{customerNavigation.filter(item => item.description).map(({ to, label, description, icon: Icon }) => <Link className="customer-service" key={to} to={to}><Icon size={25} /><h3>{tx(label)}</h3><p>{tx(description)}</p><span>{tx("Truy cập")}<ArrowRight size={17} /></span></Link>)}</div></section>
  </main>
    <Footer />
  </div>;
}
