import { test, expect, loginViaUi } from "../fixtures/index.js";
import { CUSTOMER } from "../fixtures/accounts.js";
import { API_URL, appUrl } from "../fixtures/env.js";

// Flow 1 (design doc 06/12): customer picks facility + storage type (not a unit), declares goods,
// gets a quote, pays by SePay QR. Payment is confirmed with the Development-only
// simulate endpoint behind the "Tôi đã chuyển khoản" button (visible only under `npm run dev`).
const BOOKING = {
  facility: "Thu Duc Self Storage",
  size: "Kho Nhỏ",
  goods: "Đồ nội thất",
};

async function goToDetailsStep(page) {
  await loginViaUi(page, CUSTOMER.email);
  await expect(page).toHaveURL(appUrl(CUSTOMER.dashboard));
  await page.goto(appUrl("/customer/booking"));

  await page.getByRole("button", { name: /Giao tại kho/ }).click();
  await page.getByRole("button", { name: new RegExp(BOOKING.facility) }).click();
  await page.getByRole("button", { name: "Tiếp tục →" }).click();

  await expect(page.getByRole("heading", { name: "Đồ của bạn cần bao nhiêu không gian?" })).toBeVisible();
  const size = page.getByRole("button", { name: new RegExp(BOOKING.size) });
  await expect(size, `Còn ô trống loại ${BOOKING.size} tại ${BOOKING.facility}? Nếu không, chạy lại seed DB.`).toBeEnabled();
  await size.click();
  await page.getByRole("button", { name: "Tiếp tục →" }).click();
  await expect(page).toHaveURL(/step=details/);
}

async function chooseGoods(page, ...categories) {
  await page.getByRole("button", { name: /Chọn loại hàng muốn gửi|Đã chọn \d+ loại hàng/ }).click();
  for (const name of categories) await page.getByRole("checkbox", { name, exact: true }).check();
  await page.getByRole("button", { name: "Xong" }).click();
}

async function chooseMoveInToday(page) {
  // Start date = check-in date (D9). Today is always selectable and always in the visible month.
  await page.getByRole("button", { name: /^Hôm nay/ }).click();
  // D9 removed appointment slots (#51, PR #67). Older builds still require one, so pick it only if shown.
  // The details step is already rendered here, so count() does not race the page.
  const slot = page.getByLabel(/^Ca 1:/);
  if (await slot.count()) await slot.check();
}

test.describe("Flow 1: khách đặt kho và thanh toán SePay", () => {
  test("đặt kho thường nhỏ, thanh toán qua giả lập SePay thì đơn được xác nhận", async ({ page, request, createdReservations }) => {
    await goToDetailsStep(page);
    await chooseGoods(page, BOOKING.goods);
    await chooseMoveInToday(page);
    await page.getByRole("button", { name: "Xem báo giá →" }).click();

    await expect(page.getByRole("heading", { name: "Xem báo giá của bạn" })).toBeVisible();
    await expect(page.getByRole("heading", { name: BOOKING.facility })).toBeVisible();
    await expect(page.getByRole("region", { name: "Hàng dự kiến gửi" })).toContainText(BOOKING.goods);
    await expect(page.getByRole("radio", { name: /Thanh toán QR/ })).toBeChecked();

    const payButton = page.getByRole("button", { name: /^Thanh toán [\d.]+ đ →$/ });
    await expect(payButton).toBeEnabled();
    const amount = (await payButton.innerText()).match(/[\d.]+ đ/)[0];

    const reservationResponse = page.waitForResponse((r) => r.request().method() === "POST" && r.url().endsWith("/v1/reservations"));
    await payButton.click();
    const reservation = (await (await reservationResponse).json()).data;
    createdReservations.push({ id: reservation.reservationId, email: CUSTOMER.email });

    await expect(page).toHaveURL(appUrl("/customer/qr-payment"));
    await expect(page.getByRole("heading", { name: "Thanh toán QR SePay" })).toBeVisible();
    await expect(page.getByRole("img", { name: /Mã QR thanh toán đơn RSV-/ })).toBeVisible();
    await expect(page.getByRole("main")).toContainText(amount);

    await page.getByRole("button", { name: "Tôi đã chuyển khoản" }).click();

    await expect(page.getByRole("heading", { name: "Đã ghi nhận thanh toán" })).toBeVisible();
    await expect(page.getByText("chờ nhân viên làm thủ tục nhận kho", { exact: false })).toBeVisible();

    // Backend is the source of truth: the reservation must now be confirmed.
    const token = await page.evaluate(() => localStorage.getItem("accessToken"));
    const detail = await request.get(`${API_URL}/v1/reservations/${reservation.reservationId}`, { headers: { Authorization: `Bearer ${token}` } });
    await expect(detail).toBeOK();
    expect((await detail.json()).data.status).toBe("confirmed");
  });

  test("chọn loại hàng 'Khác' mà chưa mô tả thì không sang được bước báo giá", async ({ page }) => {
    await goToDetailsStep(page);
    await chooseMoveInToday(page);
    await chooseGoods(page, "Khác");

    const next = page.getByRole("button", { name: "Xem báo giá →" });
    await expect(page.getByText("Vui lòng mô tả hàng bạn muốn gửi ở mục Khác.")).toBeVisible();
    await expect(next).toBeDisabled();

    await page.getByRole("textbox", { name: /Mô tả hàng khác/ }).fill("Dụng cụ thể thao");
    await expect(next).toBeEnabled();
  });

  test("mô tả có từ khóa hàng cấm thì bị chặn ở bước khai hàng", async ({ page }) => {
    await goToDetailsStep(page);
    await chooseMoveInToday(page);
    await chooseGoods(page, "Khác");

    await page.getByRole("textbox", { name: /Mô tả hàng khác/ }).fill("Một thùng chất nổ");

    await expect(page.getByText("Mô tả có từ khóa hàng cấm. Vui lòng kiểm tra lại khai báo trước khi tiếp tục.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Xem báo giá →" })).toBeDisabled();
  });

  test("chưa chọn loại hàng thì không sang được bước báo giá", async ({ page }) => {
    await goToDetailsStep(page);
    await chooseMoveInToday(page);

    await expect(page.getByText("Vui lòng chọn ít nhất một loại hàng.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Xem báo giá →" })).toBeDisabled();
  });
});
