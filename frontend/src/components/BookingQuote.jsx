import { useCustomerText } from "../hooks/useCustomerText";
import { GoodsSummary } from "./BookingGoods";
import { EARLY_MOVE_OUT_NOTICE } from "../domain/usecases/earlyMoveOut";
import { Box, CalendarDays, ChevronDown, Clock, QrCode, ShieldCheck, Tag } from "lucide-react";
import { getStorageUnitPhoto } from "../constants/assets";
import { UNIT_TYPE_PHOTOS } from "../constants/unitTypePhotos";

// Tạm ẩn ô "Mã khuyến mại" vì chưa kích hoạt trong giai đoạn này. Đổi thành true để hiện lại.
const SHOW_PROMO_CODE = true;

function Card({ title, children }) {
  return (
    <section className="booking-panel quote-card">
      <h2>{title}</h2>
      {children}
    </section>
  );
}

export default function BookingQuote({
  onEditDetails,
  onEditGoods,
  draft,
  patch,
  facility,
  size,
  quote,
  isLive = true,
  promo,
  setPromo,
  voucherError = "",
}) {
  const { tx, lang, money: localizedMoney } = useCustomerText();
  const isEn = lang === "en";
  const editHandler = onEditGoods || onEditDetails;
  const applyPromo = () =>
    setPromo({
      code: draft.promoCode.trim().toUpperCase(),
      valid: isLive || draft.promoCode.trim().toUpperCase() === "GOBOX100",
    });

  return (
    <div className="booking-quote-layout">
      <div>
        <Card title={isEn ? "Selected storage" : "Chi tiết kho đã chọn"}>
          <div className="quote-storage">
            <img
              src={UNIT_TYPE_PHOTOS[size?.id] || facility?.imageUrl || getStorageUnitPhoto("S-DRY", facility?.id)}
              alt={`${isEn ? "Storage" : "Kho"}: ${size?.name || tx("Kho")}`}
            />
            <div>
              <h3>{facility?.name}</h3>
              <p>{[facility?.address, facility?.city].filter(Boolean).join(", ")}</p>
              <div className="quote-badges">
                <span>
                  <Box size={14} aria-hidden="true" />
                  {size?.name || tx("Ô kho")} · {size?.area != null ? `${size.area} m²` : ""}
                </span>
                <span>{draft.volume} m³</span>
                <span>{draft.storageMode === "frozen" ? tx("Kho đông lạnh") : tx("Kho thường")}</span>
              </div>
              {size?.dimensions && (
                <p>
                  <Box size={15} aria-hidden="true" />
                  {isEn ? "Dimensions:" : "Kích thước:"} {size.dimensions}
                </p>
              )}
              <p>
                <CalendarDays size={15} aria-hidden="true" />
                {isEn ? "Start date:" : "Ngày bắt đầu thuê:"}{" "}
                {draft.date?.toLocaleDateString(isEn ? "en-US" : "vi-VN")}
              </p>
              <p>
                <Clock size={15} aria-hidden="true" />
                {isEn ? "Term:" : "Thời hạn:"} {tx(draft.duration)}
              </p>
            </div>
          </div>

          <GoodsSummary
            embedded
            categories={draft.goodsCategories}
            description={draft.goodsDescription}
            onEdit={editHandler}
          />
        </Card>

        {quote && (
          <Card title={isEn ? "Price breakdown" : "Chi tiết báo giá"}>
            <div className="quote-price-main">
              <Box size={23} aria-hidden="true" />
              <span>
                {isEn ? "Base storage rent" : "Tiền thuê kho cơ bản"}
                <small>
                  {quote.months > 1
                    ? isEn
                      ? `${quote.months} months · ${localizedMoney(quote.baseMonthlyRate)}/month`
                      : `${quote.months} tháng · ${localizedMoney(quote.baseMonthlyRate)}/tháng`
                    : `${quote.months} ${isEn ? "month" : "tháng"}`}
                </small>
              </span>
              <strong>{localizedMoney(quote.storage)}</strong>
            </div>

            <dl className="quote-breakdown">
              {quote.bookingFee > 0 && (
                <div>
                  <dt>{isEn ? "Booking fee" : "Phí đặt chỗ"}</dt>
                  <dd>{localizedMoney(quote.bookingFee)}</dd>
                </div>
              )}
              {quote.discount > 0 && (
                <div className="quote-discount">
                  <dt>
                    {isEn ? "Promotion (first period)" : "Khuyến mại (kỳ đầu)"}{" "}
                    {promo?.code || quote.appliedPromotionCode}
                  </dt>
                  <dd>−{localizedMoney(quote.discount)}</dd>
                </div>
              )}
              <div>
                <dt>
                  {isEn ? "Subtotal" : "Tạm tính"}
                  <small>
                    {isEn
                      ? [
                          "Full-term rent",
                          quote.bookingFee > 0 ? "+ booking fee" : "",
                          quote.discount > 0 ? "− discount" : "",
                        ]
                          .filter(Boolean)
                          .join(" ")
                      : [
                          "Tiền thuê toàn kỳ",
                          quote.bookingFee > 0 ? "+ phí đặt chỗ" : "",
                          quote.discount > 0 ? "− khuyến mại" : "",
                        ]
                          .filter(Boolean)
                          .join(" ")}
                  </small>
                </dt>
                <dd>{localizedMoney(quote.contractTaxableSubtotal)}</dd>
              </div>
              <div>
                <dt>
                  {quote.months > 1
                    ? isEn
                      ? `VAT (full contract${quote.vatRatePercent > 0 ? ` · ${quote.vatRatePercent}%` : ""})`
                      : `VAT toàn hợp đồng${quote.vatRatePercent > 0 ? ` (${quote.vatRatePercent}%)` : ""}`
                    : quote.vatRatePercent > 0
                      ? `VAT (${quote.vatRatePercent}%)`
                      : "VAT"}
                </dt>
                <dd>{localizedMoney(quote.tax)}</dd>
              </div>
              <div>
                <dt>
                  {isEn ? "Security deposit" : "Tiền cọc"}
                  <small>{tx("Hoàn trả theo điều kiện hợp đồng")}</small>
                </dt>
                <dd>{localizedMoney(quote.deposit)}</dd>
              </div>
            </dl>

            <div className="quote-total">
              <strong>{isEn ? "Contract total" : "Tổng hợp đồng"}</strong>
              <strong>{localizedMoney(quote.total)}</strong>
            </div>

            <section
              className="quote-first-ticket"
              aria-label={isEn ? "First payment summary" : "Thanh toán lần đầu"}
            >
              <span className="quote-ticket-eyebrow">
                {isEn ? "FIRST PAYMENT ONLY" : "THANH TOÁN LẦN ĐẦU CHỈ"}
              </span>
              <strong className="quote-ticket-amount">{localizedMoney(quote.firstPayment)}</strong>
              <p className="quote-ticket-note">
                {(() => {
                  const parts = isEn
                    ? [
                        "first month's rent",
                        quote.deposit > 0 ? "refundable deposit" : "",
                        quote.bookingFee > 0 ? "booking fee" : "",
                        quote.firstPeriodTax > 0 ? "first-period VAT" : "",
                      ].filter(Boolean)
                    : [
                        "tiền thuê tháng đầu",
                        quote.deposit > 0 ? "tiền cọc" : "",
                        quote.bookingFee > 0 ? "phí đặt chỗ" : "",
                        quote.firstPeriodTax > 0 ? "VAT kỳ đầu" : "",
                      ].filter(Boolean);
                  const discountSuffix =
                    quote.discount > 0
                      ? isEn
                        ? " (after promotion discount)"
                        : " (đã trừ khuyến mại)"
                      : "";
                  const includesText = isEn
                    ? `Includes ${parts.join(", ")}${discountSuffix}.`
                    : `Gồm ${parts.join(", ")}${discountSuffix}.`;
                  const scheduleText =
                    quote.months > 1
                      ? isEn
                        ? " Remaining monthly rent invoices are issued 7 days before each monthly billing date under your contract."
                        : " Tiền thuê các tháng còn lại được phát hành hóa đơn định kỳ hàng tháng (trước hạn 7 ngày) theo lịch hợp đồng."
                      : "";
                  return `${includesText}${scheduleText}`;
                })()}
              </p>

              <details className="quote-ticket-details">
                <summary>
                  <span>{isEn ? "Payment breakdown" : "Chi tiết khoản thanh toán"}</span>
                  <ChevronDown size={15} aria-hidden="true" />
                </summary>
                <dl className="quote-ticket-list">
                  <div>
                    <dt>{isEn ? "First month's rent" : "Tiền thuê tháng đầu"}</dt>
                    <dd>{localizedMoney(quote.baseMonthlyRate)}</dd>
                  </div>
                  {quote.discount > 0 && (
                    <div className="is-discount">
                      <dt>
                        {isEn ? "First-period discount" : "Khuyến mại kỳ đầu"}{" "}
                        {promo?.code || quote.appliedPromotionCode}
                      </dt>
                      <dd>−{localizedMoney(quote.discount)}</dd>
                    </div>
                  )}
                  {quote.bookingFee > 0 && (
                    <div>
                      <dt>{isEn ? "Booking fee" : "Phí đặt chỗ"}</dt>
                      <dd>{localizedMoney(quote.bookingFee)}</dd>
                    </div>
                  )}
                  {(quote.firstPeriodTax > 0 || quote.vatRatePercent > 0) && (
                    <div>
                      <dt>
                        {isEn
                          ? `First-period VAT${quote.vatRatePercent > 0 ? ` (${quote.vatRatePercent}%)` : ""}`
                          : `VAT kỳ đầu${quote.vatRatePercent > 0 ? ` (${quote.vatRatePercent}%)` : ""}`}
                      </dt>
                      <dd>{localizedMoney(quote.firstPeriodTax)}</dd>
                    </div>
                  )}
                  {quote.deposit > 0 && (
                    <div>
                      <dt>{isEn ? "Security deposit" : "Tiền cọc"}</dt>
                      <dd>{localizedMoney(quote.deposit)}</dd>
                    </div>
                  )}
                  <div className="is-sum">
                    <dt>{isEn ? "Due now" : "Tổng thanh toán lần đầu"}</dt>
                    <dd>{localizedMoney(quote.firstPayment)}</dd>
                  </div>
                </dl>
              </details>
            </section>

            <p role="note" className="quote-policy-note">
              {isEn ? EARLY_MOVE_OUT_NOTICE.en : EARLY_MOVE_OUT_NOTICE.vi}
            </p>
          </Card>
        )}

        {SHOW_PROMO_CODE && (
          <Card title={tx("Mã khuyến mại")}>
            <div className="quote-promo">
              <label>
                <span className="sr-only">{tx("Mã khuyến mại")}</span>
                <input
                  value={draft.promoCode || ""}
                  placeholder={tx("Nhập mã khuyến mại")}
                  maxLength={40}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      if (draft.promoCode?.trim()) applyPromo();
                    }
                  }}
                  onChange={(e) => {
                    patch({ promoCode: e.target.value });
                    setPromo(null);
                  }}
                />
              </label>
              <button type="button" disabled={!draft.promoCode?.trim()} onClick={applyPromo}>
                {tx("Áp dụng")}
              </button>
            </div>
            {voucherError && (
              <p role="status" className="quote-error">
                <Tag size={15} aria-hidden="true" />
                {voucherError}
              </p>
            )}
            {promo && !isLive && !voucherError && (
              <p role="status" className={promo.valid ? "quote-discount" : "quote-error"}>
                <Tag size={15} aria-hidden="true" />
                {promo.valid ? tx("Đã áp dụng mã mẫu.") : tx("Mã không hợp lệ.")}
              </p>
            )}
          </Card>
        )}
      </div>

      <div>
        <Card title={isEn ? "Payment method" : "Phương thức thanh toán"}>
          <div className="quote-method-fixed" role="group" aria-label={isEn ? "Supported payment method" : "Phương thức thanh toán hỗ trợ"}>
            <label className="is-selected quote-method-option">
              <input
                type="radio"
                name="paymentMethod"
                checked={draft.paymentMethod === "qr"}
                onChange={() => patch({ paymentTiming: "now", paymentMethod: "qr" })}
              />
              <QrCode size={26} aria-hidden="true" />
              <span>
                <strong>{isEn ? "SePay / VietQR bank transfer" : "Chuyển khoản QR (SePay / VietQR)"}</strong>
                <small>
                  {isEn
                    ? "Reservation is held for 15 minutes while you complete the QR transfer."
                    : "Hệ thống giữ chỗ 15 phút để bạn quét mã QR và đối soát tự động."}
                </small>
              </span>
            </label>
          </div>

          <div className="quote-checkin-reminder" role="note">
            <ShieldCheck size={18} aria-hidden="true" />
            <p>
              {isEn
                ? "Payment confirms your reservation. Your PIN is activated after staff verify your ID and complete unit handover at the facility."
                : "Thanh toán thành công xác nhận đặt chỗ, chưa phải bàn giao kho. Mã PIN sẽ được kích hoạt sau khi nhân viên kiểm tra CCCD và bàn giao kho tại cơ sở."}
            </p>
          </div>
        </Card>
      </div>
    </div>
  );
}
