import { useCallback, useEffect, useState } from "react";
import adminPoliciesService from "../api/adminPoliciesService";

const POLICY_TYPES = [
  { value: "", label: "Tất cả loại" },
  { value: "rental_terms", label: "Điều khoản thuê (rental_terms)" },
  { value: "deposit", label: "Đặt cọc (deposit)" },
  { value: "cancellation", label: "Hủy đơn (cancellation)" },
  { value: "renewal", label: "Gia hạn (renewal)" },
  { value: "move_out", label: "Trả kho (move_out)" },
  { value: "overdue", label: "Quá hạn (overdue)" },
];

const DEFAULT_CONTENT = {
  rental_terms: '{"min_months":1,"max_months":24}',
  deposit: '{"deposit_months":1}',
  cancellation: '{"refund_percent":100,"cutoff_hours":24}',
  renewal: '{"auto_invoice_days_before":7}',
  move_out: '{"refund_percent":100}',
  overdue: '{"grace_days":3,"default_after_days":30}',
};

export default function AdminPoliciesPage() {
  const [filterType, setFilterType] = useState("");
  const [policies, setPolicies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const [policyType, setPolicyType] = useState("overdue");
  const [version, setVersion] = useState("");
  const [validFrom, setValidFrom] = useState(() => new Date().toLocaleDateString("en-CA"));
  const [content, setContent] = useState(DEFAULT_CONTENT.overdue);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await adminPoliciesService.getPolicies(filterType);
      setPolicies(data);
    } catch (err) {
      setError(err.message || "Lỗi tải dữ liệu.");
    } finally {
      setLoading(false);
    }
  }, [filterType]);

  useEffect(() => {
    load();
  }, [load]);

  const handleTypeChange = (nextType) => {
    setPolicyType(nextType);
    setContent(DEFAULT_CONTENT[nextType] || "{}");
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      await adminPoliciesService.createPolicy({
        policyType,
        version: version.trim(),
        validFrom: validFrom || null,
        content,
      });
      setVersion("");
      await load();
    } catch (err) {
      setError(err.message || "Không thể tạo chính sách.");
    } finally {
      setSaving(false);
    }
  };

  const handleActivate = async (id) => {
    setError("");
    try {
      await adminPoliciesService.activatePolicy(id);
      await load();
    } catch (err) {
      setError(err.message || "Không thể kích hoạt chính sách.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Quản lý phiên bản chính sách thuê</h1>
          <p className="text-sm text-zinc-500">
            Tạo và kích hoạt phiên bản chính sách (BOM / Admin). Hợp đồng cũ giữ nguyên phiên bản đã ký.
            Lưu ý: Hiện chỉ <code className="font-mono">overdue</code> và <code className="font-mono">rental_terms</code> đang nối trực tiếp vào nghiệp vụ tự động; các loại còn lại lưu trữ để tham chiếu.
          </p>
        </div>
        <select
          aria-label="Lọc loại chính sách"
          value={filterType}
          onChange={(e) => setFilterType(e.target.value)}
          className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900"
        >
          {POLICY_TYPES.map((t) => (
            <option key={t.value} value={t.value}>{t.label}</option>
          ))}
        </select>
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </div>
      )}

      <form onSubmit={handleCreate} className="grid gap-4 rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900 md:grid-cols-4">
        <div>
          <label className="mb-1 block text-xs font-medium">Loại chính sách</label>
          <select
            value={policyType}
            onChange={(e) => handleTypeChange(e.target.value)}
            className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
          >
            {POLICY_TYPES.filter((t) => t.value).map((t) => (
              <option key={t.value} value={t.value}>{t.label}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium">Phiên bản</label>
          <input
            required
            placeholder="vd: v2.0"
            value={version}
            onChange={(e) => setVersion(e.target.value)}
            className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium">Hiệu lực từ</label>
          <input
            type="date"
            value={validFrom}
            onChange={(e) => setValidFrom(e.target.value)}
            className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
          />
        </div>
        <div className="flex items-end">
          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {saving ? "Đang lưu..." : "Tạo phiên bản mới"}
          </button>
        </div>
        <div className="md:col-span-4">
          <label className="mb-1 block text-xs font-medium">Nội dung JSON</label>
          <textarea
            rows={2}
            required
            value={content}
            onChange={(e) => setContent(e.target.value)}
            className="w-full rounded-lg border border-zinc-300 px-3 py-2 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-950"
          />
        </div>
      </form>

      <div className="overflow-x-auto rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-zinc-200 bg-zinc-50 text-xs uppercase dark:border-zinc-800 dark:bg-zinc-950">
            <tr>
              <th className="px-4 py-3">Loại</th>
              <th className="px-4 py-3">Phiên bản</th>
              <th className="px-4 py-3">Hiệu lực</th>
              <th className="px-4 py-3">Nội dung</th>
              <th className="px-4 py-3">Trạng thái</th>
              <th className="px-4 py-3 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {loading ? (
              <tr><td colSpan={6} className="px-4 py-6 text-center text-zinc-500">Đang tải...</td></tr>
            ) : policies.length === 0 ? (
              <tr><td colSpan={6} className="px-4 py-6 text-center text-zinc-500">Chưa có phiên bản chính sách nào.</td></tr>
            ) : (
              policies.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3 font-medium">{p.policyType}</td>
                  <td className="px-4 py-3">{p.version}</td>
                  <td className="px-4 py-3 text-xs">{p.validFrom} → {p.validTo || "Hiện tại"}</td>
                  <td className="px-4 py-3 font-mono text-xs">{p.content}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${p.isActive ? "bg-emerald-100 text-emerald-700" : "bg-zinc-100 text-zinc-600"}`}>
                      {p.isActive ? "Đang áp dụng" : "Lưu trữ"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    {!p.isActive && (
                      <button
                        type="button"
                        onClick={() => handleActivate(p.id)}
                        className="rounded-md border border-blue-600 px-3 py-1 text-xs font-medium text-blue-600 hover:bg-blue-50"
                      >
                        Kích hoạt
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
