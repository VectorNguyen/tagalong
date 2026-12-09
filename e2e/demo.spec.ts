import { test, expect, type Page, type Locator } from "@playwright/test";

/** The live screen renders a phone sheet and a desktop sidebar; only one is visible. */
const shown = (l: Locator) => l.filter({ visible: true }).first();

const DEMO = "/s/482915";

/** Start the demo clock so that "Lan" is already drifting away from the group. */
async function startClockWithLanDrifting(page: Page) {
  await page.addInitScript(() => {
    if (sessionStorage.getItem("e2e-epoch")) return;
    sessionStorage.setItem("e2e-epoch", "1");
    // Lan walks away from second 40 to 160 of every 4-minute cycle.
    localStorage.setItem("tagalong:demo-epoch", String(Date.now() - 95_000));
  });
}

/** Sign in with a display name (demo mode) and join the demo group. */
async function joinDemo(page: Page, name = "Tester") {
  await page.goto(DEMO);
  await shown(page.getByRole("link", { name: "Tham gia nhóm" })).click();
  await expect(page).toHaveURL(/\/login/);
  await page.getByText("Vào thử").click();
  await page.getByPlaceholder(/Tên hiển thị/).fill(name);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(new RegExp(`${DEMO}$`));
  await expect(shown(page.getByText("Thành viên · 10"))).toBeVisible();
}

test("landing opens the demo group with everyone on it", async ({ page }) => {
  await page.goto("/");
  await expect(shown(page.getByRole("heading", { level: 1 }))).toContainText("không ai bị lạc");
  await shown(page.getByText("Xem demo")).click();
  await expect(page).toHaveURL(new RegExp(`${DEMO}$`));
  await expect(shown(page.getByText("Thành viên · 9"))).toBeVisible();
  // Members who are not live are shown honestly, not as frozen pins.
  await expect(shown(page.getByText(/Mất sóng/))).toBeVisible();
  await expect(shown(page.getByText(/Đã thoát app/))).toBeVisible();
});

test("the group is alerted when a friend drifts away, with ways to reach them", async ({ page }) => {
  await startClockWithLanDrifting(page);
  await joinDemo(page);
  // Alert fires after Lan has been beyond 100 m for 30 seconds.
  const banner = page.getByText(/Lan đang cách nhóm/);
  await expect(banner).toBeVisible({ timeout: 60_000 });
  await expect(shown(page.getByText("Vượt ngưỡng 100 m"))).toBeVisible();
  await expect(shown(page.getByRole("button", { name: "Xem vị trí" }))).toBeVisible();
  await expect(shown(page.getByRole("button", { name: "Gọi về (rung máy)" }))).toBeVisible();
  await expect(shown(page.getByRole("link", { name: "Chỉ đường" }))).toHaveAttribute("href", /google\.com\/maps\/dir/);
});

test("a quick reply reaches the group chat", async ({ page }) => {
  await joinDemo(page);
  await shown(page.getByText(/^Chat/)).click();
  await shown(page.getByRole("button", { name: "Tui ổn" })).click();
  await expect(shown(page.getByText("Tui ổn"))).toBeVisible();
});

test("roll call collects 'có mặt' answers from live members", async ({ page }) => {
  await joinDemo(page);
  await shown(page.getByRole("button", { name: "Điểm danh" })).click();
  // Live simulated members answer; members without signal or who left do not.
  await expect(shown(page.getByText(/Điểm danh \d+\/10/))).toBeVisible();
  await expect(shown(page.getByText(/Điểm danh (?:[2-9]|10)\/10/))).toBeVisible({ timeout: 15_000 });
});

test("the app switches to English and remembers it", async ({ page }) => {
  await page.goto("/");
  await shown(page.getByRole("button", { name: "Chuyển sang tiếng Anh" })).click();
  await expect(shown(page.getByRole("heading", { level: 1 }))).toContainText("nobody gets lost");
  await shown(page.getByText("Try the demo")).click();
  await expect(shown(page.getByText("Members · 9"))).toBeVisible();
  await expect(shown(page.getByText(/Lost signal/))).toBeVisible();
  await page.reload();
  await expect(shown(page.getByText("Members · 9"))).toBeVisible();
});

// 8×8 red PNG
const PHOTO = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEUlEQVR4nGP47+CAFTEMLQkAmbNfwaFk8aAAAAAASUVORK5CYII=",
  "base64",
);

test("people can change their name and photo any time", async ({ page }) => {
  await page.goto("/login?next=/home");
  await page.getByText("Vào thử").click();
  await page.getByPlaceholder(/Tên hiển thị/).fill("Tester");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Chào Tester");

  await page.getByRole("button", { name: "Hồ sơ của bạn" }).click();
  await page.locator('input[type="file"]').setInputFiles({ name: "me.png", mimeType: "image/png", buffer: PHOTO });
  await page.getByLabel("Tên hiển thị").fill("Vector Nguyễn");
  await page.getByRole("button", { name: "Lưu" }).click();

  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Chào Nguyễn");
  const avatar = page.getByRole("button", { name: "Hồ sơ của bạn" }).locator("img");
  await expect(avatar).toHaveAttribute("src", /^data:image\//);

  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Chào Nguyễn");
  await expect(page.getByRole("button", { name: "Hồ sơ của bạn" }).locator("img")).toBeVisible();
});

test("AI route options are sent with the description, and changing them offers a new suggestion", async ({ page }) => {
  const bodies: Record<string, unknown>[] = [];
  await page.route("**/api/suggest-route", async (route) => {
    bodies.push(route.request().postDataJSON());
    await route.fulfill({
      json: {
        source: "ai",
        summary: "",
        stops: [
          { id: "a", name: "Chợ Tân Mỹ", lat: 10.74, lng: 106.71, plannedAt: "18:00", note: null },
          { id: "b", name: "Phố ẩm thực Sky Garden", lat: 10.73, lng: 106.7, plannedAt: "19:00", note: null },
        ],
      },
    });
  });
  await page.goto("/login?next=/create");
  await page.getByText("Vào thử").click();
  await page.getByPlaceholder(/Tên hiển thị/).fill("Tester");
  await page.keyboard.press("Enter");
  await shown(page.getByText("Gợi ý bằng AI")).click();

  await page.locator("textarea").fill("ăn uống quận 7 tối nay");
  await page.getByRole("button", { name: "Rẻ" }).click();
  await page.getByRole("button", { name: "4", exact: true }).click();
  await page.getByRole("button", { name: "Gợi ý lộ trình" }).click();
  await expect(page.getByText("Chợ Tân Mỹ")).toBeVisible();
  expect(bodies[0]).toMatchObject({ prompt: "ăn uống quận 7 tối nay", budget: "cheap", stops: 4 });

  // Same request: only "suggest again"; a different option brings the main button back.
  await expect(page.getByRole("button", { name: "Gợi ý lại" })).toBeVisible();
  await page.getByRole("button", { name: "Thoải mái" }).click();
  await page.getByRole("button", { name: "Gợi ý lộ trình" }).click();
  await expect.poll(() => bodies.length).toBe(2);
  expect(bodies[1]).toMatchObject({ budget: "splurge", stops: 4 });
});
