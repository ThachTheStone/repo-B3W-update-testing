import { useEffect } from "react";
import { Box, CalendarDays, Clock, CreditCard, QrCode, Truck, Tag, MapPin, LoaderCircle, BadgeCheck, AlertCircle } from "lucide-react";
import { getStorageUnitPhoto } from "../constants/assets";
import { quoteMoney } from "../data/bookingQuotePreview";

function Card({ title, children }) {
  return <section className="booking-panel quote-card"><h2>{title}</h2>{children}</section>;
}

export default function BookingQuote({
  draft,
  patch,
  facility,
  size,
  quote,
  liveQuoteState,
  shipping,
  setShipping,
  promo,
  onApplyPromo,
  onClearPromo,
}) {
  const pickup = draft.service === "pickup";
  const address = (draft.pickupAddress || "").trim();
  const shippingReady = shipping?.address === address;
  const estimating = pickup && address.length >= 10 && !shippingReady;

  useEffect(() => {
    if (!pickup || address.length < 10 || shippingReady) return;
    const timer = window.setTimeout(() => setShipping({ address }), 700);
    return () => window.clearTimeout(timer);
  }, [pickup, address, shippingReady, setShipping]);

  const isLive = Boolean(!pickup && liveQuoteState?.data);
  const storageFee = isLive ? liveQuoteState.data.rentSubtotal : quote.storage;
  const bookingFee = isLive ? liveQuoteState.data.bookingFee : 0;
  const taxAmount = isLive ? liveQuoteState.data.totalTaxAmount : quote.tax;
  const depositAmount = isLive ? liveQuoteState.data.depositAmount : quote.deposit;
  const discountAmount = isLive ? liveQuoteState.data.discountAmount : quote.discount;
  const totalPayable = isLive ? liveQuoteState.data.firstPaymentAmount : quote.total;
  const appliedPromoLabel = isLive
    ? liveQuoteState.data.appliedPromotionCode
    : promo?.valid
    ? promo.code
    : "";

  const applyPromo = () => {
    const code = (draft.promoCode || "").trim().toUpperCase();
    if (!code) return;
    onApplyPromo?.(code);
  };

  return (
    <>
      <p className="quote-demo">
        <BadgeCheck size={16} />
        {isLive
          ? "Báo giá trực tiếp từ hệ thống GoBox — nhấn thanh toán để giữ chỗ 15 phút và tạo mã SePay VietQR."
          : "Bản xem thử — giá minh họa cho hình thức lấy tận nhà hoặc khi backend chưa phản hồi."}
      </p>

      {!pickup && liveQuoteState?.error && (
        <p className="quote-error" role="alert">
          <AlertCircle size={16} />
          {liveQuoteState.error}
        </p>
      )}

      <div className="booking-quote-layout">
        <div>
          <Card title="Chi tiết kho &amp; khách hàng">
            <div className="quote-storage">
              <img
                src={pickup ? `/images/booking/${draft.size}.svg` : facility?.imageUrl || getStorageUnitPhoto("S-DRY", facility?.id)}
                alt={`Minh họa ${size?.name || "kho"}`}
              />
              <div>
                <h3>{pickup ? "Lấy hàng tận nhà" : facility?.name}</h3>
                {!pickup && <p>{[facility?.address, facility?.city].filter(Boolean).join(", ")}</p>}
                <div className="quote-badges">
                  <span><Box size={14} />{draft.volume} m³</span>
                  <span>{draft.ac ? "Có điều hòa" : "Không điều hòa"}</span>
                </div>
                <p><CalendarDays size={16} />Ngày gửi: {draft.date?.toLocaleDateString("vi-VN")}</p>
                <p><Clock size={16} />{draft.time} · {draft.duration === "unknown" ? "Chưa xác định (1 tháng)" : draft.duration}</p>
                <p><strong>Khách hàng:</strong> {draft.name} · {draft.phone} · {draft.email}</p>
              </div>
            </div>
          </Card>

          {pickup && (
            <Card title="Nhập địa chỉ lấy hàng">
              <label>
                Địa chỉ lấy hàng *
                <textarea
                  required
                  minLength={10}
                  maxLength={500}
                  autoComplete="street-address"
                  placeholder="Số nhà, tên đường, phường/xã, tỉnh/thành phố"
                  value={draft.pickupAddress || ""}
                  onChange={(e) => {
                    patch({ pickupAddress: e.target.value });
                    setShipping(null);
                  }}
                />
              </label>
              <p className="booking-hint">Nhập địa chỉ đầy đủ để ước tính phí vận chuyển và bốc xếp.</p>
              <div className="quote-shipping" role="status">
                {estimating ? (
                  <><LoaderCircle className="quote-spinner" size={20} />Đang ước tính phí lấy hàng…</>
                ) : shippingReady ? (
                  <><Truck size={20} /><span>Phí ship ước tính <strong>{quoteMoney(quote.shipping)}</strong><small>Mức phí minh họa; phí thực tế sẽ được xác nhận sau.</small></span></>
                ) : (
                  <><MapPin size={20} />Vui lòng nhập địa chỉ (ít nhất 10 ký tự).</>
                )}
              </div>
            </Card>
          )}

          <Card title="Chi tiết giá">
            {liveQuoteState?.loading && !pickup && (
              <p className="booking-hint" role="status">Đang tính báo giá thực tế từ hệ thống…</p>
            )}
            <div className="quote-price-main">
              <Box size={25} />
              <span>
                Phí lưu trữ
                <small>{isLive ? `${quoteMoney(liveQuoteState.data.baseMonthlyRate)}/tháng × ${liveQuoteState.data.durationMonths} tháng` : "Giá hàng tháng · minh họa"}</small>
              </span>
              <strong>{quoteMoney(storageFee)}</strong>
            </div>
            {pickup && (
              <div className="quote-price-main">
                <Truck size={25} />
                <span>Vận chuyển &amp; bốc xếp<small>Lấy hàng tận nhà · ước tính</small></span>
                <strong>{quoteMoney(quote.shipping)}</strong>
              </div>
            )}
            <dl className="quote-breakdown">
              {bookingFee > 0 && <div><dt>Phí đặt chỗ</dt><dd>{quoteMoney(bookingFee)}</dd></div>}
              <div><dt>Thuế VAT</dt><dd>{quoteMoney(taxAmount)}</dd></div>
              <div><dt>Tiền cọc<small>Hoàn trả theo điều kiện hợp đồng</small></dt><dd>{quoteMoney(depositAmount)}</dd></div>
              {discountAmount > 0 && (
                <div className="quote-discount">
                  <dt>Khuyến mại{appliedPromoLabel ? ` (${appliedPromoLabel})` : ""}</dt>
                  <dd>−{quoteMoney(discountAmount)}</dd>
                </div>
              )}
            </dl>
            <div className="quote-total">
              <strong>Thanh toán lần đầu</strong>
              <strong>{quoteMoney(totalPayable)}</strong>
            </div>
          </Card>

          <Card title="Mã khuyến mại">
            <div className="quote-promo">
              <label>
                <span className="sr-only">Mã khuyến mại</span>
                <input
                  value={draft.promoCode || ""}
                  placeholder="Nhập mã khuyến mại"
                  maxLength={40}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      if (draft.promoCode?.trim()) applyPromo();
                    }
                  }}
                  onChange={(e) => {
                    patch({ promoCode: e.target.value });
                    onClearPromo?.();
                  }}
                />
              </label>
              <button type="button" disabled={!draft.promoCode?.trim() || liveQuoteState?.loading} onClick={applyPromo}>
                Áp dụng
              </button>
            </div>
            {promo && (
              <p role="status" className={promo.valid ? "quote-discount" : "quote-error"}>
                <Tag size={15} />
                {promo.message || (promo.valid ? `Đã áp dụng mã ${promo.code}.` : "Mã khuyến mại không hợp lệ hoặc đã hết hạn.")}
              </p>
            )}
          </Card>
        </div>

        <div>
          <Card title="Bạn muốn thanh toán như thế nào?">
            <div className="quote-payment-options">
              {[
                ["now", "Thanh toán ngay", "Chọn phương thức thanh toán"],
                ["cod", "Thanh toán sau (COD)", "Đội ngũ sẽ liên hệ với bạn"],
              ].map(([value, title, description]) => (
                <label
                  key={value}
                  className={draft.paymentTiming === value ? (value === "cod" ? "quote-cod-selected" : "is-selected") : ""}
                >
                  <span>
                    <input
                      type="radio"
                      name="paymentTiming"
                      checked={draft.paymentTiming === value}
                      onChange={() => patch({ paymentTiming: value })}
                    />
                    {title}
                  </span>
                  <small>{description}</small>
                </label>
              ))}
            </div>
            <label className="quote-sales">
              <input
                type="checkbox"
                checked={!!draft.salesContact}
                onChange={(e) => patch({ salesContact: e.target.checked })}
              />
              <span>Tôi muốn tìm hiểu giải pháp tùy chỉnh và liên hệ với bộ phận Kinh doanh</span>
            </label>
            {draft.paymentTiming === "cod" ? (
              <div className="quote-cod-notice" role="status">
                <strong>Đã chọn COD:</strong> Đội ngũ bán hàng sẽ liên hệ với bạn để sắp xếp thanh toán.
              </div>
            ) : (
              <fieldset className="quote-methods">
                <legend>Phương thức thanh toán</legend>
                {[
                  ["qr", QrCode, "Thanh toán QR Code (SePay / VietQR)", "SePay · VietQR · Quét mã ngân hàng"],
                  ["card", CreditCard, "Thẻ tín dụng / ghi nợ", "Visa, Mastercard, Amex, JCB"],
                ].map(([value, Icon, title, description]) => (
                  <label key={value} className={draft.paymentMethod === value ? "is-selected" : ""}>
                    <input
                      type="radio"
                      name="paymentMethod"
                      checked={draft.paymentMethod === value}
                      onChange={() => patch({ paymentMethod: value })}
                    />
                    <Icon size={28} />
                    <span>
                      <strong>{title}</strong>
                      <small>{description}</small>
                    </span>
                  </label>
                ))}
              </fieldset>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
