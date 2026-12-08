import { test, expect } from "../fixtures/index.js";
import { CUSTOMER } from "../fixtures/accounts.js";
import { API_URL } from "../fixtures/env.js";
import { FACILITIES } from "../fixtures/booking.js";

// Flow 1 at the Ha Noi facility (Cau Giay, HN-CG). The Thu Duc happy path lives in flow1-booking-payment.spec.js.
const CAU_GIAY = FACILITIES.cauGiay;

test.describe("Flow 1 ở cơ sở Cầu Giấy (HN-CG)", () => {
  test("thẻ cơ sở Cầu Giấy hiện địa chỉ, giờ mở cửa, mã cơ sở và số ô trống khớp API", async ({ bookingPage, request }) => {
    const res = await request.get(`${API_URL}/v1/facilities`);
    await expect(res).toBeOK();
    const facility = (await res.json()).data.items.find((f) => f.code === CAU_GIAY.code);
    expect(facility, `API không trả cơ sở ${CAU_GIAY.code}`).toBeTruthy();

    await bookingPage.open();
    await bookingPage.page.getByRole("button", { name: /Giao tại kho/ }).click();
    const card = bookingPage.facilityCard(CAU_GIAY);
    await expect(card).toContainText(CAU_GIAY.address);
    await expect(card).toContainText(CAU_GIAY.city);
    await expect(card).toContainText("07:00 – 21:00");
    await expect(card).toContainText(CAU_GIAY.code);
    await expect(card).toContainText(`Còn ${facility.availableUnitCount} ô trống`);
  });

  for (const mode of ["Kho thường", "Kho đông lạnh"]) {
    test(`${mode}: mỗi size Nhỏ/Vừa/Lớn có giá và số ô còn trống, không có sơ đồ chọn ô (D6)`, async ({ bookingPage }) => {
      await bookingPage.open();
      await bookingPage.chooseDropOff(CAU_GIAY);
      await bookingPage.chooseStorageMode(mode);
      for (const size of ["Kho Nhỏ", "Kho Vừa", "Kho Lớn"]) {
        const button = bookingPage.sizeButton(size);
        await expect(button).toBeEnabled();
        await expect(button).toContainText(/[\d.]+ đ\/tháng/);
        await expect(button).toContainText(/\d+ ô còn trống/);
      }
      await expect(bookingPage.page.getByText(/V2-HN-CG-/)).toHaveCount(0);
    });
  }

  test("đặt kho thường nhỏ, thanh toán qua giả lập SePay thì đơn confirmed và được gán ô ở Cầu Giấy (D7)", async ({ bookingPage, request, createdReservations }) => {
    const page = bookingPage.page;
    await bookingPage.goToDetails({ facility: CAU_GIAY, size: "Kho Nhỏ" });
    await bookingPage.chooseGoods("Đồ nội thất");
    await bookingPage.chooseMoveInToday();
    const amount = await bookingPage.openQuote();

    await expect(page.getByRole("heading", { name: CAU_GIAY.name })).toBeVisible();
    await expect(page.getByRole("main")).toContainText(CAU_GIAY.address);
    await expect(page.getByRole("region", { name: "Hàng dự kiến gửi" })).toContainText("Đồ nội thất");
    await expect(page.getByRole("radio", { name: /Thanh toán QR/ })).toBeChecked();

    const reservation = await bookingPage.payByQr(createdReservations, CUSTOMER.email);
    expect(reservation.facilityName).toBe(CAU_GIAY.name);
    expect(reservation.unitCode, "Hệ thống phải tự gán một ô của cơ sở Cầu Giấy").toMatch(/^V2-HN-CG-STD-S-/);
    expect(reservation.expiresInSeconds, "Giữ chỗ 15 phút").toBe(900);
    await expect(page.getByRole("main")).toContainText(amount);
    await expect(page.getByRole("main")).toContainText(CAU_GIAY.name);

    await bookingPage.simulatePaid();

    const detail = await bookingPage.fetchReservation(request, reservation.reservationId);
    expect(detail.status).toBe("confirmed");
    expect(detail.facilityId).toBe(CAU_GIAY.id);
    expect(detail.goodsCategories).toEqual(["furniture"]);
  });

  test("kho đông lạnh nhỏ: báo giá ghi đúng cơ sở và loại bảo quản, giá cao hơn kho thường", async ({ bookingPage }) => {
    const page = bookingPage.page;
    await bookingPage.goToDetails({ facility: CAU_GIAY, size: "Kho Nhỏ" });
    await bookingPage.chooseGoods("Đồ nội thất");
    await bookingPage.chooseMoveInToday();
    const standardAmount = await bookingPage.openQuote();

    await bookingPage.goToDetails({ facility: CAU_GIAY, size: "Kho Nhỏ", mode: "Kho đông lạnh" });
    await bookingPage.chooseGoods("Đồ nội thất");
    await bookingPage.chooseMoveInToday();
    const frozenAmount = await bookingPage.openQuote();

    await expect(page.getByRole("heading", { name: CAU_GIAY.name })).toBeVisible();
    await expect(page.getByRole("main")).toContainText("Kho đông lạnh");
    const toNumber = (text) => Number(text.replace(/\D/g, ""));
    expect(toNumber(frozenAmount)).toBeGreaterThan(toNumber(standardAmount));
  });

  test("mô tả có từ khóa hàng cấm thì bị chặn ở bước khai hàng (D8)", async ({ bookingPage }) => {
    await bookingPage.goToDetails({ facility: CAU_GIAY, size: "Kho Nhỏ" });
    await bookingPage.chooseMoveInToday();
    await bookingPage.chooseGoods("Khác");
    await bookingPage.page.getByRole("textbox", { name: /Mô tả hàng khác/ }).fill("Một thùng chất nổ");

    await expect(bookingPage.page.getByText("Mô tả có từ khóa hàng cấm. Vui lòng kiểm tra lại khai báo trước khi tiếp tục.")).toBeVisible();
    await expect(bookingPage.toQuote).toBeDisabled();
  });

  test("chọn 'Lấy hàng tận nhà' thì khách không bị kẹt ở bước chọn kích thước mà không có thông báo", async ({ bookingPage }) => {
    test.fail(true, "Lỗi đã biết #91: mọi size bị khóa, không có thông báo. Bỏ dòng này khi #91 được sửa.");
    const page = bookingPage.page;
    await bookingPage.open();
    await page.getByRole("button", { name: /Lấy hàng tận nhà/ }).click();
    // Either the pickup card is blocked with an explanation, or the customer can carry on.
    const explained = page.getByText(/chưa (được )?hỗ trợ|sắp có/i);
    if (await bookingPage.next.isEnabled()) await bookingPage.next.click();
    const anySizeEnabled = page.getByRole("button", { name: /ô còn trống/ });
    await expect(explained.or(anySizeEnabled).first()).toBeVisible({ timeout: 5_000 });
  });
});
