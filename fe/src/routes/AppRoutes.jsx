import { lazy, Suspense } from "react";
import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import PageTransition from "../components/PageTransition";
import Header, { HeaderShellContext } from "../components/Header";
import CustomerLayouts from "../layouts/CustomerLayouts";
import StaffLayouts from "../layouts/StaffLayouts";
import AdminLayouts from "../layouts/AdminLayouts";
import RequireAuth from "../components/RequireAuth";
import { STAFF_ROLES, MANAGER_ROLES, BUSINESS_OPERATIONS_ROLES, ADMIN_ROLES, CUSTOMER_ROLES } from "../constants/roles";
import { useLanguage } from "../context/LanguageContext";
import PortalSessionStatus from "../components/PortalSessionStatus";
import { useAuth } from "../hooks/useAuth";
import { getDefaultRouteForUser } from "../constants/roles";
import { portals } from "../config/portals";

// Eagerly loaded critical guest routes for instant response
import CustomerHome from "../pages/CustomerHome";
import ContactPage from "../pages/ContactPage";
import AuthScene from "../pages/AuthScene";
import AuthHandoff from "../pages/AuthHandoff";

const CustomerDashboard = lazy(() => import("../pages/CustomerDashboard"));
const CustomerStorageBooking = lazy(() => import("../pages/CustomerStorageBooking"));

// Lazy-loaded customer routes (code-split on demand)
const CustomerStorageDetail = lazy(() => import("../pages/CustomerStorageDetail"));
const CustomerBilling = lazy(() => import("../pages/CustomerBilling"));
const Profile = lazy(() => import("../pages/Profile"));
const CustomerPaymentCheckout = lazy(() => import("../pages/CustomerPaymentCheckout"));
const CustomerQrPayment = lazy(() => import("../pages/CustomerQrPayment"));
const CustomerReservationDetail = lazy(() => import("../pages/CustomerReservationDetail"));
const CustomerAccessControl = lazy(() => import("../pages/CustomerAccessControl"));
const CustomerStoragePass = lazy(() => import("../pages/CustomerStoragePass"));
const CustomerSupport = lazy(() => import("../pages/CustomerSupport"));
const HelpCenter = lazy(() => import("../pages/HelpCenter"));
const BookingFlow = lazy(() => import("../pages/BookingFlow"));
const StorageCatalog = lazy(() => import("../pages/StorageCatalog"));
const StorageTypeDetail = lazy(() => import("../pages/StorageTypeDetail"));
const CustomerMyUnits = lazy(() => import("../pages/CustomerMyUnits"));

// Lazy-loaded staff portal
const StaffDashboard = lazy(() => import("../pages/StaffDashboard"));
const StaffSupportTickets = lazy(() => import("../pages/StaffSupportTickets"));
const StaffMoveOuts = lazy(() => import("../pages/StaffMoveOuts"));
const StaffInspectionsPage = lazy(() => import("../pages/StaffInspectionsPage"));

// Lazy-loaded management & operations portal
const ManagerUnits = lazy(() => import("../pages/ManagerUnits"));
const ManagerDashboard = lazy(() => import("../pages/ManagerDashboard"));
const ManagerTransferRequests = lazy(() => import("../pages/ManagerTransferRequests"));
const ManagerShifts = lazy(() => import("../pages/ManagerShifts"));
const ManagerChargeProposals = lazy(() => import("../pages/ManagerChargeProposals"));
const ManagerRefundApprovals = lazy(() => import("../pages/ManagerRefundApprovals"));
const ManagerAgreements = lazy(() => import("../pages/ManagerAgreements"));
const ManagerAgreementDetailPage = lazy(() => import("../pages/ManagerAgreementDetailPage"));
const ManagerDelinquentCases = lazy(() => import("../pages/ManagerDelinquentCases"));
const ManagerFacilityUsersPage = lazy(() => import("../pages/ManagerFacilityUsersPage"));
const ManagerTicketsPage = lazy(() => import("../pages/ManagerTicketsPage"));
const ManagerExpiringContractsPage = lazy(() => import("../pages/ManagerExpiringContractsPage"));

// Lazy-loaded admin governance portal
const AdminDashboard = lazy(() => import("../pages/AdminDashboard"));
const AdminUsers = lazy(() => import("../pages/AdminUsers"));
const AdminUserDetail = lazy(() => import("../pages/AdminUserDetail"));
const AdminCrudPage = lazy(() => import("../pages/AdminCrudPage"));
const AdminAuditLog = lazy(() => import("../pages/AdminAuditLog"));
const ManagerPricing = lazy(() => import("../pages/ManagerPricing"));

function RouteSuspenseFallback() {
  const { t } = useLanguage();
  return (
    <div className="flex min-h-[50vh] w-full items-center justify-center p-8">
      <div className="flex flex-col items-center gap-3">
        <span className="material-symbols-outlined animate-spin text-[32px] text-[#1d5fe5]">
          progress_activity
        </span>
        <span className="text-[12px] font-semibold text-[#8996a9]">{t("common.loading", "Đang tải dữ liệu...")}</span>
      </div>
    </div>
  );
}

function GuestAuth() {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <RouteSuspenseFallback />;
  if (user) {
    const destination = getDefaultRouteForUser(user);
    const from = location.state?.from;
    return <Navigate to={destination === "/dashboard" && from ? from : destination} replace />;
  }
  return <AuthScene />;
}

// Every page that shows the GoBox top menu shares one header: it stays in place while only the page below changes.
// (Help centre, sign-in and the manager/admin console draw their own chrome.)
const SHELL_PATHS = [
  "/home", "/contact", "/support", "/storage-detail", "/booking", "/profile",
  "/dashboard", "/storage", "/unknown-storage", "/qr-payment", "/my-units", "/access-control", "/storage-pass", "/storage-management",
  "/billing", "/checkout", "/payment", "/reservations",
  "/staff-dashboard", "/staff-shifts",
];
const usesSharedHeader = (pathname) => SHELL_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));

// Central route table: public guest exploration (/home) plus protected routes.
function AppRoutes() {
  const location = useLocation();

  if (location.pathname === "/session-status") return <PortalSessionStatus />;

  const shell = usesSharedHeader(location.pathname);
  return (
    <HeaderShellContext.Provider value={shell}>
    {shell && <Header shell />}
    <PageTransition>
      <Suspense fallback={<RouteSuspenseFallback />}>
        <Routes location={location} key={location.pathname}>
          {/* Default route opens Home page directly for guest exploration */}
          <Route path="/" element={<Navigate to={window.location.origin === portals.app ? "/dashboard" : "/home"} replace />} />
          <Route path="/login" element={<GuestAuth />} />
          <Route path="/register" element={<GuestAuth />} />
          {/* Receives the session from the home-page sign-in popup */}
          <Route path="/auth-handoff" element={<AuthHandoff />} />

          {/* Public customer browsing */}
          <Route element={<CustomerLayouts />}>
            <Route path="/home" element={<CustomerHome />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/storage-detail" element={<CustomerStorageDetail />} />
            <Route path="/support" element={<CustomerSupport />} />
            {/* Public help centre; "Gửi yêu cầu" there leads to /support */}
            <Route path="/help" element={<HelpCenter />} />
            <Route path="/help/:topicId" element={<HelpCenter />} />
            {/* Public booking flow (sign-in only at the payment step) and unit catalogue */}
            <Route path="/booking" element={<BookingFlow />} />
            <Route path="/storage" element={<StorageCatalog />} />
            <Route path="/storage/:unitTypeId" element={<StorageTypeDetail />} />

            {/* Protected routes: require login (all roles: Customer, Staff, Manager, Admin) */}
            <Route element={<RequireAuth />}>
              <Route path="/dashboard" element={<CustomerDashboard />} />
              <Route path="/unknown-storage" element={<CustomerStorageBooking />} />
              <Route path="/profile" element={<Profile />} />
              <Route path="/my-units" element={<CustomerMyUnits />} />
              <Route path="/my-storages" element={<Navigate to="/my-units" replace />} />
              <Route path="/access-control" element={<CustomerAccessControl />} />
              <Route path="/access-ccontrol" element={<Navigate to="/access-control" replace />} />
              <Route path="/storage-pass" element={<CustomerStoragePass />} />
              <Route path="/storage-management" element={<CustomerStoragePass />} />
            </Route>
            <Route element={<RequireAuth allowedRoles={CUSTOMER_ROLES} />}>
              <Route path="/checkout" element={<CustomerPaymentCheckout />} />
              <Route path="/qr-payment" element={<CustomerQrPayment />} />
              <Route path="/reservations/:id" element={<CustomerReservationDetail />} />
              <Route path="/payment" element={<CustomerPaymentCheckout />} />
              <Route path="/billing" element={<CustomerBilling />} />
            </Route>
          </Route>

          {/* Protected staff portal */}
          <Route element={<RequireAuth allowedRoles={[...STAFF_ROLES, ...MANAGER_ROLES]} />}>
            <Route element={<StaffLayouts />}>
              <Route path="/staff-dashboard" element={<StaffDashboard />} />
              <Route path="/staff-shifts" element={<StaffDashboard initialTab="shifts" />} />
              <Route path="/staff-support-tickets" element={<Navigate to="/staff-dashboard" replace />} />
              <Route path="/staff-tickets" element={<Navigate to="/staff-dashboard" replace />} />
              <Route path="/staff-move-outs" element={<StaffInspectionsPage />} />
              <Route path="/staff-inspections" element={<StaffInspectionsPage />} />
              {/* Đóng/Vô hiệu hóa toàn bộ route dẫn tới trang tạo đơn tại quầy (Walk-in Booking) */}
              <Route path="/walk-in" element={<Navigate to="/staff-dashboard" replace />} />
              <Route path="/walk-in-booking" element={<Navigate to="/staff-dashboard" replace />} />
              <Route path="/staff-walk-in" element={<Navigate to="/staff-dashboard" replace />} />
              <Route path="/staff-booking" element={<Navigate to="/staff-dashboard" replace />} />
            </Route>
          </Route>

          {/* Protected management portal: shared layout chrome for Manager & Admin */}
          <Route element={<AdminLayouts />}>
            {/* Manager operations console: accessible to Facility Managers & System Administrators */}
            <Route element={<RequireAuth allowedRoles={[...MANAGER_ROLES, ...ADMIN_ROLES]} />}>
              <Route path="/manager-dashboard" element={<ManagerDashboard />} />
              <Route path="/manager-units" element={<ManagerUnits />} />
              <Route path="/manager-transfer-requests" element={<ManagerTransferRequests />} />
              <Route path="/manager-shifts" element={<ManagerShifts />} />
              <Route path="/manager-tickets" element={<ManagerTicketsPage />} />
              <Route path="/manager-move-outs" element={<ManagerExpiringContractsPage />} />
              <Route path="/manager-expiring-contracts" element={<ManagerExpiringContractsPage />} />
              <Route path="/manager-charge-proposals" element={<ManagerChargeProposals />} />
              <Route path="/manager-refund-approvals" element={<ManagerRefundApprovals />} />
              <Route path="/manager-agreements" element={<ManagerAgreements />} />
              <Route path="/manager-agreements/:id" element={<ManagerAgreementDetailPage />} />
              <Route path="/manager-delinquent-cases" element={<ManagerDelinquentCases />} />
              <Route path="/manager-users" element={<ManagerFacilityUsersPage />} />
              <Route path="/manager-facility-users" element={<ManagerFacilityUsersPage />} />
            </Route>

            {/* Business Operations Manager portal (Role 4): system-wide facilities, pricing policies & reports */}
            <Route element={<RequireAuth allowedRoles={BUSINESS_OPERATIONS_ROLES} />}>
              <Route path="/ops" element={<Navigate to="/ops-overview" replace />} />
              <Route path="/ops-overview" element={<AdminDashboard />} />
              <Route path="/ops-revenue" element={<AdminDashboard key="ops-revenue" section="revenue" />} />
              <Route path="/ops-capacity" element={<AdminDashboard key="ops-capacity" section="capacity" />} />
              <Route path="/ops-facility-report" element={<AdminDashboard key="ops-facilities" section="facilities" />} />
              <Route path="/ops-facilities" element={<AdminCrudPage key="ops-facilities" resource="facilities" />} />
              <Route path="/ops-facilities/:id" element={<AdminCrudPage key="ops-facility-detail" resource="facilities" />} />
              <Route path="/ops-pricing" element={<ManagerPricing />} />
            </Route>

            {/* Admin governance portal (Role 5): strictly restricted to System Administrators */}
            <Route element={<RequireAuth allowedRoles={ADMIN_ROLES} />}>
              <Route path="/admin" element={<Navigate to="/admin-users" replace />} />
              <Route path="/admin-overview" element={<Navigate to="/admin-users" replace />} />
              <Route path="/admin-revenue" element={<Navigate to="/admin-users" replace />} />
              <Route path="/admin-capacity" element={<Navigate to="/admin-users" replace />} />
              <Route path="/admin-facility-report" element={<Navigate to="/admin-users" replace />} />
              <Route path="/admin-facilities" element={<Navigate to="/admin-users" replace />} />
              <Route path="/admin-facilities/:id" element={<Navigate to="/admin-users" replace />} />
              <Route path="/admin-users" element={<AdminUsers />} />
              <Route path="/admin-users/:id" element={<AdminUserDetail />} />
              <Route path="/admin-audit-log" element={<AdminAuditLog />} />
              <Route path="/admin-pricing" element={<Navigate to="/admin-users" replace />} />
            </Route>
          </Route>

          {/* Catch-all fallback */}
          <Route path="*" element={<Navigate to={window.location.origin === portals.app ? "/dashboard" : "/home"} replace />} />
        </Routes>
      </Suspense>
    </PageTransition>
    </HeaderShellContext.Provider>
  );
}

export default AppRoutes;
