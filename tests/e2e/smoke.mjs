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

async function visible(locator, timeout = 10000) {
  try {
    await locator.waitFor({ state: "visible", timeout });
    return true;
  } catch {
    return false;
  }
}

async function shot(page, name) {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
}

async function noHorizontalScroll(page, name) {
  const { scroll, width } = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, width: Math.min(window.innerWidth, window.screen.width) }));
  check(`${name}: no horizontal scroll`, scroll <= width + 1, `(${scroll} > ${width})`);
}

async function sign(page) {
  const box = await page.locator(".sigpad canvas").boundingBox();
  await page.mouse.move(box.x + 30, box.y + 120);
  await page.mouse.down();
  for (let i = 0; i <= 20; i++) await page.mouse.move(box.x + 30 + i * 12, box.y + 120 - Math.sin(i / 2) * 40, { steps: 2 });
  await page.mouse.up();
}

async function earlyTaps(browser) {
  console.log("Taps made while the guest page is still loading");
  const context = await browser.newContext({ ...devices["iPhone 13"], locale: "en-GB" });
  const page = await context.newPage();
  await page.route("**/_next/static/**/*.js", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 2000));
    await route.continue();
  });
  await page.goto(`${BASE}/c/demo-reception-qr-zitoun?lang=en`, { waitUntil: "domcontentloaded" });
  await page.getByRole("radio", { name: "Français" }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  const welcome = await page.locator("main[lang=fr] .g-foot .btn-p").waitFor({ timeout: 20000 }).then(() => true).catch(() => false);
  check("taps before the page is ready are not lost", welcome);
  await context.close();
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
  check("scan screen", await visible(page.getByRole("heading", { name: "Scan your ID" })));
  await shot(page, "g4-scan");
  const covered = await page.evaluate(() => {
    const buttons = [...document.querySelectorAll(".g-foot button, .g-foot label")].map((b) => b.getBoundingClientRect()).filter((r) => r.height);
    const text = [...document.querySelectorAll(".g-body p, [data-testid=scan-privacy]")].map((e) => e.getBoundingClientRect()).filter((r) => r.height);
    return text.some((t) => buttons.some((b) => t.bottom > b.top + 1 && t.top < b.bottom - 1 && t.right > b.left && t.left < b.right));
  });
  check("scan buttons don't cover the text above them", !covered);
  await page.getByRole("button", { name: "Type the details instead" }).click();

  await page.getByRole("button", { name: "Continue", exact: true }).click();
  check("review shows required errors", (await page.getByText("Required").count()) >= 5);
  const requiredBefore = await page.getByText("Required").count();
  await page.getByLabel("Last name").fill("Testeur");
  await page.waitForFunction((n) => [...document.querySelectorAll(".err-msg")].filter((e) => e.textContent === "Required").length < n, requiredBefore, { timeout: 3000 }).catch(() => undefined);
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

  check("companions lists adult 2 missing", await visible(page.getByText("Adult 2")));
  check("continue disabled until all adults filled", await page.getByRole("button", { name: "Continue", exact: true }).isDisabled());
  await page.getByRole("button", { name: "Scan ID" }).click();
  await page.getByRole("button", { name: "Type the details instead" }).click();
  check("adult 2 title", await visible(page.getByRole("heading", { name: "Details of adult 2" })));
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
  check("signature required", await visible(page.getByText("Please sign in the box")));
  check("the declaration reminder is on screen, not under the button", await page.evaluate(() => {
    const note = [...document.querySelectorAll(".err-msg")].find((e) => e.textContent.includes("declaration"));
    const button = document.querySelector(".g-foot .btn-p");
    return !!note && !!button && note.getBoundingClientRect().bottom <= button.getBoundingClientRect().top;
  }));
  await sign(page);
  await page.getByRole("button", { name: /I declare on my honour/ }).click();
  await shot(page, "g9-sign");
  await page.getByRole("button", { name: "Next signature" }).click();
  check("second signer prompt", await visible(page.getByText("Hand the phone to Paul Testeur")));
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
  check("arrival info shown after sending", await visible(page.getByTestId("guest-arrival")));
  check("Wi-Fi password shown to the guest", await visible(page.getByText("figtree2026")));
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
  check("Arabic stay title", await visible(page.getByRole("heading", { name: "متى ستقيم عندنا؟" })));
  await noHorizontalScroll(page, "arabic stay");
  await shot(page, "g3-arabic");
  await context.close();
}

async function linkStates(browser) {
  console.log("Expired and unknown links");
  const page = await browser.newPage({ locale: "en-GB" });
  await page.goto(`${BASE}/c/demo-expired-link-88213?lang=en`);
  check("expired link message", await visible(page.getByRole("heading", { name: "This check-in link has expired" })));
  await page.goto(`${BASE}/c/does-not-exist-123456?lang=en`);
  check("unknown link message", await visible(page.getByRole("heading", { name: "Link not found" })));
  await page.close();
}

async function reception(browser, reference, viewport, label) {
  console.log(`Reception on ${label}`);
  const context = await browser.newContext({ viewport, locale: "en-GB" });
  const page = await context.newPage();
  await page.goto(`${BASE}/app`);
  check("staff area requires login", page.url().includes("/login"));
  await page.getByLabel("Email").fill("salma@dar-zitoun.test");
  await page.getByLabel("Password", { exact: true }).fill("wrong-password");
  await page.getByRole("button", { name: "Log in" }).click();
  await page.getByText("Wrong email or password.").waitFor();
  check("wrong password refused", true);
  await page.getByLabel("Password", { exact: true }).fill("riadpass-demo");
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
  check("form confirmed", await visible(page.locator(".pill.s-confirmed").first()));

  await page.getByRole("button", { name: "Undo confirmation" }).click();
  await page.getByRole("button", { name: "Confirm form" }).waitFor();
  check("undo returns to review", await visible(page.locator(".pill.s-to_review").first()));

  await page.getByRole("link", { name: "Edit" }).click();
  await page.getByLabel("Place of birth").fill("Nantes (44), France");
  await page.getByRole("button", { name: "Save changes" }).click();
  await page.getByText("Changes saved.").waitFor();
  check("edit saved", await visible(page.getByText("Nantes (44), France").first()));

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
  check("new link opens the guest flow", await visible(guest.getByRole("button", { name: "Continue", exact: true })));
  await guest.close();
  await page.reload();
  check("link now shows as opened", await visible(page.locator(".pill.s-opened").first()));

  await page.goto(`${BASE}/app/share/poster`);
  check("poster page", await visible(page.getByRole("heading", { name: /Welcome, check in/ })));

  await page.getByRole("button", { name: "Log out" }).first().click().catch(async () => {
    await page.goto(`${BASE}/app`);
    await page.locator('button[aria-label="Log out"]').last().click();
  });
  await page.waitForURL(/\/login/, { waitUntil: "commit" });
  check("logged out", page.url().includes("/login"));
  await context.close();
}

async function stdnExport(browser, reference) {
  console.log("STDN export");
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "en-GB" });
  const page = await context.newPage();
  await staffLogin(page, "salma@dar-zitoun.test");
  await page.goto(`${BASE}/app/forms?q=${encodeURIComponent(reference)}`);
  await page.getByRole("link", { name: /Anne Testeur/i }).first().click();
  await page.waitForURL(/\/app\/forms\/[0-9a-f-]{36}/, { waitUntil: "commit" });
  const formUrl = page.url();
  await page.getByText("The guest is here with the document").click();
  await page.getByText("The photo and name match the person").click();
  await page.getByText(/The number matches/).click();
  await page.getByLabel("Room").fill("7");
  await page.getByRole("button", { name: "Confirm form" }).click();
  await page.getByText("This form will go into the next STDN file.").waitFor();
  check("form page links to its police bulletin", await visible(page.getByTestId("form-bulletin")));

  await page.locator(".tabbar").getByRole("link", { name: "STDN" }).click();
  await page.getByTestId("stdn-page").waitFor();
  await page.getByTestId("stdn-ready-list").waitFor();
  check("confirmed guest is ready to declare", await visible(page.getByTestId("stdn-ready-list").getByText(/Anne Testeur/i).first()));
  await noHorizontalScroll(page, "stdn");
  await shot(page, "stdn-ready");

  const href = await page.getByTestId("stdn-download").getAttribute("href");
  const file = await page.request.get(`${BASE}${href}`);
  const bytes = Buffer.from(await file.body());
  const disposition = file.headers()["content-disposition"] ?? "";
  check("STDN file is an Excel download", file.status() === 200 && file.headers()["content-type"].includes("spreadsheetml") && /filename="\d{12}\.xlsx"/.test(disposition), disposition);
  check("STDN file is a zip", bytes.subarray(0, 2).toString() === "PK");
  const { unzipSync, strFromU8 } = createRequire(import.meta.url)("fflate");
  const files = unzipSync(new Uint8Array(bytes));
  const sheet = strFromU8(files["xl/worksheets/sheet1.xml"]);
  check("STDN sheet is named Nuitées", strFromU8(files["xl/workbook.xml"]).includes('name="Nuitées"'));
  check("STDN sheet has the guest", sheet.includes(">TESTEUR<") || sheet.includes(">Testeur<"), sheet.slice(0, 300));
  check("STDN sheet has nine columns", !/r="J\d/.test(sheet));

  const bulletins = await context.newPage();
  await bulletins.goto(`${BASE}${await page.getByTestId("stdn-bulletins").getAttribute("href")}`);
  await bulletins.getByTestId("bulletin").first().waitFor();
  check("bulletins are bilingual", await visible(bulletins.getByText("نموذج الإيواء الفردي").first()));
  check("bulletin shows the signature", (await bulletins.locator(".bl-sign img").count()) > 0);
  check("bulletin shows the room", await visible(bulletins.getByTestId("bulletin").filter({ hasText: /Testeur/i }).getByText("7").first()));
  await noHorizontalScroll(bulletins, "bulletins");
  await shot(bulletins, "stdn-bulletins");
  await bulletins.close();

  await page.getByTestId("stdn-mark").click();
  await page.getByTestId("stdn-declared-note").waitFor();
  check("forms marked as declared", true);
  check("nothing left to declare", await visible(page.getByText("Nothing to declare")));
  await page.goto(`${BASE}/app/stdn?tab=declared`);
  check("declared batch listed", await visible(page.getByTestId("stdn-batch").first()));
  await page.goto(formUrl);
  check("declared form is locked", await visible(page.getByText("Declared to STDN")));
  await context.close();
}

async function isolation(browser) {
  console.log("Another riad cannot see these guests");
  const context = await browser.newContext({ locale: "en-GB" });
  const page = await context.newPage();
  await page.goto(`${BASE}/login`);
  await page.getByLabel("Email").fill("nadia@dar-lalla-fes.test");
  await page.getByLabel("Password", { exact: true }).fill("riadpass-demo");
  await page.getByRole("button", { name: "Log in" }).click();
  await page.waitForURL(`${BASE}/app`, { waitUntil: "commit" });
  await page.goto(`${BASE}/app/forms?q=Testeur`);
  check("Fès manager sees no Zitoun guests", await visible(page.getByText("No guest matches your search")));
  await context.close();
}

async function staffLogin(page, email, password = "riadpass-demo") {
  await page.goto(`${BASE}/login`);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await page.waitForURL(/\/(app|suspended|welcome|admin)/, { waitUntil: "commit" });
}

async function googleSignIn(browser) {
  console.log("Google sign-in for managers");
  const context = await browser.newContext({ ...devices["iPhone 13"], locale: "en-GB" });
  const page = await context.newPage();
  await page.goto(`${BASE}/login`);
  const button = page.getByTestId("google-login");
  if (!(await button.count())) {
    check("login works without Google set up", await visible(page.getByLabel("Email")));
    await context.close();
    return;
  }
  check("login page offers Google", await visible(button));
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
  check("cancelled Google sign-in is explained", await visible(page.getByTestId("google-error").getByText("cancelled")));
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
  check("manager sees the Google card", await visible(page.getByTestId("google-card").getByText("Not connected yet")));
  await noHorizontalScroll(page, "phone account");
  await shot(page, "account-manager");
  reply = (u) => ({ state: u.searchParams.get("state"), error: "access_denied" });
  await page.getByRole("link", { name: "Connect Google" }).click();
  await page.waitForURL(/\/app\/account\?google=cancelled/);
  check("cancelled connection returns to the account page", await visible(page.getByText("Nothing was changed")));
  await context.close();

  const staff = await browser.newContext({ locale: "en-GB" });
  const desk = await staff.newPage();
  await staffLogin(desk, "salma@dar-zitoun.test");
  await desk.getByRole("link", { name: "Your account" }).first().click();
  await desk.waitForURL(/\/app\/account/);
  check("receptionist is told Google is for managers", await visible(desk.getByText("Available to managers")));
  await desk.goto(`${BASE}/auth/google?mode=link`);
  check("receptionist cannot start a Google connection", desk.url().includes("google=managers_only"));
  await staff.close();
}

async function facebookSignIn(browser) {
  console.log("Facebook sign-in for managers");
  const context = await browser.newContext({ ...devices["iPhone 13"], locale: "en-GB" });
  const page = await context.newPage();
  await page.goto(`${BASE}/login`);
  const button = page.getByTestId("facebook-login");
  if (!(await button.count())) {
    check("login works without Facebook set up", await visible(page.getByLabel("Email")));
    await context.close();
    return;
  }
  check("login page offers Facebook", await visible(button));
  check("login page tells receptionists to use their password", await visible(page.getByText("Receptionists: email and password")));
  let seen = null;
  let reply = () => ({});
  await context.route(/\/auth\/facebook(\?.*)?$/, async (route) => {
    const response = await route.fetch({ maxRedirects: 0 });
    seen = new URL(response.headers().location);
    const back = new URL(`${BASE}/auth/facebook/callback`);
    for (const [key, value] of Object.entries(reply(seen))) back.searchParams.set(key, value);
    await route.fulfill({ status: 302, headers: { ...response.headers(), location: back.toString() } });
  });
  reply = (u) => ({ state: u.searchParams.get("state"), error: "access_denied" });
  await button.click();
  await page.waitForURL(/facebook=cancelled/);
  const params = seen.searchParams;
  check("Facebook asks only for the name and email", seen.hostname === "www.facebook.com" && params.get("scope") === "public_profile,email");
  check("Facebook request uses state and PKCE", !!params.get("state") && params.get("code_challenge_method") === "S256");
  check("Facebook sends people back to the callback", params.get("redirect_uri") === `${BASE}/auth/facebook/callback`);
  check("cancelled Facebook sign-in is explained", await visible(page.getByTestId("google-error").getByText("Facebook sign-in was cancelled")));
  reply = () => ({ state: "forged-state", code: "x" });
  await page.getByTestId("facebook-login").click();
  await page.waitForURL(/facebook=expired/);
  check("forged Facebook state is rejected", page.url().includes("facebook=expired"));
  reply = (u) => ({ state: u.searchParams.get("state"), code: "made-up-code" });
  await page.getByTestId("facebook-login").click();
  await page.waitForURL(/facebook=failed/, { timeout: 30000 });
  check("a code Facebook never issued does not log in", (await context.cookies()).every((c) => c.name !== "rp_session"));
  await page.goto(`${BASE}/signup`);
  check("sign-up offers Facebook", await visible(page.getByTestId("facebook-signup")));
  check("sign-up asks for consent next to the buttons", await visible(page.getByText(/Continuing creates your account/)));
  await staffLogin(page, "karim@dar-zitoun.test");
  await page.goto(`${BASE}/app/account`);
  check("manager can connect Facebook from the account page", await visible(page.getByTestId("facebook-card").getByRole("link", { name: "Connect Facebook" })));
  await context.close();
  const staff = await browser.newContext({ locale: "en-GB" });
  const desk = await staff.newPage();
  await staffLogin(desk, "salma@dar-zitoun.test");
  await desk.goto(`${BASE}/app/account`);
  check("receptionists don't see Facebook", (await desk.getByTestId("facebook-card").count()) === 0);
  await desk.goto(`${BASE}/auth/facebook?mode=link`);
  check("receptionist cannot start a Facebook connection", desk.url().includes("facebook=managers_only"));
  await staff.close();
}

async function latestCode(email) {
  const dbUrl = process.env.MIGRATION_DATABASE_URL;
  if (!dbUrl) return null;
  const postgres = createRequire(import.meta.url)("postgres");
  const sql = postgres(dbUrl, { max: 1, onnotice: () => {} });
  try {
    for (let i = 0; i < 20; i++) {
      const [row] = await sql`select subject, body from email_test_outbox where recipient = ${email.toLowerCase()} order by id desc limit 1`;
      if (row) return { subject: row.subject, body: row.body, code: row.body.match(/\b\d{6}\b/)?.[0] ?? null };
      await new Promise((r) => setTimeout(r, 250));
    }
    return null;
  } finally {
    await sql.end();
  }
}

async function logout(page) {
  await page.goto(`${BASE}/auth/logout`);
  await page.waitForURL(/\/login/);
}

async function accounts(browser) {
  console.log("Sign-up, plans, properties and team");
  const stamp = Date.now().toString(36);
  const ownerEmail = `owner-${stamp}@e2e.riadpass.test`;
  const deskEmail = `desk-${stamp}@e2e.riadpass.test`;
  const business = `E2E Stays ${stamp}`;
  const context = await browser.newContext({ ...devices["iPhone 13"], locale: "fr-FR" });
  const page = await context.newPage();

  await page.goto(`${BASE}/login`);
  await page.getByRole("link", { name: "Create account" }).click();
  await page.waitForURL(/\/signup/);
  await noHorizontalScroll(page, "phone signup");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.locator(".err-msg").first().waitFor();
  check("sign-up explains what is missing", (await page.locator(".err-msg").count()) >= 3);
  await page.getByLabel("Your name").fill("Amina Test");
  await page.getByLabel("Email").fill(ownerEmail);
  await page.getByLabel("Password", { exact: true }).fill("short");
  await page.getByLabel("Password again").fill("different");
  await page.locator('input[name="terms"]').check();
  await page.getByRole("button", { name: "Create account" }).click();
  await page.getByText("The two passwords are different").waitFor();
  check("sign-up rejects a short password", await visible(page.getByText("Use at least 10 characters")));
  await page.getByLabel("Password", { exact: true }).fill("a-strong-pass-123");
  await page.getByLabel("Password again").fill("a-strong-pass-123");
  await page.locator('input[name="terms"]').check();
  await page.getByLabel("Email").fill("amina@gmial.com");
  await page.getByRole("button", { name: "Create account" }).click();
  check("sign-up spots a typo in the email", await visible(page.getByText("Did you mean amina@gmail.com?")));
  await page.getByTestId("email-suggestion").click();
  check("one tap fixes the typo", (await page.getByLabel("Email").inputValue()) === "amina@gmail.com");
  check("the typo warning goes away once fixed", !(await page.getByText("Did you mean").isVisible()));
  await page.getByLabel("Email").fill("amina@no-such-riad-domain-7f3k2.com");
  await page.getByRole("button", { name: "Create account" }).click();
  check("sign-up refuses a domain that can't receive mail", await visible(page.getByText("can't receive mail")));
  await page.getByLabel("Email").fill("amina@yopmail.com");
  await page.getByRole("button", { name: "Create account" }).click();
  check("sign-up refuses a temporary inbox", await visible(page.getByText("not a temporary inbox")));
  await page.getByLabel("Email").fill(ownerEmail);
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL(/\/(welcome|verify-email)/);
  if (page.url().includes("/verify-email")) {
    check("new password account is asked to confirm its email", await visible(page.getByTestId("code-sent")));
    await noHorizontalScroll(page, "phone verify email");
    await shot(page, "verify-email");
    const mail = await latestCode(ownerEmail);
    check("a French browser gets the code email in French", !!mail?.code && mail.subject.startsWith(mail.code) && mail.body.includes("Bonjour Amina"));
    await page.goto(`${BASE}/app`);
    check("staff area waits until the email is confirmed", page.url().includes("/verify-email"));
    await page.getByLabel("6-digit code").fill(mail?.code === "000000" ? "111111" : "000000");
    await page.getByRole("button", { name: "Confirm my email" }).click();
    check("a wrong code is refused", await visible(page.getByText("That code isn't right")));
    await page.getByTestId("code-resend").click();
    await page.waitForURL(/\/verify-email\?wait=/);
    check("a new code can't be asked for right away", await visible(page.getByText(/ask for another one in \d+ seconds/)));
    await page.getByLabel("6-digit code").fill(`${mail?.code.slice(0, 3)} ${mail?.code.slice(3)}`);
    await page.getByRole("button", { name: "Confirm my email" }).click();
    await page.waitForURL(/\/welcome/);
    check("the right code confirms the email", page.url().includes("verified=1"));
  }
  check("a French browser starts the account in French", await visible(page.getByRole("heading", { name: /Bienvenue, Amina/ })));
  await page.getByRole("button", { name: "English" }).click();
  await page.waitForURL(/\/welcome/);
  check("new manager lands on the welcome step", await visible(page.getByRole("heading", { name: /Welcome, Amina/ })));
  await noHorizontalScroll(page, "phone welcome");
  await shot(page, "welcome");

  await page.goto(`${BASE}/app`);
  check("staff area waits until the account is set up", page.url().includes("/welcome"));
  await page.getByRole("button", { name: "Start using RiadPass" }).click();
  await page.locator(".err-msg").first().waitFor();
  check("welcome step validates", (await page.locator(".err-msg").count()) >= 3);
  await page.getByLabel("Business name").fill(business);
  await page.getByLabel("Property name").fill("Riad Test One");
  await page.getByLabel("City").fill("Essaouira");
  await page.locator('.plan-card[data-plan="basic"]').click();
  await page.getByRole("button", { name: "Start using RiadPass" }).click();
  await page.waitForURL(/\/app\?welcome=1/);
  check("account created and reception opens", (await page.getByText("Riad Test One").count()) > 0);

  await page.goto(`${BASE}/app/plan`);
  const planCard = page.getByTestId("current-plan");
  check("plan page shows the Basic trial", (await planCard.getByText("Basic").count()) > 0 && (await planCard.getByText("Trial").count()) > 0);
  await noHorizontalScroll(page, "phone plan");

  await page.goto(`${BASE}/app/properties`);
  check("properties page shows usage", (await page.getByTestId("property-usage").innerText()).includes("1 of 3"));
  await page.getByLabel("Property name").fill("Riad Test Two");
  await page.getByLabel("City").fill("Agadir");
  await page.getByRole("button", { name: "Add property" }).click();
  await page.waitForURL(/\/app\/properties\/.+\?added=1/);
  check("second property added and opened", await visible(page.getByText("Riad Test Two is ready")));
  await page.getByTestId("photo-input").setInputFiles(["public/photos/lanterns.jpg", "public/photos/terrace-lounge.jpg"]);
  await page.getByTestId("photo-tile").nth(1).waitFor({ timeout: 60000 });
  check("photos uploaded to the property", (await page.getByTestId("photo-tile").count()) === 2);
  check("first photo becomes the cover", (await page.locator(".photo-badge").count()) === 1);
  const photoSrc = await page.getByTestId("photo-tile").first().locator("img").getAttribute("src");
  const photo = await page.request.get(`${BASE}${photoSrc}`);
  check("uploaded photo is served", photo.status() === 200 && (photo.headers()["content-type"] ?? "").startsWith("image/"));
  await page.getByTestId("photo-tile").nth(1).getByRole("button", { name: "Make this the cover photo" }).click();
  check("cover photo can be changed", await visible(page.getByTestId("photo-tile").nth(1).locator(".photo-badge")));
  await page.getByLabel("STDN establishment number").fill("AG-01-00001");
  await page.getByLabel("Name guests see").fill("");
  await page.getByRole("button", { name: "Save changes" }).click();
  await page.getByText("Enter the property name").waitFor();
  check("a failed save keeps what was typed", (await page.getByLabel("STDN establishment number").inputValue()) === "AG-01-00001");
  await page.getByLabel("Name guests see").fill("Riad Test Two");
  await page.getByRole("button", { name: "Save changes" }).click();
  await page.getByText("Saved").waitFor();
  check("property settings saved", true);
  await page.goto(`${BASE}/app/share`);
  const secondQr = await page.getByRole("link", { name: "Check in a guest on this device" }).getAttribute("href");
  const visitor = await browser.newPage({ ...devices["iPhone 13"], locale: "en-GB" });
  await visitor.goto(`${BASE}${secondQr}?lang=en`);
  check("guests see the property's photos", await visible(visitor.getByTestId("guest-gallery")));
  await visitor.close();

  await page.goto(`${BASE}/app/properties`);
  check("both properties listed", (await page.getByTestId("property-card").count()) === 2);
  await noHorizontalScroll(page, "phone properties");
  await shot(page, "properties");
  await page.getByTestId("property-card").filter({ hasText: "Riad Test One" }).getByRole("button", { name: "Switch here" }).click();
  await page.waitForURL(`${BASE}/app`);
  check("switched back to the first property", (await page.locator(".mobile-bar").innerText()).includes("Riad Test One"));

  await page.goto(`${BASE}/app/team`);
  await page.getByLabel("Name").fill("Youssef Desk");
  await page.getByLabel("Email").fill(deskEmail);
  await page.getByRole("button", { name: "Add to team" }).click();
  await page.getByTestId("temp-password").waitFor();
  const tempPassword = (await page.getByTestId("temp-password-value").innerText()).trim();
  check("temporary password shown once", /^[a-z2-9]{4}-[a-z2-9]{4}-[a-z2-9]{4}$/.test(tempPassword));
  check("team lists the new receptionist", (await page.getByTestId("member").filter({ hasText: deskEmail }).count()) === 1);
  await noHorizontalScroll(page, "phone team");
  await shot(page, "team");

  await logout(page);
  await page.getByLabel("Email").fill(deskEmail);
  await page.getByLabel("Password", { exact: true }).fill(tempPassword);
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await page.waitForURL(/\/app\/password/);
  check("first login forces a new password", await visible(page.getByRole("heading", { name: "Choose your password" })));
  await page.goto(`${BASE}/app/forms`);
  check("nothing else opens before the password is changed", await page.waitForURL(/\/app\/password/, { timeout: 10000 }).then(() => true, () => false));
  await page.getByLabel("New password", { exact: true }).fill(tempPassword);
  await page.getByLabel("New password again").fill(tempPassword);
  await page.getByRole("button", { name: "Save and continue" }).click();
  await page.getByText("Choose a new password, not the temporary one.").waitFor();
  check("temporary password can't be kept", true);
  await page.getByLabel("New password", { exact: true }).fill("desk-password-123");
  await page.getByLabel("New password again").fill("desk-password-123");
  await page.getByRole("button", { name: "Save and continue" }).click();
  await page.waitForURL(`${BASE}/app`);
  check("receptionist reaches reception", (await page.locator(".mobile-bar").innerText()).includes("Riad Test One"));
  await page.goto(`${BASE}/app/team`);
  check("receptionist cannot open the team page", await page.waitForURL(`${BASE}/app`, { timeout: 10000 }).then(() => true, () => false));
  await page.goto(`${BASE}/app/plan`);
  check("receptionist cannot open the plan page", await page.waitForURL(`${BASE}/app`, { timeout: 10000 }).then(() => true, () => false));
  await logout(page);

  await page.goto(`${BASE}/signup`);
  await page.getByLabel("Your name").fill("Someone Else");
  await page.getByLabel("Email").fill(ownerEmail.toUpperCase());
  await page.getByLabel("Password", { exact: true }).fill("another-pass-123");
  await page.getByLabel("Password again").fill("another-pass-123");
  await page.locator('input[name="terms"]').check();
  await page.getByRole("button", { name: "Create account" }).click();
  await page.getByText("An account already uses this email").waitFor();
  check("an email can't be registered twice", true);

  await staffLogin(page, "nadia@dar-lalla-fes.test");
  await page.goto(`${BASE}/app/properties`);
  check("Free plan can't add a second property", await visible(page.getByText("used all the properties on the Free plan")));
  await logout(page);

  await page.goto(`${BASE}/login`);
  await page.getByLabel("Email").fill("admin@riadpass.test");
  await page.getByLabel("Password", { exact: true }).fill("riadpass-demo");
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await page.waitForURL(/\/(admin|welcome)/);
  if (!page.url().includes("/admin")) {
    check("platform admin not configured here (skipped admin checks)", true);
    await context.close();
    return;
  }
  check("platform admin opens the admin screen", await visible(page.getByRole("heading", { name: "Accounts" })));
  await noHorizontalScroll(page, "phone admin");
  await page.getByLabel("Search accounts").fill(stamp);
  await page.getByRole("button", { name: "Filter" }).click();
  await page.getByTestId("admin-org").filter({ hasText: business }).click();
  await page.waitForURL(/\/admin\/.+/);
  await shot(page, "admin-account");
  await page.getByLabel("Trial ends").fill("2020-01-01");
  await page.getByRole("button", { name: "Save account" }).click();
  await page.getByText("Saved").waitFor();
  const guest = await browser.newPage({ ...devices["iPhone 13"], locale: "en-GB" });
  await guest.goto(`${BASE}${secondQr}?lang=en`);
  check("guest check-in pauses when the plan no longer covers the property", await visible(guest.getByText("Online check-in is paused here")));
  await guest.close();
  await page.getByLabel(/Suspend this account/).check();
  await page.getByRole("button", { name: "Save account" }).click();
  await page.getByText("Add a reason for the suspension.").waitFor();
  check("suspension needs a reason", await page.getByLabel(/Suspend this account/).isChecked());
  await page.getByLabel(/Reason/).fill("E2E test");
  await page.getByRole("button", { name: "Save account" }).click();
  await page.getByText("Saved").waitFor();
  await logout(page);

  await staffLogin(page, ownerEmail, "a-strong-pass-123");
  await page.goto(`${BASE}/app`);
  check("suspended account is locked out", page.url().includes("/suspended"));
  await context.close();
}

async function propertySetup(browser) {
  console.log("Setting up a riad");
  const context = await browser.newContext({ ...devices["iPhone 13"], locale: "en-GB" });
  const page = await context.newPage();
  await staffLogin(page, "karim@dar-zitoun.test");
  await page.goto(`${BASE}/app/properties`);
  await page.getByTestId("property-card").filter({ hasText: "Riad Dar Zitoun" }).getByRole("link", { name: "Set up" }).click();
  await page.getByTestId("setup-progress").waitFor();
  check("setup page shows a checklist", (await page.locator(".setup-steps li").count()) === 7);
  const before = await page.getByTestId("setup-count").innerText();
  await page.getByLabel("Short description").fill("A quiet riad with a fig tree in the courtyard, five minutes from Jemaa el-Fna.");
  await page.getByLabel("Type of property").selectOption("riad");
  await page.getByLabel("Number of rooms").fill("7");
  await page.getByLabel("WhatsApp for guests").fill("+212 6 61 23 45 67");
  await page.getByLabel("Website").fill("not a website");
  await page.getByLabel("Check-in from").fill("14:00");
  await page.getByLabel("Check-out until").fill("11:00");
  await page.getByLabel("Wi-Fi name").fill("DarZitoun-Guest");
  await page.getByLabel("Wi-Fi password").fill("figtree2026");
  await page.getByLabel("House rules").fill("Quiet after 22:00. No smoking inside.");
  for (const amenity of ["Breakfast", "Roof terrace"]) {
    const chip = page.locator("label.chip-check", { hasText: amenity });
    if (!(await chip.locator("input").isChecked())) await chip.click();
  }
  await page.getByRole("button", { name: "Save changes" }).click();
  check("a bad website is refused", await visible(page.getByText("Enter a valid website")));
  await page.getByLabel("Website").fill("darzitoun.ma");
  await page.getByRole("button", { name: "Save changes" }).click();
  check("setup saved", await visible(page.getByRole("status").filter({ hasText: "Saved" })));
  await page.reload();
  const after = await page.getByTestId("setup-count").innerText();
  check("setup progress never goes back", parseInt(after) >= parseInt(before), `${before} -> ${after}`);
  for (const step of ["Describe your place", "Email or WhatsApp for guests", "Check-in and check-out times", "What you offer"]) {
    check(`checklist ticks "${step}"`, (await page.locator(".setup-steps li.done", { hasText: step }).count()) === 1);
  }
  check("website stored with https", (await page.getByLabel("Website").inputValue()) === "https://darzitoun.ma");
  check("description kept", (await page.getByLabel("Short description").inputValue()).startsWith("A quiet riad"));
  await noHorizontalScroll(page, "setup");
  await shot(page, "setup");
  await page.goto(`${BASE}/app`);
  const banner = page.getByTestId("setup-banner");
  if (await banner.count()) check("dashboard banner links to setup", (await banner.getAttribute("href"))?.startsWith("/app/properties/"));
  await context.close();
}

async function worldLanguages(browser) {
  console.log("Built-in languages only");
  const context = await browser.newContext({ ...devices["Pixel 7"], locale: "ja-JP" });
  const page = await context.newPage();
  await page.goto(`${BASE}/c/demo-reception-qr-zitoun?lang=ja`);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  check("an unsupported language falls back to a built-in one", ["fr", "en", "es", "ar"].includes(await page.locator("main.guest-phone[lang]").getAttribute("lang")));
  check("no extra language list", (await page.getByTestId("more-languages").count()) === 0);
  await page.getByRole("radio").first().waitFor();
  const names = await page.getByRole("radio").allInnerTexts();
  check("only the four built-in languages offered", names.length > 0 && names.length <= 4, names.join(", "));
  await page.getByRole("radio", { name: /English/ }).click();
  await page.getByRole("button", { name: /Continue/ }).click();
  check("about the house shown to guests", await visible(page.getByTestId("guest-about")));
  check("about card shows the description", await visible(page.getByText("A quiet riad with a fig tree")));
  await context.close();

  const staff = await browser.newContext({ ...devices["iPhone 13"], locale: "en-GB" });
  const sp = await staff.newPage();
  await staffLogin(sp, "salma@dar-zitoun.test");
  await sp.goto(`${BASE}/app/account`);
  check("staff language list removed", (await sp.getByTestId("more-languages").count()) === 0);
  await staff.close();
}

async function interfaceLanguage(browser) {
  console.log("Interface language");
  const context = await browser.newContext({ ...devices["iPhone 13"], locale: "en-GB" });
  const page = await context.newPage();
  await staffLogin(page, "karim@dar-zitoun.test");
  await page.goto(`${BASE}/app/account`);
  const card = page.getByTestId("language-card");
  await card.getByRole("button", { name: "Français" }).click();
  await page.waitForURL(/language=saved/);
  check("French interface after choosing it", await visible(page.getByRole("heading", { name: "Votre compte" })));
  await page.goto(`${BASE}/app/forms`);
  check("French guest forms page", await visible(page.getByRole("heading", { name: "Fiches clients" })));
  check("French status filters", await visible(page.getByRole("link", { name: /À vérifier/ })));
  await page.goto(`${BASE}/app/account`);
  await page.getByTestId("language-card").getByRole("button", { name: "العربية" }).click();
  await page.waitForURL(/language=saved/);
  check("Arabic interface is right to left", (await page.locator(".app").getAttribute("dir")) === "rtl");
  check("Arabic account title", await visible(page.getByRole("heading", { name: "حسابك" })));
  await page.goto(`${BASE}/app`);
  await noHorizontalScroll(page, "Arabic today");
  await shot(page, "today-arabic");
  await page.goto(`${BASE}/app/account`);
  await page.getByTestId("language-card").getByRole("button", { name: "English" }).click();
  await page.waitForURL(/language=saved/);
  check("back to English", await visible(page.getByRole("heading", { name: "Your account" })));
  await context.close();
}

async function passwordReset(browser) {
  console.log("Forgot password");
  const context = await browser.newContext({ ...devices["iPhone 13"], locale: "en-GB" });
  const page = await context.newPage();
  await page.goto(`${BASE}/login`);
  await page.getByTestId("forgot-link").click();
  await page.waitForURL(/\/forgot/);
  check("forgot page explains every way back in", await visible(page.getByText("You're a receptionist")));
  await noHorizontalScroll(page, "phone forgot");
  await page.goto(`${BASE}/reset-password`);
  await page.waitForURL(/\/forgot\?google=reset_expired/);
  check("reset page needs a Google-verified pass", await visible(page.getByTestId("forgot-notice")));
  const secretValue = process.env.SESSION_SECRET;
  const dbUrl = process.env.MIGRATION_DATABASE_URL;
  if (!secretValue || !dbUrl) {
    check("signed reset pass not available here (skipped)", true);
    await context.close();
    return;
  }
  const require = createRequire(import.meta.url);
  const { SignJWT } = await import("jose");
  const postgres = require("postgres");
  const sql = postgres(dbUrl, { max: 1, onnotice: () => {} });
  const [user] = await sql`select id from users where email = 'nadia@dar-lalla-fes.test'`;
  await sql.end();
  const token = await new SignJWT({ purpose: "reset", email: "nadia@dar-lalla-fes.test" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime("600s")
    .sign(new TextEncoder().encode(secretValue));
  await context.addCookies([{ name: "rp_reset", value: token, url: BASE }]);
  await page.goto(`${BASE}/reset-password`);
  check("verified reset shows the account", await visible(page.getByText("For nadia@dar-lalla-fes.test")));
  await page.getByLabel("New password", { exact: true }).fill("short");
  await page.getByLabel("New password again").fill("short");
  await page.getByRole("button", { name: "Save and log in" }).click();
  check("reset rejects a short password", await visible(page.getByText("Use at least 10 characters")));
  await page.getByLabel("New password", { exact: true }).fill("password123");
  await page.getByLabel("New password again").fill("password123");
  await page.getByRole("button", { name: "Save and log in" }).click();
  check("reset rejects a password that is too easy to guess", await visible(page.getByText("too easy to guess")));
  await page.getByLabel("New password", { exact: true }).fill("riadpass-demo");
  await page.getByLabel("New password again").fill("riadpass-demo");
  await page.getByRole("button", { name: "Save and log in" }).click();
  await page.waitForURL(/\/app\?password=reset/);
  check("reset logs the person in", await visible(page.getByTestId("reset-done")));
  check("reset pass is used up", (await context.cookies()).every((c) => c.name !== "rp_reset" || !c.value));
  await context.close();

  const codeContext = await browser.newContext({ ...devices["iPhone 13"], locale: "en-GB" });
  const codePage = await codeContext.newPage();
  await codePage.goto(`${BASE}/forgot`);
  if (!(await codePage.getByTestId("reset-code-request").count())) {
    check("email codes not configured here (skipped)", true);
    await codeContext.close();
    return;
  }
  await codePage.getByLabel("Your email").fill("nobody-here@e2e.riadpass.test");
  await codePage.getByRole("button", { name: "Email me a code" }).click();
  await codePage.waitForURL(/\/forgot\/code/);
  check("an unknown email gets the same answer", await visible(codePage.getByText("If an account uses")));
  await codePage.getByLabel("6-digit code").fill("123456");
  await codePage.getByRole("button", { name: "Continue" }).click();
  check("any code fails for an unknown email", await visible(codePage.getByText("That code isn't right")));
  await codePage.goto(`${BASE}/forgot`);
  await codePage.getByLabel("Your email").fill("Nadia@dar-lalla-fes.test");
  await codePage.getByRole("button", { name: "Email me a code" }).click();
  await codePage.waitForURL(/\/forgot\/code/);
  await noHorizontalScroll(codePage, "phone reset code");
  const mail = await latestCode("nadia@dar-lalla-fes.test");
  check("the reset email carries a 6-digit code", !!mail?.code);
  await codePage.getByLabel("6-digit code").fill(mail?.code ?? "");
  await codePage.getByRole("button", { name: "Continue" }).click();
  await codePage.waitForURL(/\/reset-password/);
  check("a correct code opens the new password step", await visible(codePage.getByText("Verified by email")));
  await codePage.getByLabel("New password", { exact: true }).fill("riadpass-demo");
  await codePage.getByLabel("New password again").fill("riadpass-demo");
  await codePage.getByRole("button", { name: "Save and log in" }).click();
  await codePage.waitForURL(/\/app\?password=reset/);
  check("the email code reset logs the person in", await visible(codePage.getByTestId("reset-done")));
  await codeContext.close();
}

async function staySignedIn(browser) {
  console.log("Staying signed in");
  const manager = "nadia@dar-lalla-fes.test";
  const context = await browser.newContext({ locale: "en-GB" });
  const page = await context.newPage();
  const jar = async (ctx = context) => Object.fromEntries((await ctx.cookies()).map((c) => [c.name, c]));
  const now = () => Date.now() / 1000;
  await staffLogin(page, manager);
  let c = await jar();
  check("login gives a 15-minute access token", !!c.rp_session && c.rp_session.expires - now() <= 15 * 60 + 5);
  check("login gives a 30-day refresh token", !!c.rp_refresh && c.rp_refresh.expires - now() > 29 * 86400);
  const firstRefresh = c.rp_refresh?.value;
  await context.clearCookies({ name: "rp_session" });
  await page.goto(`${BASE}/app`);
  check("an expired access token is renewed without the login page", /\/app/.test(page.url()) && (await visible(page.locator("h1").first())));
  c = await jar();
  check("renewing issues a fresh access token", !!c.rp_session);
  check("renewing replaces the refresh token", !!c.rp_refresh && c.rp_refresh.value !== firstRefresh);
  await page.goto(`${BASE}/login`);
  check("a signed-in manager skips the login page", /\/app/.test(page.url()));

  const other = await browser.newContext({ locale: "en-GB" });
  const otherPage = await other.newPage();
  await staffLogin(otherPage, manager);
  await page.goto(`${BASE}/app/account`);
  check("account page counts other signed-in devices", await visible(page.getByText(/also signed in on \d+ other device/)));
  await page.getByRole("button", { name: "Sign out everywhere else" }).click();
  check("other devices can be signed out", await visible(page.getByText(/Signed out \d+ other device/)));
  await otherPage.goto(`${BASE}/app`);
  check("a signed-out device loses access at once, even with a fresh access token", /\/login/.test(otherPage.url()));
  await page.goto(`${BASE}/app`);
  check("this device stays signed in", /\/app/.test(page.url()));
  await other.close();

  await logout(page);
  c = await jar();
  check("logging out removes the refresh token", !c.rp_refresh && !c.rp_session);

  await page.goto(`${BASE}/login`);
  await page.getByLabel("Email").fill(manager);
  await page.getByLabel("Password", { exact: true }).fill("wrong-password-1");
  await page.getByLabel(/Keep me signed in/).uncheck();
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await page.getByText("Wrong email or password.").waitFor();
  check("a failed login keeps 'keep me signed in' unticked", !(await page.getByLabel(/Keep me signed in/).isChecked()));
  await page.getByLabel("Password", { exact: true }).fill("riadpass-demo");
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await page.waitForURL(/\/app/, { waitUntil: "commit" });
  c = await jar();
  check("without 'keep me signed in' the login ends with the browser", !!c.rp_refresh && c.rp_refresh.expires === -1);
  await context.close();
}

async function deleteAccount(browser) {
  console.log("Deleting a business account");
  const stamp = Date.now().toString(36);
  const email = `leaving-${stamp}@e2e.riadpass.test`;
  const business = `Leaving Stays ${stamp}`;
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: "en-GB" });
  const page = await context.newPage();
  await page.goto(`${BASE}/signup`);
  await page.getByLabel("Your name").fill("Leila Test");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill("a-strong-pass-123");
  await page.getByLabel("Password again").fill("a-strong-pass-123");
  await page.locator('input[name="terms"]').check();
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL(/\/(welcome|verify-email)/);
  if (page.url().includes("/verify-email")) {
    const mail = await latestCode(email);
    await page.getByLabel("6-digit code").fill(mail?.code ?? "");
    await page.getByRole("button", { name: "Confirm my email" }).click();
    await page.waitForURL(/\/welcome/);
  }
  if (!(await page.getByLabel("Business name").isVisible())) await page.getByRole("button", { name: "English" }).click();
  await page.getByLabel("Business name").waitFor();
  await page.getByLabel("Business name").fill(business);
  await page.getByLabel("Property name").fill("Riad Leaving");
  await page.getByLabel("City").fill("Fes");
  await page.locator('.plan-card[data-plan="free"]').click();
  await page.getByRole("button", { name: /Start using RiadPass/ }).click();
  await page.waitForURL(/\/app\?welcome=1/);
  await page.goto(`${BASE}/app/account`);
  const danger = page.getByTestId("delete-account");
  await danger.getByLabel(/Type .* to confirm/).fill("Not the name");
  await danger.getByRole("button", { name: "Delete the business account" }).click();
  await page.waitForURL(/delete=confirm/);
  check("deleting the account needs the exact business name", await visible(page.getByText("The name didn't match")));
  await page.getByTestId("delete-account").getByLabel(/Type .* to confirm/).fill(business.toUpperCase());
  await page.getByTestId("delete-account").getByRole("button", { name: "Delete the business account" }).click();
  await page.waitForURL(/\/login\?deleted=1/);
  check("a manager can delete the business account", await visible(page.getByTestId("account-deleted")));
  await page.goto(`${BASE}/app`);
  check("the deleted account is signed out", page.url().includes("/login"));
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill("a-strong-pass-123");
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  check("the deleted account can't log in again", await visible(page.getByText("Wrong email or password.")));
  await context.close();
}

async function legalAndContact(browser) {
  console.log("Legal pages, cookies and contact");
  const context = await browser.newContext({ ...devices["iPhone 13"], locale: "en-GB", cookieNotice: true });
  const page = await context.newPage();
  await page.goto(`${BASE}/`);
  check("the cookie notice is shown once", await visible(page.getByTestId("cookie-notice")));
  await page.getByTestId("cookie-notice").getByRole("button", { name: "OK" }).click();
  await page.reload();
  await page.waitForTimeout(500);
  check("closing the cookie notice is remembered", (await page.getByTestId("cookie-notice").count()) === 0);
  for (const [path, heading] of [["/privacy", "Privacy policy"], ["/terms", "Terms of service"], ["/refunds", "Refund policy"], ["/cookies", "Cookie policy"], ["/legal", "Legal notice"], ["/contact", "Contact RiadPass"]]) {
    await page.goto(`${BASE}${path}`);
    check(`${path} opens`, await visible(page.getByRole("heading", { level: 1, name: heading })));
    await noHorizontalScroll(page, `phone ${path}`);
  }
  await page.goto(`${BASE}/`);
  const footer = page.locator("footer");
  for (const label of ["Privacy", "Terms", "Refunds", "Cookies", "Legal notice", "Contact"]) check(`home footer links to ${label}`, (await footer.getByRole("link", { name: label, exact: true }).count()) === 1);
  await page.goto(`${BASE}/contact?topic=deletion`);
  check("the contact form opens on the right topic", (await page.getByLabel("Topic").inputValue()) === "deletion");
  await page.getByRole("button", { name: "Send message" }).click();
  await page.locator(".err-msg").first().waitFor();
  check("the contact form explains what is missing", (await page.locator(".err-msg").count()) >= 3);
  await page.getByLabel("Your name").fill("Guest Test");
  await page.getByLabel("Your email").fill("guest-test@e2e.riadpass.test");
  await page.getByLabel("Message").fill("Please delete my guest form from last month.");
  await page.getByRole("button", { name: "Send message" }).click();
  check("a data request can be sent", await visible(page.getByTestId("contact-sent")));
  await context.close();

  const axePath = createRequire(import.meta.url).resolve("axe-core/axe.min.js");
  const desktop = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const ap = await desktop.newPage();
  for (const path of ["/", "/login", "/signup", "/forgot", "/privacy", "/cookies", "/contact", "/legal"]) {
    await ap.goto(`${BASE}${path}`);
    await ap.waitForTimeout(1500);
    await ap.addScriptTag({ path: axePath });
    const result = await ap.evaluate(async () => {
      const r = await window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa"] } });
      return r.violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`);
    });
    check(`${path} has no WCAG A/AA problems`, result.length === 0, result.join("\n"));
  }
  await desktop.close();
}

async function publicPages(browser) {
  console.log("Public pages");
  for (const [vp, label] of [[{ width: 390, height: 844 }, "phone"], [{ width: 1280, height: 900 }, "desktop"]]) {
    const page = await browser.newPage({ viewport: vp });
    for (const path of ["/", "/privacy", "/terms", "/login", "/signup", "/forgot"]) {
      await page.goto(`${BASE}${path}`);
      await noHorizontalScroll(page, `${label} ${path}`);
    }
    await page.goto(`${BASE}/`);
    await shot(page, `${label}-home`);
    await page.close();
  }
  for (const width of [320, 360]) {
    const page = await browser.newPage({ viewport: { width, height: 700 } });
    await page.goto(`${BASE}/`);
    const rows = await page.evaluate(() => new Set([...document.querySelectorAll(".site-nav a")].filter((a) => a.offsetParent).map((a) => Math.round(a.getBoundingClientRect().top))).size);
    check(`${width}px home header stays on one row`, rows === 1, `(${rows} rows)`);
    await noHorizontalScroll(page, `${width}px /`);
    await page.close();
  }
}

const browser = await chromium.launch();
const consoleErrors = [];
const originalNewContext = browser.newContext.bind(browser);
browser.newContext = async (opts = {}) => {
  const { cookieNotice, ...rest } = opts;
  const ctx = await originalNewContext(rest);
  if (!cookieNotice) await ctx.addInitScript(() => { try { localStorage.setItem("rp_cookie_notice", "1"); } catch {} });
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
  await propertySetup(browser);
  await worldLanguages(browser);
  await earlyTaps(browser);
  const reference = await guestFlow(browser);
  await arabic(browser);
  await reception(browser, reference, { width: 1280, height: 900 }, "desktop");
  await reception(browser, reference, { width: 390, height: 844 }, "phone");
  await reception(browser, reference, { width: 820, height: 1180 }, "tablet");
  await stdnExport(browser, reference);
  await isolation(browser);
  await googleSignIn(browser);
  await facebookSignIn(browser);
  await accounts(browser);
  await interfaceLanguage(browser);
  await passwordReset(browser);
  await staySignedIn(browser);
  await publicPages(browser);
  await deleteAccount(browser);
  await legalAndContact(browser);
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
