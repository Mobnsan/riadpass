import { createRequire } from "node:module";

const { chromium, devices } = createRequire(import.meta.url)("playwright");

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const SHOTS = process.env.SHOTS_DIR ?? "";
const failures = [];
let checks = 0;

function check(name, condition, detail = "") {
  checks++;
  if (condition) console.log(`  ok  ${name}`);
  else {
    failures.push(`${name} ${detail}`);
    console.log(`  FAIL ${name} ${detail}`);
  }
}

async function shot(page, name) {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
}

async function noHorizontalScroll(page, name) {
  const { scroll, width } = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, width: window.innerWidth }));
  check(`${name}: no horizontal scroll`, scroll <= width + 1, `(${scroll} > ${width})`);
}

async function sign(page) {
  const box = await page.locator(".sigpad canvas").boundingBox();
  await page.mouse.move(box.x + 30, box.y + 120);
  await page.mouse.down();
  for (let i = 0; i <= 20; i++) await page.mouse.move(box.x + 30 + i * 12, box.y + 120 - Math.sin(i / 2) * 40, { steps: 2 });
  await page.mouse.up();
}

async function guestFlow(browser) {
  console.log("Guest check-in on a phone");
  const context = await browser.newContext({ ...devices["iPhone 13"], locale: "en-GB" });
  const page = await context.newPage();
  await page.goto(`${BASE}/c/demo-reception-qr-zitoun?lang=en`);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.getByText("Riad Dar Zitoun").first().waitFor();
  check("language screen shows property", true);
  await noHorizontalScroll(page, "language");
  await shot(page, "g1-language");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("button", { name: "Start check-in" }).click();
  await shot(page, "g3-stay");
  await page.getByRole("button", { name: "+", exact: true }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  check("scan screen", await page.getByRole("heading", { name: "Scan your ID" }).isVisible());
  await shot(page, "g4-scan");
  await page.getByRole("button", { name: "Type the details instead" }).click();

  await page.getByRole("button", { name: "Continue", exact: true }).click();
  check("review shows required errors", (await page.getByText("Required").count()) >= 5);
  const requiredBefore = await page.getByText("Required").count();
  await page.getByLabel("Last name").fill("Testeur");
  check("error clears once a field is filled", (await page.getByText("Required").count()) === requiredBefore - 1);
  await page.getByLabel("First names").fill("Anne");
  await page.getByLabel("Date of birth").fill("1990-04-12");
  await page.getByRole("button", { name: "Female" }).click();
  await page.getByLabel("Place of birth").fill("Nantes, France");
  await page.getByLabel("Nationality").selectOption("FRA");
  await page.getByRole("combobox", { name: /^Document/ }).selectOption("passport");
  await page.getByLabel("Document number").fill("19ab12345");
  await noHorizontalScroll(page, "review");
  await shot(page, "g6-review");
  await page.getByRole("button", { name: "Continue", exact: true }).click();

  await page.getByLabel("Country of residence").selectOption("FRA");
  await page.getByLabel("Home address").fill("3 quai de la Fosse");
  await page.getByLabel("City", { exact: true }).fill("Nantes");
  await page.getByLabel("Occupation").selectOption("employee");
  await page.getByRole("button", { name: "Holiday" }).click();
  await page.getByRole("radio", { name: "Directly with the riad" }).click();
  await shot(page, "g7-questions");
  await page.getByRole("button", { name: "Continue", exact: true }).click();

  check("companions lists adult 2 missing", await page.getByText("Adult 2").isVisible());
  check("continue disabled until all adults filled", await page.getByRole("button", { name: "Continue", exact: true }).isDisabled());
  await page.getByRole("button", { name: "Scan ID" }).click();
  await page.getByRole("button", { name: "Type the details instead" }).click();
  check("adult 2 title", await page.getByRole("heading", { name: "Details of adult 2" }).isVisible());
  await page.getByLabel("Last name").fill("Testeur");
  await page.getByLabel("First names").fill("Paul");
  await page.getByLabel("Date of birth").fill("1988-09-30");
  await page.getByRole("button", { name: "Male", exact: true }).click();
  await page.getByLabel("Place of birth").fill("Rennes, France");
  await page.getByLabel("Nationality").selectOption("FRA");
  await page.getByRole("combobox", { name: /^Document/ }).selectOption("passport");
  await page.getByLabel("Document number").fill("18CD67890");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  check("adult 2 address prefilled", (await page.getByLabel("Home address").inputValue()) === "3 quai de la Fosse");
  await page.getByLabel("Occupation").selectOption("executive");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("button", { name: "+", exact: true }).click();
  await shot(page, "g8-companions");
  await page.getByRole("button", { name: "Continue", exact: true }).click();

  await page.getByRole("button", { name: "Next signature" }).click();
  check("signature required", await page.getByText("Please sign in the box").isVisible());
  await sign(page);
  await page.getByRole("button", { name: /I declare on my honour/ }).click();
  await shot(page, "g9-sign");
  await page.getByRole("button", { name: "Next signature" }).click();
  check("second signer prompt", await page.getByText("Hand the phone to Paul Testeur").isVisible());
  await sign(page);
  await page.getByRole("button", { name: /I declare on my honour/ }).click();
  await context.setOffline(true);
  await page.getByRole("button", { name: "Sign and send" }).click();
  await page.getByText("You're offline").waitFor();
  check("offline: answers kept and waiting", await page.getByRole("button", { name: "Waiting for connection…" }).isDisabled());
  await context.setOffline(false);
  await page.getByTestId("reference").waitFor({ timeout: 30000 });
  check("offline: form sent automatically when back online", true);
  const reference = await page.getByTestId("reference").innerText();
  check("confirmation shows reference", /^DZ-\d{4}$/.test(reference), reference);
  await noHorizontalScroll(page, "confirmation");
  await shot(page, "g10-confirmation");
  await page.reload();
  check("confirmation survives reload", (await page.getByTestId("reference").innerText()) === reference);
  await context.close();
  return reference;
}

async function arabic(browser) {
  console.log("Arabic, right to left");
  const context = await browser.newContext({ ...devices["Pixel 7"] });
  const page = await context.newPage();
  await page.goto(`${BASE}/c/demo-reception-qr-zitoun?lang=ar`);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.getByRole("button", { name: "متابعة" }).click();
  await page.getByRole("button", { name: "ابدأ التسجيل" }).click();
  const dir = await page.locator("main").getAttribute("dir");
  check("Arabic layout is right to left", dir === "rtl");
  check("Arabic stay title", await page.getByRole("heading", { name: "متى ستقيم عندنا؟" }).isVisible());
  await noHorizontalScroll(page, "arabic stay");
  await shot(page, "g3-arabic");
  await context.close();
}

async function linkStates(browser) {
  console.log("Expired and unknown links");
  const page = await browser.newPage({ locale: "en-GB" });
  await page.goto(`${BASE}/c/demo-expired-link-88213?lang=en`);
  check("expired link message", await page.getByRole("heading", { name: "This check-in link has expired" }).isVisible());
  await page.goto(`${BASE}/c/does-not-exist-123456?lang=en`);
  check("unknown link message", await page.getByRole("heading", { name: "Link not found" }).isVisible());
  await page.close();
}

async function reception(browser, reference, viewport, label) {
  console.log(`Reception on ${label}`);
  const context = await browser.newContext({ viewport, locale: "en-GB" });
  const page = await context.newPage();
  await page.goto(`${BASE}/app`);
  check("staff area requires login", page.url().includes("/login"));
  await page.getByLabel("Email").fill("salma@dar-zitoun.test");
  await page.getByLabel("Password").fill("wrong-password");
  await page.getByRole("button", { name: "Log in" }).click();
  await page.getByText("Wrong email or password.").waitFor();
  check("wrong password refused", true);
  await page.getByLabel("Password").fill("riadpass-demo");
  await page.getByRole("button", { name: "Log in" }).click();
  await page.waitForURL(`${BASE}/app`, { waitUntil: "commit" });
  await page.getByRole("heading", { name: /Salma/ }).waitFor();
  check("today page", true);
  await noHorizontalScroll(page, `${label} today`);
  await shot(page, `${label}-r1-today`);

  await page.goto(`${BASE}/app/forms?q=${encodeURIComponent(reference)}`);
  await noHorizontalScroll(page, `${label} forms`);
  await shot(page, `${label}-r2-forms`);
  await page.getByRole("link", { name: /Anne Testeur/i }).first().click();
  await page.waitForURL(/\/app\/forms\/[0-9a-f-]{36}/, { waitUntil: "commit" });
  await page.getByText(/Paul Testeur/i).first().waitFor();
  check("detail shows group member", true);
  await noHorizontalScroll(page, `${label} detail`);
  await shot(page, `${label}-r3-detail`);

  await page.getByRole("button", { name: "Confirm form" }).click();
  await page.getByText(/Tick the three checks/).waitFor();
  check("confirm needs the three checks", true);
  await page.getByText("The guest is here with the document").click();
  await page.getByText("The photo and name match the person").click();
  await page.getByText(/The number matches/).click();
  await page.getByLabel("Room").fill("5");
  await page.getByRole("button", { name: "Confirm form" }).click();
  await page.getByText("This form will go into the next STDN file.").waitFor();
  check("form confirmed", await page.locator(".pill.s-confirmed").first().isVisible());

  await page.getByRole("button", { name: "Undo confirmation" }).click();
  await page.getByRole("button", { name: "Confirm form" }).waitFor();
  check("undo returns to review", await page.locator(".pill.s-to_review").first().isVisible());

  await page.getByRole("link", { name: "Edit" }).click();
  await page.getByLabel("Place of birth").fill("Nantes (44), France");
  await page.getByRole("button", { name: "Save changes" }).click();
  await page.getByText("Changes saved.").waitFor();
  check("edit saved", await page.getByText("Nantes (44), France").first().isVisible());

  await page.getByRole("button", { name: "Reject this form" }).click();
  await page.getByRole("button", { name: "Duplicate form" }).click();
  await page.getByRole("button", { name: "Reject", exact: true }).click();
  await page.getByText("Rejected: Duplicate form").waitFor();
  check("form rejected with reason", true);
  await page.getByRole("button", { name: "Move back to review" }).click();
  await page.getByRole("button", { name: "Confirm form" }).waitFor();

  await page.goto(`${BASE}/app/share`);
  await page.getByLabel(/Guest or booking name/).fill(`E2E ${label}`);
  await page.getByRole("button", { name: "Create link" }).click();
  const link = await page.getByTestId("new-link").innerText();
  check("personal link created", link.includes("/c/"), link);
  check("QR code rendered", (await page.locator('[aria-label="Reception QR code"] svg').count()) === 1);
  await noHorizontalScroll(page, `${label} share`);
  await shot(page, `${label}-r5-share`);

  const guest = await browser.newPage({ locale: "en-GB" });
  await guest.goto(link);
  check("new link opens the guest flow", await guest.getByRole("button", { name: "Continue", exact: true }).isVisible());
  await guest.close();
  await page.reload();
  check("link now shows as opened", await page.locator(".pill.s-opened").first().isVisible());

  await page.goto(`${BASE}/app/share/poster`);
  check("poster page", await page.getByRole("heading", { name: "Check in from your phone" }).isVisible());

  await page.getByRole("button", { name: "Log out" }).first().click().catch(async () => {
    await page.goto(`${BASE}/app`);
    await page.locator('button[aria-label="Log out"]').last().click();
  });
  await page.waitForURL(/\/login/, { waitUntil: "commit" });
  check("logged out", page.url().includes("/login"));
  await context.close();
}

async function isolation(browser) {
  console.log("Another riad cannot see these guests");
  const context = await browser.newContext({ locale: "en-GB" });
  const page = await context.newPage();
  await page.goto(`${BASE}/login`);
  await page.getByLabel("Email").fill("nadia@dar-lalla-fes.test");
  await page.getByLabel("Password").fill("riadpass-demo");
  await page.getByRole("button", { name: "Log in" }).click();
  await page.waitForURL(`${BASE}/app`, { waitUntil: "commit" });
  await page.goto(`${BASE}/app/forms?q=Testeur`);
  check("Fès manager sees no Zitoun guests", await page.getByText("No guest matches your search").isVisible());
  await context.close();
}

async function staffLogin(page, email) {
  await page.goto(`${BASE}/login`);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("riadpass-demo");
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await page.waitForURL(`${BASE}/app`, { waitUntil: "commit" });
}

async function googleSignIn(browser) {
  console.log("Google sign-in for managers");
  const context = await browser.newContext({ ...devices["iPhone 13"], locale: "en-GB" });
  const page = await context.newPage();
  await page.goto(`${BASE}/login`);
  const button = page.getByTestId("google-login");
  if (!(await button.count())) {
    check("login works without Google set up", await page.getByLabel("Email").isVisible());
    await context.close();
    return;
  }
  check("login page offers Google", await button.isVisible());
  let seen = null;
  let reply = () => ({});
  await context.route(/\/auth\/google(\?.*)?$/, async (route) => {
    const response = await route.fetch({ maxRedirects: 0 });
    seen = new URL(response.headers().location);
    const back = new URL(`${BASE}/auth/google/callback`);
    for (const [key, value] of Object.entries(reply(seen))) back.searchParams.set(key, value);
    await route.fulfill({ status: 302, headers: { ...response.headers(), location: back.toString() } });
  });

  reply = (u) => ({ state: u.searchParams.get("state"), error: "access_denied" });
  await button.click();
  await page.waitForURL(/google=cancelled/);
  const params = seen.searchParams;
  check("Google request uses PKCE, state and nonce", params.get("code_challenge_method") === "S256" && !!params.get("code_challenge") && !!params.get("state") && !!params.get("nonce"));
  check("Google sends people back to the callback", params.get("redirect_uri") === `${BASE}/auth/google/callback`);
  check("cancelled Google sign-in is explained", await page.getByTestId("google-error").getByText("cancelled").isVisible());
  await shot(page, "login-google");

  reply = () => ({ state: "forged-state", code: "x" });
  await page.getByTestId("google-login").click();
  await page.waitForURL(/google=expired/);
  check("forged Google state is rejected", page.url().includes("google=expired"));

  reply = (u) => ({ state: u.searchParams.get("state"), code: "made-up-code" });
  await page.getByTestId("google-login").click();
  await page.waitForURL(/google=failed/, { timeout: 30000 });
  check("a code Google never issued does not log in", (await context.cookies()).every((c) => c.name !== "rp_session"));

  await staffLogin(page, "karim@dar-zitoun.test");
  await page.goto(`${BASE}/app/account`);
  check("manager sees the Google card", await page.getByTestId("google-card").getByText("Not connected yet").isVisible());
  await noHorizontalScroll(page, "phone account");
  await shot(page, "account-manager");
  reply = (u) => ({ state: u.searchParams.get("state"), error: "access_denied" });
  await page.getByRole("link", { name: "Connect Google" }).click();
  await page.waitForURL(/\/app\/account\?google=cancelled/);
  check("cancelled connection returns to the account page", await page.getByText("Nothing was changed").isVisible());
  await context.close();

  const staff = await browser.newContext({ locale: "en-GB" });
  const desk = await staff.newPage();
  await staffLogin(desk, "salma@dar-zitoun.test");
  await desk.getByRole("link", { name: "Your account" }).first().click();
  await desk.waitForURL(/\/app\/account/);
  check("receptionist is told Google is for managers", await desk.getByText("Available to managers").isVisible());
  await desk.goto(`${BASE}/auth/google?mode=link`);
  check("receptionist cannot start a Google connection", desk.url().includes("google=managers_only"));
  await staff.close();
}

async function publicPages(browser) {
  console.log("Public pages");
  for (const [vp, label] of [[{ width: 390, height: 844 }, "phone"], [{ width: 1280, height: 900 }, "desktop"]]) {
    const page = await browser.newPage({ viewport: vp });
    for (const path of ["/", "/privacy", "/terms", "/login"]) {
      await page.goto(`${BASE}${path}`);
      await noHorizontalScroll(page, `${label} ${path}`);
    }
    await page.goto(`${BASE}/`);
    await shot(page, `${label}-home`);
    await page.close();
  }
}

const browser = await chromium.launch();
const consoleErrors = [];
const originalNewContext = browser.newContext.bind(browser);
browser.newContext = async (opts) => {
  const ctx = await originalNewContext(opts);
  ctx.on("page", (pg) => {
    pg.on("console", (m) => m.type() === "error" && consoleErrors.push(`${pg.url()} :: ${m.text().slice(0, 300)}`));
    pg.on("pageerror", (e) => consoleErrors.push(`${pg.url()} :: ${e.message.slice(0, 300)}`));
  });
  return ctx;
};
browser.newPage = async (opts) => {
  const ctx = await browser.newContext(opts);
  return ctx.newPage();
};
try {
  await linkStates(browser);
  const reference = await guestFlow(browser);
  await arabic(browser);
  await reception(browser, reference, { width: 1280, height: 900 }, "desktop");
  await reception(browser, reference, { width: 390, height: 844 }, "phone");
  await reception(browser, reference, { width: 820, height: 1180 }, "tablet");
  await isolation(browser);
  await googleSignIn(browser);
  await publicPages(browser);
} catch (err) {
  failures.push(String(err?.stack ?? err));
  console.error(err);
} finally {
  await browser.close();
}

check("no browser console errors", consoleErrors.length === 0, consoleErrors.join("\n"));
console.log(`\n${checks - failures.length}/${checks} checks passed`);
if (failures.length) {
  console.log("Failures:\n" + failures.join("\n"));
  process.exit(1);
}
