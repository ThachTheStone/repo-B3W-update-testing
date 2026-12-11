import { useId, useRef } from "react";
import { createPortal } from "react-dom";
import SelectDropdown from "@/components/ui/select-dropdown";
import { useLanguage } from "../context/LanguageContext";
import { useModalDialog } from "../hooks/useModalDialog";

export default function StorageDeclareItemsDialog({
  unitCode,
  rows,
  categories,
  saving,
  error,
  onUpdateRow,
  onAddRow,
  onRemoveRow,
  onSubmit,
  onClose,
}) {
  const dialog = useRef(null);
  const titleId = useId();
  const baseFieldId = useId();
  const { t, lang } = useLanguage();
  const isVi = lang === "vi";

  useModalDialog(dialog);

  const handleDialogClick = (event) => {
    if (saving || event.target !== dialog.current || event.detail === 0) return;
    const rect = dialog.current.getBoundingClientRect();
    const outside =
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom;
    if (outside) onClose();
  };

  return createPortal(
    <dialog
      ref={dialog}
      className="rental-action-dialog storage-declare-dialog"
      data-lenis-prevent
      aria-labelledby={titleId}
      onClick={handleDialogClick}
      onCancel={(event) => {
        event.preventDefault();
        if (!saving) onClose();
      }}
    >
      <header className="rental-dialog-header">
        <div>
          {unitCode && <p>{unitCode}</p>}
          <h2 id={titleId}>{t("storage_pass.add_items", "Khai báo đồ đạc")}</h2>
        </div>
        <button
          type="button"
          autoFocus
          disabled={saving}
          onClick={() => !saving && onClose()}
          aria-label={isVi ? "Đóng" : "Close"}
        >
          <span className="material-symbols-outlined" aria-hidden="true">close</span>
        </button>
      </header>

      <div className="rental-dialog-content">
        <p className="rental-dialog-intro">
          {t("storage_pass.add_items_desc", "Thêm danh sách đồ đạc để quản lý và theo dõi tài sản")}
        </p>

        {error && (
          <div role="alert" className="storage-declare-error">
            {error}
          </div>
        )}

        <form onSubmit={onSubmit} className="storage-declare-form">
          <div className="storage-declare-rows">
            {rows.map((item, idx) => {
              const nameId = `${baseFieldId}-name-${idx}`;
              const categoryId = `${baseFieldId}-cat-${idx}`;
              const qtyId = `${baseFieldId}-qty-${idx}`;

              return (
                <fieldset key={idx} className="storage-declare-row">
                  <div className="storage-declare-row-head">
                    <legend className="storage-declare-row-title">
                      {t("storage_pass.item", "Vật phẩm")} #{idx + 1}
                    </legend>
                    {rows.length > 1 && (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => onRemoveRow(idx)}
                        className="storage-declare-remove"
                      >
                        {t("common.delete", "Xóa")}
                      </button>
                    )}
                  </div>

                  <div className="storage-declare-field">
                    <label htmlFor={nameId}>
                      {isVi ? "Tên đồ đạc" : "Item name"}
                    </label>
                    <input
                      id={nameId}
                      type="text"
                      disabled={saving}
                      placeholder={t("storage_pass.item_name_placeholder", "Nhập tên đồ đạc, vật phẩm...")}
                      value={item.itemName}
                      onChange={(e) => onUpdateRow(idx, { itemName: e.target.value })}
                      className="storage-declare-input"
                    />
                  </div>

                  <div className="storage-declare-grid">
                    <div className="storage-declare-field">
                      <label htmlFor={`${categoryId}-trigger`}>
                        {isVi ? "Phân loại" : "Category"}
                      </label>
                      <SelectDropdown
                        id={categoryId}
                        disabled={saving}
                        portalContainerRef={dialog}
                        value={item.category}
                        onChange={(e) => onUpdateRow(idx, { category: e.target.value })}
                        className="w-full"
                        triggerClassName="storage-declare-select-trigger"
                        menuClassName="storage-declare-select-menu"
                      >
                        {categories.map((c) => (
                          <option key={c.value} value={c.value}>{c.label}</option>
                        ))}
                      </SelectDropdown>
                    </div>

                    <div className="storage-declare-field">
                      <label htmlFor={qtyId}>
                        {t("storage_pass.quantity", "Số lượng")}
                      </label>
                      <input
                        id={qtyId}
                        type="number"
                        min="1"
                        disabled={saving}
                        value={item.quantity}
                        onChange={(e) =>
                          onUpdateRow(idx, { quantity: Math.max(1, parseInt(e.target.value, 10) || 1) })
                        }
                        className="storage-declare-input"
                      />
                    </div>
                  </div>
                </fieldset>
              );
            })}
          </div>

          <button
            type="button"
            disabled={saving}
            onClick={onAddRow}
            className="storage-declare-add-row"
          >
            + {t("storage_pass.add_another_item", "Thêm đồ đạc khác")}
          </button>

          <div className="storage-declare-actions">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="storage-declare-cancel"
            >
              {t("common.cancel", "Hủy")}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="storage-entry-primary storage-declare-submit"
            >
              {saving ? t("common.loading", "Đang lưu...") : t("storage_pass.save_items", "Lưu danh sách đồ đạc")}
            </button>
          </div>
        </form>
      </div>
    </dialog>,
    document.body
  );
}
