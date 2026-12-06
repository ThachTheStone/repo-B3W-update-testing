import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Package, CalendarClock, Receipt, ArrowRight, Plus, Warehouse } from "lucide-react";
import { useAuth } from "../hooks/useAuth";
import rentalService from "../api/customerRentalService";
import { useBilling } from "../hooks/useBilling";
import { summarizeRentals } from "../domain/usecases/customerSummary";
import { customerNavigation } from "../config/customerNavigation";
import Header from "../components/Header";
import Footer from "../components/Footer";
import "../styles/customer-portal.css";

export default function CustomerDashboard() {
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
    { label: "Kho đang thuê", value: loading || error ? "—" : current.length, unit: "ô kho", icon: Package, to: "/my-units", tone: "blue" },
    { label: "Hợp đồng sắp hết hạn", value: loading || error ? "—" : expiring.length, unit: "trong 7 ngày tới", icon: CalendarClock, to: "/my-units", tone: "amber" },
    { label: "Chờ thanh toán", value: billing.loading || billing.error ? "—" : new Intl.NumberFormat("vi-VN").format(due) + " ₫", icon: Receipt, to: "/billing", tone: "red" },
  ];
  return <div className="customer-portal">
    <Header active="dashboard" />
    <main className="customer-dashboard">
    <div className="customer-welcome"><div><h1>Chào khách hàng {user?.fullName || ""}!</h1><p>Quản lý kho và dịch vụ của bạn tại GoBox.</p></div><Link className="customer-primary" to="/unknown-storage"><Plus size={19} />Thuê ô kho</Link></div>
    <section className="customer-stats" aria-label="Tổng quan tài khoản">{stats.map(({ label, value, unit, icon: Icon, to, tone }) => <Link to={to} key={label} className="customer-stat"><div><h2>{label}</h2><strong>{value}</strong>{unit && <small>{unit}</small>}</div><span className={`customer-stat-icon ${tone}`}><Icon size={25} /></span></Link>)}</section>
    {(error || billing.error) && <div role="alert" className="customer-error">{error || "Chưa tải được thông tin thanh toán."}<button onClick={() => { setRetry(retry + 1); billing.reloadInvoices(); }}>Thử lại</button></div>}
    <section className="customer-rental-panel" aria-label="Kho đang thuê">
      <span className="customer-rental-icon"><Warehouse size={34} /></span>
      <div>{loading ? <h2>Đang tải kho của bạn…</h2> : error ? <h2>Thông tin kho tạm thời chưa có</h2> : current.length === 0 ? <><h2>Bạn chưa có kho nào đang được thuê</h2><p>Chọn ô kho phù hợp và bắt đầu thuê trên hệ thống GoBox.</p></> : <><h2>Bạn đang thuê {current.length} ô kho</h2><p>Xem thông tin hợp đồng, gia hạn và quản lý kho của bạn.</p></>}</div>
      {!loading && !error && <Link className="customer-primary" to={current.length ? "/my-units" : "/unknown-storage"}>{current.length ? "Xem kho của tôi" : "Thuê ô kho"}<ArrowRight size={18} /></Link>}
    </section>
    <section className="customer-services"><h2>Dịch vụ và tiện ích</h2><div className="customer-services-grid">{customerNavigation.filter(item => item.description).map(({ to, label, description, icon: Icon }) => <Link className="customer-service" key={to} to={to}><Icon size={25} /><h3>{label}</h3><p>{description}</p><span>Truy cập<ArrowRight size={17} /></span></Link>)}</div></section>
  </main>
    <Footer />
  </div>;
}
