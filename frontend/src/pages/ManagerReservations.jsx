import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { X } from "lucide-react";
import SelectDropdown from "@/components/ui/select-dropdown";
import { useLanguage } from "../context/LanguageContext";
import { TableSkeleton } from "../components/SkeletonLoader";
import EmptyState from "../components/EmptyState";
import { FacilityBarActions } from "../components/FacilitySwitcher";
import managerService from "../api/managerCoreService";
import { useManagerFacility } from "../context/ManagerFacilityContext";
import { formatVnd } from "../lib/utils";

// Issue #62: FM sees customer reservations as soon as they are created,
// including the ones not paid yet (no RentalAgreement exists before payment).

const PAGE_SIZE = 20;

// Tabs map to the `status` query of GET /api/manager/facilities/{id}/reservations.
const TABS = [
  { value: "all", vi: "Tất cả", en: "All" },
  { value: "awaiting_payment", vi: "Chờ thanh toán", en: "Awaiting payment" },
  { value: "upcoming", vi: "Sắp nhận kho", en: "Upcoming check-in" },
  { value: "confirmed", vi: "Đã xác nhận", en: "Confirmed" },
  { value: "checked_in,converted,completed", vi: "Đã nhận kho", en: "Checked in" },
  { value: "cancelled,expired,no_show", vi: "Đã hủy / Hết hạn", en: "Cancelled / Expired" },
];

const RESERVATION_STATUS = {
  pending: { vi: "Chờ thanh toán", en: "Pending payment", cls: "bg-amber-50 text-amber-700 border-amber-200" },
  awaiting_deposit: { vi: "Chờ đặt cọc", en: "Awaiting deposit", cls: "bg-amber-50 text-amber-700 border-amber-200" },
  confirmed: { vi: "Đã xác nhận", en: "Confirmed", cls: "bg-blue-50 text-blue-700 border-blue-200" },
  checked_in: { vi: "Đã nhận kho", en: "Checked in", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  converted: { vi: "Đã lập hợp đồng", en: "Converted", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  completed: { vi: "Hoàn tất", en: "Completed", cls: "bg-slate-100 text-slate-700 border-slate-200" },
  no_show: { vi: "Không đến", en: "No show", cls: "bg-rose-50 text-rose-700 border-rose-200" },
  cancelled: { vi: "Đã hủy", en: "Cancelled", cls: "bg-slate-100 text-slate-600 border-slate-200" },
  expired: { vi: "Hết hạn giữ chỗ", en: "Expired", cls: "bg-slate-100 text-slate-600 border-slate-200" },
};

const PAYMENT_STATUS = {
  paid: { vi: "Đã thanh toán", en: "Paid", cls: "text-emerald-700" },
  partially_paid: { vi: "Thanh toán một phần", en: "Partially paid", cls: "text-amber-700" },
  unpaid: { vi: "Chưa thanh toán", en: "Unpaid", cls: "text-rose-600" },
  no_invoice: { vi: "Chưa tạo hóa đơn", en: "No invoice yet", cls: "text-slate-500" },
};

function formatDate(value) {
  if (!value) return "—";
  const [y, m, d] = String(value).slice(0, 10).split("-");
  return y && m && d ? `${d}/${m}/${y}` : value;
}

function formatDateTime(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour12: false,
    timeZone: "Asia/Ho_Chi_Minh",
  });
}

export default function ManagerReservations() {
  const { lang } = useLanguage();
  const L = (vi, en) => (lang === "en" ? en : vi);
  const { facilityId, loading: facilityLoading } = useManagerFacility();

  const [tab, setTab] = useState("all");
  const [search, setSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [pageNumber, setPageNumber] = useState(1);

  const [items, setItems] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(null);

  const load = useCallback(async () => {
    if (!facilityId) {
      if (!facilityLoading) setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const page = await managerService.getReservations(facilityId, {
        status: tab,
        search: appliedSearch || undefined,
        from: from || undefined,
        to: to || undefined,
        pageNumber,
        pageSize: PAGE_SIZE,
      });
      setItems(page?.items ?? []);
      setTotalCount(page?.totalCount ?? 0);
      setTotalPages(page?.totalPages ?? 0);
    } catch (err) {
      setError(err?.message || L("Không tải được danh sách đơn đặt kho.", "Failed to load reservations."));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [facilityId, facilityLoading, tab, appliedSearch, from, to, pageNumber]);

  useEffect(() => {
    load();
  }, [load]);

  function changeFilter(setter) {
    return (value) => {
      setter(value);
      setPageNumber(1);
    };
  }

  const statusBadge = (status) => {
    const s = RESERVATION_STATUS[String(status || "").toLowerCase()];
    return (
      <span className={`inline-flex items-center whitespace-nowrap rounded border px-2 py-0.5 text-[11px] font-medium ${s?.cls || "bg-slate-50 text-slate-600 border-slate-200"}`}>
        {s ? L(s.vi, s.en) : status}
      </span>
    );
  };

  const paymentLabel = (paymentStatus) => {
    const p = PAYMENT_STATUS[String(paymentStatus || "").toLowerCase()];
    return <span className={`font-semibold ${p?.cls || "text-slate-500"}`}>{p ? L(p.vi, p.en) : paymentStatus || "—"}</span>;
  };

  return (
    <div className="space-y-4">
      <FacilityBarActions>
        <button
          type="button"
          onClick={load}
          disabled={loading || facilityLoading || !facilityId}
          className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
        >
          {loading ? L("Đang tải...", "Loading...") : L("Làm mới", "Refresh")}
        </button>
      </FacilityBarActions>

      <div>
        <h1 className="text-lg font-bold text-slate-900">{L("Đơn đặt kho", "Reservations")}</h1>
        <p className="text-xs text-slate-500">
          {L(
            "Tất cả đơn khách đặt tại cơ sở, kể cả đơn chưa thanh toán. Hợp đồng chỉ được tạo sau khi khách thanh toán.",
            "Every reservation at this facility, including unpaid ones. Agreements are created only after payment."
          )}
        </p>
      </div>

      {error && (
        <div role="alert" className="rounded-md border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
          {error}
        </div>
      )}

      <div className="rounded-lg border border-slate-200 bg-white">
        <div className="flex flex-wrap gap-1 border-b border-slate-100 px-3 pt-3">
          {TABS.map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => changeFilter(setTab)(item.value)}
              className={`rounded-t-md border-b-2 px-3 py-1.5 text-xs font-semibold transition ${
                tab === item.value ? "border-blue-600 text-blue-700" : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              {L(item.vi, item.en)}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 border-b border-slate-100 p-3 text-xs">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") changeFilter(setAppliedSearch)(search.trim());
            }}
            onBlur={() => search.trim() !== appliedSearch && changeFilter(setAppliedSearch)(search.trim())}
            placeholder={L("Tìm mã đơn / tên / SĐT / email / ô kho...", "Search code / name / phone / email / unit...")}
            className="w-72 rounded-md border border-slate-200 px-3 py-1.5 text-xs text-slate-700 placeholder-slate-400 focus:border-blue-500 focus:outline-none"
          />
          <label className="flex items-center gap-1.5 text-slate-500">
            {L("Nhận kho từ", "Check-in from")}
            <input
              type="date"
              value={from}
              onChange={(e) => changeFilter(setFrom)(e.target.value)}
              className="rounded-md border border-slate-200 px-2 py-1 text-xs text-slate-700"
            />
          </label>
          <label className="flex items-center gap-1.5 text-slate-500">
            {L("đến", "to")}
            <input
              type="date"
              value={to}
              onChange={(e) => changeFilter(setTo)(e.target.value)}
              className="rounded-md border border-slate-200 px-2 py-1 text-xs text-slate-700"
            />
          </label>
          {(from || to || appliedSearch) && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setAppliedSearch("");
                setFrom("");
                setTo("");
                setPageNumber(1);
              }}
              className="text-xs font-semibold text-blue-600 hover:underline"
            >
              {L("Xóa bộ lọc", "Clear filters")}
            </button>
          )}
          <span className="ml-auto text-slate-500">
            {L("Tổng", "Total")}: <strong className="text-slate-800">{totalCount}</strong> {L("đơn", "reservations")}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-4 py-3">{L("Mã đơn", "Code")}</th>
                <th className="px-4 py-3">{L("Khách hàng", "Customer")}</th>
                <th className="px-4 py-3">{L("Loại ô / Ô kho", "Unit type / Unit")}</th>
                <th className="px-4 py-3">{L("Ngày nhận kho", "Check-in date")}</th>
                <th className="px-4 py-3 text-right">{L("Tổng tạm tính", "Quoted total")}</th>
                <th className="px-4 py-3">{L("Thanh toán", "Payment")}</th>
                <th className="px-4 py-3 text-center">{L("Trạng thái", "Status")}</th>
                <th className="px-4 py-3 text-right">{L("Thao tác", "Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="p-0">
                    <TableSkeleton rows={5} columns={8} />
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-4">
                    <EmptyState
                      icon="event_note"
                      title={L("Không có đơn đặt kho nào", "No reservations")}
                      description={L(
                        "Chưa có đơn đặt kho nào phù hợp với bộ lọc tại cơ sở này.",
                        "No reservation at this facility matches the filters."
                      )}
                    />
                  </td>
                </tr>
              ) : (
                items.map((r) => (
                  <tr key={r.id} className="text-slate-700 transition hover:bg-slate-50/60">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{r.reservationCode}</div>
                      <div className="text-[11px] text-slate-400">{L("Đặt lúc", "Created")} {formatDateTime(r.createdAt)}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-800">{r.customerName}</div>
                      <div className="text-[11px] text-slate-500">{r.customerPhone || r.customerEmail || "—"}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div>{r.unitTypeName || "—"}</div>
                      <div className="font-mono text-[11px] text-slate-500">{r.assignedUnitCode || L("Chưa gán ô", "No unit yet")}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-800">{formatDate(r.startDate)}</div>
                      <div className="text-[11px] text-slate-400">→ {formatDate(r.endDate)}</div>
                    </td>
                    <td className="px-4 py-3 text-right font-medium">{formatVnd(r.quotedTotal)}</td>
                    <td className="px-4 py-3">
                      {paymentLabel(r.paymentStatus)}
                      {r.invoicedAmount > 0 && (
                        <div className="text-[11px] text-slate-400">
                          {formatVnd(r.paidAmount)} / {formatVnd(r.invoicedAmount)}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center">{statusBadge(r.status)}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSelected(r)}
                          className="cursor-pointer rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                        >
                          {L("Xem", "View")}
                        </button>
                        {r.agreementId && (
                          <Link
                            to={`/manager/agreements/${r.agreementId}`}
                            className="rounded-md border border-blue-200 bg-blue-50 px-2 py-1 text-xs font-medium text-blue-700 transition hover:bg-blue-100"
                          >
                            {L("Hợp đồng", "Agreement")}
                          </Link>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-end gap-2 border-t border-slate-100 p-3 text-xs">
            <button
              type="button"
              disabled={pageNumber <= 1 || loading}
              onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
              className="rounded-md border border-slate-200 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              {L("Trước", "Prev")}
            </button>
            <span className="text-slate-500">
              {pageNumber} / {totalPages}
            </span>
            <button
              type="button"
              disabled={pageNumber >= totalPages || loading}
              onClick={() => setPageNumber((p) => p + 1)}
              className="rounded-md border border-slate-200 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              {L("Sau", "Next")}
            </button>
          </div>
        )}
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/50 p-4">
          <div className="relative w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-start justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {L("Đơn đặt kho", "Reservation")} {selected.reservationCode}
                </h2>
                <p className="text-[11px] text-slate-500">
                  {L("Đặt lúc", "Created")} {formatDateTime(selected.createdAt)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {statusBadge(selected.status)}
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  aria-label={L("Đóng", "Close")}
                  className="cursor-pointer rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <dl className="grid grid-cols-2 gap-3 text-xs">
              <Info label={L("Khách hàng", "Customer")}>
                <div className="font-bold text-slate-900">{selected.customerName}</div>
                <div className="text-slate-500">{selected.customerPhone || "—"}</div>
                <div className="truncate text-slate-500">{selected.customerEmail || "—"}</div>
              </Info>
              <Info label={L("Loại ô / Ô kho", "Unit type / Unit")}>
                <div className="font-bold text-slate-900">{selected.unitTypeName || "—"}</div>
                <div className="font-mono text-slate-500">{selected.assignedUnitCode || L("Chưa gán ô", "No unit yet")}</div>
              </Info>
              <Info label={L("Thời gian thuê", "Rental period")}>
                <div className="font-bold text-slate-900">
                  {formatDate(selected.startDate)} → {formatDate(selected.endDate)}
                </div>
              </Info>
              <Info label={L("Giữ chỗ đến", "Hold until")}>
                <div className="font-bold text-slate-900">{formatDateTime(selected.holdUntil)}</div>
              </Info>
              <Info label={L("Thanh toán", "Payment")}>
                <div>{paymentLabel(selected.paymentStatus)}</div>
                <div className="text-slate-500">
                  {L("Đã trả", "Paid")}: {formatVnd(selected.paidAmount)} / {formatVnd(selected.invoicedAmount || selected.quotedTotal)}
                </div>
                <div className="text-slate-500">
                  {L("Cọc", "Deposit")}: {formatVnd(selected.depositSnapshot)}
                </div>
              </Info>
              <Info label={L("Nhân viên nhận kho", "Check-in staff")}>
                <div className="font-bold text-slate-900">{selected.assignedStaffName || L("Chưa giao", "Not assigned")}</div>
                {selected.confirmedAt && (
                  <div className="text-slate-500">
                    {L("Xác nhận lúc", "Confirmed at")} {formatDateTime(selected.confirmedAt)}
                  </div>
                )}
              </Info>
            </dl>

            <div className="mt-4 flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-3">
              {String(selected.status).toLowerCase() === "confirmed" && (
                <Link
                  to="/manager/dashboard"
                  className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  {L("Giao việc nhận kho cho nhân viên", "Assign check-in staff")}
                </Link>
              )}
              {selected.agreementId && (
                <Link
                  to={`/manager/agreements/${selected.agreementId}`}
                  className="rounded-md bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  {L("Xem hợp đồng", "View agreement")} {selected.agreementNo}
                </Link>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Info({ label, children }) {
  return (
    <div className="rounded-lg border border-slate-100 bg-slate-50/50 p-2.5">
      <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{label}</dt>
      <dd className="mt-0.5 space-y-0.5">{children}</dd>
    </div>
  );
}
