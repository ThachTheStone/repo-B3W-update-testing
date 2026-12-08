import { expect } from "@playwright/test";
import { API_URL, appUrl } from "./env.js";

// Seeded facilities (Local_Storage_Model_V2_Seed.sql): 2 units per storage type per facility.
export const FACILITIES = {
  thuDuc: { id: 1, code: "HCM-TD", name: "Thu Duc Self Storage", city: "Ho Chi Minh" },
  cauGiay: { id: 2, code: "HN-CG", name: "Cau Giay Self Storage", city: "Ha Noi", address: "10 Tran Thai Tong" },
};

// Page object for /customer/booking (Flow 1, design doc 06/12: D6 facility + type only, D8 goods, D9 date only).
export class BookingPage {
  constructor(page) {
    this.page = page;
    this.next = page.getByRole("button", { name: "Tiếp tục →" });
    this.toQuote = page.getByRole("button", { name: "Xem báo giá →" });
    this.payButton = page.getByRole("button", { name: /^Thanh toán [\d.]+ đ →$/ });
  }

  async open() {
    await this.page.goto(appUrl("/customer/booking"));
  }

  facilityCard(facility) {
    return this.page.getByRole("button", { name: new RegExp(facility.name) });
  }

  sizeButton(size) {
    return this.page.getByRole("button", { name: new RegExp(size) });
  }

  // Step 1 -> step 2 for "Giao tại kho" at the given facility.
  async chooseDropOff(facility) {
    await this.page.getByRole("button", { name: /Giao tại kho/ }).click();
    await this.facilityCard(facility).click();
    await this.next.click();
    await expect(this.page.getByRole("heading", { name: "Đồ của bạn cần bao nhiêu không gian?" })).toBeVisible();
  }

  async chooseStorageMode(mode) {
    await this.page.getByRole("button", { name: mode, exact: true }).click();
  }

  // Step 2 -> step 3.
  async chooseSize(size, facility) {
    const button = this.sizeButton(size);
    await expect(button, `Còn ô trống loại ${size} tại ${facility.name}? Nếu không, chạy lại seed DB.`).toBeEnabled();
    await button.click();
    await this.next.click();
    await expect(this.page).toHaveURL(/step=details/);
  }

  async goToDetails({ facility, size, mode = "Kho thường" }) {
    await this.open();
    await this.chooseDropOff(facility);
    await this.chooseStorageMode(mode);
    await this.chooseSize(size, facility);
  }

  async chooseGoods(...categories) {
    await this.page.getByRole("button", { name: /Chọn loại hàng muốn gửi|Đã chọn \d+ loại hàng/ }).click();
    for (const name of categories) await this.page.getByRole("checkbox", { name, exact: true }).check();
    await this.page.getByRole("button", { name: "Xong" }).click();
  }

  // Start date = check-in date (D9). Today is always selectable and always in the visible month.
  async chooseMoveInToday() {
    await this.page.getByRole("button", { name: /^Hôm nay/ }).click();
    // D9 removed appointment slots (#51, PR #67). Older builds still require one, so pick it only if shown.
    const slot = this.page.getByLabel(/^Ca 1:/);
    if (await slot.count()) await slot.check();
  }

  // Step 3 -> step 4 (quote). Returns the first-payment amount shown on the pay button, e.g. "250.000 đ".
  async openQuote() {
    await this.toQuote.click();
    await expect(this.page.getByRole("heading", { name: "Xem báo giá của bạn" })).toBeVisible();
    await expect(this.payButton).toBeEnabled();
    return (await this.payButton.innerText()).match(/[\d.]+ đ/)[0];
  }

  // Step 4 -> QR page. Registers the reservation for cleanup and returns the API payload.
  async payByQr(createdReservations, email) {
    const response = this.page.waitForResponse((r) => r.request().method() === "POST" && r.url().endsWith("/v1/reservations"));
    await this.payButton.click();
    const reservation = (await (await response).json()).data;
    createdReservations.push({ id: reservation.reservationId, email });
    await expect(this.page).toHaveURL(appUrl("/customer/qr-payment"));
    await expect(this.page.getByRole("heading", { name: "Thanh toán QR SePay" })).toBeVisible();
    return reservation;
  }

  // Development-only SePay webhook simulation (#66: its own button, visible under `npm run dev`).
  // "Tôi đã chuyển khoản" only re-checks the payment status and never simulates.
  async simulatePaid() {
    await this.page.getByRole("button", { name: "Giả lập SePay (Dev)" }).click();
    await expect(this.page.getByRole("heading", { name: "Đã ghi nhận thanh toán" })).toBeVisible();
  }

  // Backend is the source of truth for reservation state.
  async fetchReservation(request, reservationId) {
    const token = await this.page.evaluate(() => localStorage.getItem("accessToken"));
    const res = await request.get(`${API_URL}/v1/reservations/${reservationId}`, { headers: { Authorization: `Bearer ${token}` } });
    await expect(res).toBeOK();
    return (await res.json()).data;
  }
}
