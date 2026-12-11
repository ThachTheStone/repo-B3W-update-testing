import { test, expect, loginViaUi } from "../fixtures/index.js";
import { ROLE_ACCOUNTS, CUSTOMER } from "../fixtures/accounts.js";
import { appUrl } from "../fixtures/env.js";

test.describe("Đăng nhập theo vai trò", () => {
  for (const account of ROLE_ACCOUNTS) {
    test(`${account.role} đăng nhập và vào đúng dashboard ${account.dashboard}`, async ({ page }) => {
      await loginViaUi(page, account.email);

      await expect(page).toHaveURL(appUrl(account.dashboard));
      await expect(page.getByRole("heading", { name: account.heading, exact: typeof account.heading === "string" }).first()).toBeVisible();
    });
  }

  test("sai mật khẩu thì báo lỗi và vẫn ở site công khai", async ({ page }) => {
    await loginViaUi(page, CUSTOMER.email, "wrong-password");

    const dialog = page.getByRole("dialog");
    // BE currently returns an English message in the Vietnamese UI, so accept either language.
    await expect(dialog.getByRole("alert")).toContainText(/mật khẩu|password/i);
    await expect(page).toHaveURL(/\/home\?auth=login/);
  });

  test("chưa đăng nhập mà mở trang của app thì bị chuyển sang đăng nhập", async ({ page }) => {
    await page.goto(appUrl("/customer/dashboard"));

    await expect(page).toHaveURL(/\/login(\?|$)/);
    await expect(page.getByRole("textbox", { name: "Email" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Đăng nhập", exact: true })).toBeVisible();
  });

  test("khách hàng không vào được dashboard của quản trị viên", async ({ page }) => {
    await loginViaUi(page, CUSTOMER.email);
    await expect(page).toHaveURL(appUrl(CUSTOMER.dashboard));

    await page.goto(appUrl("/admin/dashboard"));

    await expect(page).toHaveURL(appUrl(CUSTOMER.dashboard));
    await expect(page.getByRole("heading", { name: CUSTOMER.heading })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Tổng quan hệ thống" })).toHaveCount(0);
  });
});
