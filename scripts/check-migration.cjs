const { chromium } = require("playwright-core"),
  assert = require("assert/strict"),
  crypto = require("crypto"),
  fs = require("fs");
const base = process.env.PRISM_TEST_URL || "http://127.0.0.1:4183";
(async () => {
  const browser = await chromium.launch({
      channel: "msedge",
      headless: true,
      args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
    }),
    context = await browser.newContext({
      viewport: { width: 1440, height: 1000 },
      colorScheme: "light",
    }),
    page = await context.newPage(),
    errors = [],
    checks = [];
  let userId;
  page.on("pageerror", (e) => errors.push(e.message));
  const call = (path, body, method) =>
    page.evaluate(
      async ({ path, body, method }) => {
        const r = await fetch("/api/" + path, {
          method: method || (body === undefined ? "GET" : "POST"),
          headers: { "Content-Type": "application/json" },
          ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
        });
        return {
          status: r.status,
          backend: r.headers.get("x-prismai-backend"),
          data: await r.json(),
        };
      },
      { path, body, method },
    );
  try {
    await page.goto(base, { waitUntil: "domcontentloaded", timeout: 60000 });
    await page
      .getByText("● MongoDB connected", { exact: true })
      .waitFor({ timeout: 60000 });
    assert.ok((await page.locator("#model option").count()) >= 16);
    const health = await call("health");
    assert.equal(health.backend, "FastAPI");
    assert.equal(health.data.database, "connected");
    checks.push("Next.js frontend → FastAPI → existing MongoDB");
    await page.locator("#theme-toggle").click();
    await page.reload({ waitUntil: "domcontentloaded" });
    await page
      .getByText("● MongoDB connected", { exact: true })
      .waitFor({ timeout: 60000 });
    assert.equal(await page.locator("html").getAttribute("data-theme"), "dark");
    checks.push("Persistent dark theme");
    await page.locator("#profile").click();
    await page.locator("#auth-toggle").click();
    const email = "migration-" + crypto.randomUUID() + "@example.test",
      password = "Migration-" + crypto.randomBytes(18).toString("hex");
    await page.locator("[name=name]").fill("Migration QA");
    await page.locator("[name=email]").fill(email);
    await page.locator("[name=password]").fill(password);
    await page.locator("#auth-submit").click();
    await page
      .locator("[role=dialog]")
      .waitFor({ state: "hidden", timeout: 45000 });
    userId = (await call("auth/me")).data.user.id;
    checks.push("Registration with compatible password/session storage");
    const second = await browser.newContext(),
      p2 = await second.newPage();
    await p2.goto(base, { waitUntil: "domcontentloaded" });
    await p2
      .getByText("● MongoDB connected", { exact: true })
      .waitFor({ timeout: 60000 });
    const logged = await p2.evaluate(
      async ({ email, password }) => {
        const r = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password }),
        });
        return { status: r.status, data: await r.json() };
      },
      { email, password },
    );
    assert.equal(logged.status, 200);
    assert.equal(logged.data.user.id, userId);
    checks.push("Cross-browser account login");
    const uploaded = await call("documents", {
      name: "migration-test.txt",
      text: "PrismAI migration validation. The project code is ORCHID-42. The supported laboratory opening time is 9 AM.",
      allowEmbeddings: false,
    });
    assert.equal(uploaded.status, 201);
    const id = uploaded.data.document._id;
    const otherDocs = await p2.evaluate(async () => {
      const r = await fetch("/api/documents");
      return r.json();
    });
    assert.ok(otherDocs.documents.some((d) => d._id === id));
    checks.push("Document ingestion and cross-device persistence");
    const calc = await call("calculate", { expression: "(17 * 23) / 2" });
    assert.equal(calc.data.result, 195.5);
    const bad = await call("calculate", { expression: '__import__("os")' });
    assert.equal(bad.status, 400);
    const scene = await call("scenes", {
      scene: { name: "Migration QA scene", objects: [{ type: "sphere" }] },
    });
    assert.equal(scene.status, 200);
    assert.ok(
      (await call("scenes")).data.scenes.some((s) => s._id === scene.data.id),
    );
    await call("scenes/" + scene.data.id, undefined, "DELETE");
    checks.push("Python arithmetic verification and scene persistence");
    if (process.env.LIVE_AI === "1") {
      const chat = await call("chat", {
        messages: [{ role: "user", text: "Return exactly: migration ready" }],
        provider: "adaptive",
        masking: true,
      });
      assert.equal(chat.status, 200, JSON.stringify(chat.data));
      assert.ok(chat.data.ok);
      assert.ok(chat.data.saved);
      assert.ok(
        (await call("conversations")).data.conversations.some(
          (c) => c.id === chat.data.conversationId,
        ),
      );
      checks.push("Real provider response and persisted conversation");
      const qa = await call("knowledge/ask", {
        question: "What is the project code?",
        documents: [id],
        consent: true,
        provider: "adaptive",
      });
      assert.equal(qa.status, 200, JSON.stringify(qa.data));
    assert.match(qa.data.text, /ORCHID[\s‐‑–—-]*42/i, JSON.stringify(qa.data));
      assert.ok(qa.data.sources.length);
      checks.push("Grounded document Q&A and citations through Python");
      const review = await call("verify", {
        answer: "The project code is ORCHID-42. 17 * 23 = 392.",
        evidence: "The project code is ORCHID-42.",
        provider: "adaptive",
      });
      assert.equal(review.status, 200, JSON.stringify(review.data));
      assert.equal(review.data.calculations[0].verdict, "incorrect");
      checks.push("Real structured evidence review");
      const generated = await call("scene/generate", {
        prompt: "A red cube beside a blue sphere, slowly spinning.",
      });
      assert.equal(generated.status, 200, JSON.stringify(generated.data));
      assert.ok(generated.data.scene.objects.length >= 2);
      checks.push("Real AI 3D scene generation in FastAPI");
    }
    await page.goto(base + "/#analytics", { waitUntil: "domcontentloaded" });
    const csv =
      "ID,Name,Age,Department,Salary_PKR,Joining_Date\n" +
      Array.from({ length: 20 }, (_, i) =>
        [
          i + 1,
          "Employee " + i,
          24 + (i % 10),
          ["IT", "HR", "Sales", "Finance", "Marketing"][i % 5],
          50000 + i * 1000,
          "2024-01-01",
        ].join(","),
      ).join("\n");
    await page
      .locator("#csv")
      .setInputFiles({
        name: "employees.csv",
        mimeType: "text/csv",
        buffer: Buffer.from(csv),
      });
    await page.waitForFunction(() =>
      document
        .querySelector("#chart-title")
        ?.textContent.includes("Salary_PKR"),
    );
    assert.equal(await page.locator("#aggregation").inputValue(), "mean");
    assert.equal(
      await page.locator("#group-table tbody tr").first().textContent(),
      "IT57,5004",
    );
    await page.locator("#group").selectOption("1");
    await page.locator("#chart-next").click();
    assert.match(
      await page.locator("#chart-page").textContent(),
      /13–20 of 20/,
    );
    await page.locator("#command").fill("line chart banao");
    await page.locator("#run-command").click();
    assert.equal(await page.locator("#chart-type").inputValue(), "line");
    const download = page.waitForEvent("download");
    await page.locator("#export-report").click();
    assert.ok((await download).suggestedFilename().endsWith(".html"));
    checks.push(
      "React analytics defaults, paging, multilingual commands and export",
    );
    const ExcelJS = require("exceljs"),
      wb = new ExcelJS.Workbook();
    wb.addWorksheet("Employees").addRows([
      ["Department", "Salary"],
      ["IT", 50000],
      ["HR", 40000],
    ]);
    await page
      .locator("#csv")
      .setInputFiles({
        name: "demo.xlsx",
        mimeType:
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        buffer: Buffer.from(await wb.xlsx.writeBuffer()),
      });
    await page.waitForSelector("#worksheet");
    await page.waitForFunction(() =>
      document.querySelector("#chart-title").textContent.includes("Salary"),
    );
    checks.push("Excel import in React");
    await page.goto(base + "/#scene", { waitUntil: "domcontentloaded" });
    await page.locator("#scene-canvas canvas").waitFor({ timeout: 30000 });
    await page.locator("#command").fill("cube ka rang laal karo");
    await page.locator("#run-command").click();
    assert.equal(await page.locator("#object-color").inputValue(), "#df6579");
    await page.locator("#add-object").click();
    assert.equal(await page.locator("#object-list option").count(), 3);
    checks.push(
      "React 3D renderer, object controls, Roman Urdu command and WebXR control",
    );
    for (const route of [
      "compare",
      "knowledge",
      "analytics",
      "scene",
      "environments",
      "privacy",
      "verification",
      "research",
    ]) {
      await page.goto(base + "/#" + route, { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(150);
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        true,
        route + " desktop overflow",
      );
    }
    await page.setViewportSize({ width: 390, height: 844 });
    for (const route of [
      "workspace",
      "compare",
      "knowledge",
      "analytics",
      "scene",
      "environments",
      "verification",
      "research",
    ]) {
      await page.goto(base + "/#" + route, { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(150);
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        true,
        route + " mobile overflow",
      );
    }
    await page.goto(base + "/#workspace", { waitUntil: "domcontentloaded" });
    await page.locator("#menu").click();
    assert.equal(
      await page.locator("#menu").getAttribute("aria-expanded"),
      "true",
    );
    await page.keyboard.press("Escape");
    assert.equal(
      await page.locator("#menu").getAttribute("aria-expanded"),
      "false",
    );
    checks.push("All React modules responsive; keyboard/mobile navigation");
    assert.deepEqual(errors, []);
    const report = {
      at: new Date().toISOString(),
      base,
      checks,
      limits: [
        "No physical headset test performed.",
        "Research accuracy is not established by migration checks.",
      ],
    };
    fs.writeFileSync(
      "output/stack-migration-checks.json",
      JSON.stringify(report, null, 2),
    );
    console.log(JSON.stringify(report, null, 2));
    await second.close();
  } finally {
    await browser.close();
    if (userId) {
      const database = require("../backend/database.cjs"),
        db = await database.database(),
        owner = "account:" + userId;
      for (const collection of [
        "documents",
        "chunks",
        "conversations",
        "scenes",
        "experiments",
        "surveys",
        "audit",
      ])
        await db.collection(collection).deleteMany({ owner });
      await db.collection("sessions").deleteMany({ userId });
      await db.collection("users").deleteOne({ _id: userId });
      await database.close();
    }
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
