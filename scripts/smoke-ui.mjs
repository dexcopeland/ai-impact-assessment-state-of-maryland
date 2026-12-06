import { createRequire } from "node:module";
import puppeteer from "puppeteer-core";
import { unzipSync } from "fflate";
import { mkdir, readdir, readFile, stat } from "node:fs/promises";

const require = createRequire(import.meta.url);
const axePath = require.resolve("axe-core/axe.min.js");

const base = process.env.AIA_URL ?? "http://127.0.0.1:4173";
const outDir = process.env.AIA_SHOTS ?? "/tmp/aia-smoke";
await mkdir(outDir, { recursive: true });

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME ?? "/usr/bin/google-chrome-stable",
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 900 });
const client = await page.createCDPSession();
await client.send("Page.setDownloadBehavior", { behavior: "allow", downloadPath: outDir });
const failures = [];

const startedAt = Date.now();

/** A file this run saved. Older files from an earlier run do not count. */
async function downloaded(pattern, timeout = 20000) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    for (const name of await readdir(outDir)) {
      if (!pattern.test(name)) continue;
      const path = `${outDir}/${name}`;
      if ((await stat(path)).mtimeMs >= startedAt) return path;
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  return null;
}
page.on("pageerror", (error) => failures.push(String(error)));
page.on("requestfailed", (request) => failures.push(`request failed ${request.url()}`));
page.on("response", (response) => {
  if (response.status() >= 400 && !response.url().endsWith("/favicon.ico"))
    failures.push(`HTTP ${response.status()} ${response.url()}`);
});

const banner = "Agency draft — not approval. Send DoIT the signed Executive Summary.";

async function axeSerious(label) {
  await page.addScriptTag({ path: axePath });
  const violations = await page.evaluate(async () => {
    const results = await window.axe.run(document, { resultTypes: ["violations"] });
    return results.violations
      .filter((violation) => violation.impact === "serious" || violation.impact === "critical")
      .map(
        (violation) =>
          `${violation.impact} ${violation.id}: ${violation.help} (${violation.nodes.length})`,
      );
  });
  for (const violation of violations) failures.push(`${label}: ${violation}`);
}

async function axeBoth(label) {
  await page.setViewport({ width: 1280, height: 900 });
  await axeSerious(`${label} desktop`);
  await page.setViewport({ width: 390, height: 800 });
  await axeSerious(`${label} narrow`);
  await page.setViewport({ width: 1280, height: 900 });
}

await page.goto(base, { waitUntil: "networkidle0" });
await page.waitForSelector("#section-heading");
await axeBoth("landing");
const title = await page.title();
const homeText = await page.$eval("body", (node) => node.innerText);
if (!homeText.includes(banner)) failures.push("Home banner missing.");
if (!homeText.includes("Maryland Algorithmic Impact Assessment"))
  failures.push("Landing page is missing the tool name.");
if (!homeText.includes("How it works")) failures.push("Landing page is missing How it works.");
if (homeText.includes("Draft for DoIT AI Governance review."))
  failures.push("Old DoIT-review framing is still on the home screen.");
if (!title.includes("Algorithmic Impact Assessment")) failures.push(`Unexpected title: ${title}`);
if (!(await page.$("#download-guide-pdf")))
  failures.push("Landing page is missing Download guide (PDF).");
await page.screenshot({ path: `${outDir}/01-home.png` });
await page.click("#read-guide");
await page.waitForFunction(() => location.hash === "#/guide");
await page.waitForSelector("#guide-toc");
const guideTitle = await page.$eval("#section-heading", (node) => node.textContent ?? "");
if (guideTitle !== "How to Use This Tool") failures.push(`Guide title is ${guideTitle}.`);
const tocLinks = await page.$$eval("#guide-toc a", (nodes) =>
  nodes.map((node) => node.getAttribute("href") ?? ""),
);
if (tocLinks.length < 10) failures.push(`Guide contents has ${tocLinks.length} links.`);
const missingTargets = await page.evaluate(
  (hrefs) => hrefs.filter((href) => !document.getElementById(href.slice(1))),
  tocLinks,
);
if (missingTargets.length) failures.push(`Guide contents targets missing: ${missingTargets}`);
await page.screenshot({ path: `${outDir}/07-guide.png` });
await page.click('#guide-toc a[href="#guide-prohibited-uses"]');
await page
  .waitForFunction(() => document.activeElement?.id === "guide-prohibited-uses", {
    timeout: 5000,
  })
  .catch(() => failures.push("Guide contents link did not move focus to its section."));
const tocLanding = await page.evaluate(() => ({
  hash: location.hash,
  top: document.getElementById("guide-prohibited-uses")?.getBoundingClientRect().top ?? -1,
  header: document.getElementById("site-header")?.getBoundingClientRect().bottom ?? 0,
}));
if (tocLanding.hash !== "#/guide")
  failures.push(`Guide contents changed the hash: ${tocLanding.hash}`);
if (tocLanding.top < tocLanding.header - 1)
  failures.push("Guide section heading is hidden under the sticky header.");
await page.click("#download-guide-pdf");
await page
  .waitForFunction(
    () =>
      (document.querySelector("#guide-pdf-status")?.textContent ?? "").includes(
        "Guide downloaded as a PDF.",
      ),
    { timeout: 30000 },
  )
  .catch(() => failures.push("Guide PDF download did not confirm."));
const guidePdf = await downloaded(/^Maryland-AIA-How-to-Use-This-Tool\.pdf$/);
if (!guidePdf) failures.push("Guide PDF file was not saved.");
else if ((await readFile(guidePdf)).subarray(0, 5).toString() !== "%PDF-")
  failures.push("Guide download is not a PDF.");
await axeBoth("guide");
await page.goBack();
await page.waitForSelector("#start-assessment");
await page.click("#start-assessment");
await page.waitForSelector("#example-select");
const headingOutline = await page.$eval("#section-heading", (node) => {
  if (node instanceof HTMLElement) node.focus();
  return getComputedStyle(node).outlineStyle;
});
if (headingOutline !== "none") failures.push(`Page heading outline is ${headingOutline}.`);
await axeBoth("start");

const sticky = await page.$eval("#site-header", (node) => getComputedStyle(node).position);
if (sticky !== "sticky") failures.push(`Header is ${sticky}, expected sticky.`);
const saveCount = await page.$$eval("#save-draft", (nodes) => nodes.length);
if (saveCount !== 1) failures.push(`Expected one Save draft button, found ${saveCount}.`);
const saveInRail = await page.$eval("#save-draft", (node) =>
  Boolean(node.closest("#progress-rail")),
);
if (!saveInRail) failures.push("Save draft is not at the bottom of the progress rail.");
const zipInRail = await page.$eval("#download-zip", (node) => {
  const rail = node.closest("#progress-rail");
  if (!rail) return false;
  const actions = rail.lastElementChild;
  return (
    actions instanceof HTMLElement &&
    actions.contains(node) &&
    actions.contains(rail.querySelector("#save-draft"))
  );
});
if (!zipInRail) failures.push("Save and zip are not together at the bottom of the progress rail.");

await page.click("#example-select");
await page.waitForSelector("[data-slot='select-item']");
const exampleLabels = await page.$$eval("[data-slot='select-item']", (nodes) =>
  nodes.map((node) => node.textContent ?? ""),
);
if (exampleLabels.length !== 4)
  failures.push(`Expected 4 examples, found ${exampleLabels.length}.`);
if (exampleLabels.some((label) => /High-risk:|Prohibited:|General Impact Assessment:/.test(label)))
  failures.push(`Example menu still labels a path: ${exampleLabels.join(" | ")}`);
for (const expected of ["Amazon Bedrock", "interview"])
  if (!exampleLabels.some((label) => label.includes(expected)))
    failures.push(`Example menu is missing the ${expected} example.`);
await page.screenshot({ path: `${outDir}/02-example-picker.png` });
await page.click("[data-slot='select-item']::-p-text(Call-center call summarizer)");
await page.waitForFunction(() => {
  const button = document.querySelector("#load-example");
  return button instanceof HTMLButtonElement && !button.disabled;
});
const blurb = await page.$eval("#example-description", (node) => node.textContent);
if (!blurb?.includes("drafts a summary of each call") || !blurb.endsWith("Readiness: Ready."))
  failures.push(`Example description missing: ${blurb}`);
const selectedLook = await page.$eval("#example-select", (node) => {
  const style = getComputedStyle(node);
  return { text: node.textContent ?? "", color: style.color, background: style.backgroundColor };
});
if (!selectedLook.text.includes("Call-center call summarizer"))
  failures.push(`Closed select text: ${selectedLook.text}`);
if (selectedLook.color === selectedLook.background)
  failures.push("Selected example text matches its background.");
await page.click("#load-example");
await page.waitForSelector("#section-heading");
const section = await page.$eval("#section-heading", (node) => node.textContent);
if (!section?.includes("High-risk intake")) failures.push(`Unexpected section: ${section}`);

const agencyLoaded = await page.evaluate(() =>
  (localStorage.getItem("md-aia-draft-v1") ?? "").includes("fictional"),
);
if (!agencyLoaded) failures.push("Example agency was not loaded.");
if (await page.$("#assessment-path, #rail-assessment-path"))
  failures.push("The form still shows a path note.");
if ((await page.$eval("#main", (node) => node.innerText)).includes("Path:"))
  failures.push("The form still names a path.");
if (!(await page.$("#q1_intake"))) failures.push("The form hid the ServiceNow request number.");
const ritmValue = await page.$eval("#q1_intake", (node) => node.value);
if (!/^RITM\d{7,}$/.test(ritmValue)) failures.push(`Example RITM is missing: ${ritmValue}`);
await page.click("#go-guide");
await page.waitForFunction(() => location.hash === "#/guide");
await page.goBack();
await page.waitForFunction(
  (expected) => {
    const field = document.querySelector("#q1_intake");
    return field instanceof HTMLInputElement && field.value === expected;
  },
  {},
  ritmValue,
);
const highRail = await page.$eval("#progress-rail", (node) => node.innerText);
if (!highRail.includes("Status")) failures.push("Rail is missing the status section.");
const railProgress = await page.$eval(
  "#progress-rail",
  (node) => node.querySelector("[role='progressbar']") !== null,
);
if (!railProgress) failures.push("Progress is not in the left rail.");
const stepVisible = await page.evaluate(() => {
  const nav = document.querySelector("[aria-label='Sections']");
  const current = nav?.querySelector("[aria-current='step']");
  if (!(nav instanceof HTMLElement) || !(current instanceof HTMLElement)) return false;
  const navBox = nav.getBoundingClientRect();
  const box = current.getBoundingClientRect();
  return (
    box.top >= navBox.top - 1 &&
    box.bottom <= navBox.bottom + 1 &&
    box.left >= navBox.left - 1 &&
    box.right <= navBox.right + 1 &&
    (current.textContent ?? "").includes("High-risk intake")
  );
});
if (!stepVisible) failures.push("Current section step is clipped in the progress rail.");
const questionCards = await page.$$eval("[data-question]", (nodes) => nodes.length);
if (questionCards < 2) failures.push(`Expected question cards, found ${questionCards}.`);
const widened = await page.$eval(
  "#assessment-column",
  (node) => Number.parseFloat(getComputedStyle(node).maxWidth) > 52 * 16,
);
if (!widened) failures.push("Main column is still the narrow 52rem measure.");
await page.screenshot({ path: `${outDir}/02-example-section.png` });

await page.click('button[aria-current="step"]');
const stored = await page.evaluate(() => localStorage.getItem("md-aia-draft-v1") ?? "");
if (!stored.includes("fictional"))
  failures.push("Section navigation did not keep the saved draft.");
const focused = await page.evaluate(
  () => document.activeElement?.id || document.activeElement?.textContent || "",
);
await page.keyboard.press("Tab");
const afterTab = await page.evaluate(() => document.activeElement?.tagName);
if (!afterTab) failures.push("Tab did not move focus.");

const attest = await page.$("button::-p-text(Attestation)");
if (!attest) failures.push("Attestation step missing.");
await attest?.click();
await page.waitForFunction(() =>
  document.querySelector("#section-heading")?.textContent?.includes("Attestation"),
);
const confirmed = await page.$eval("#q25_confirm-confirm", (node) =>
  node instanceof HTMLInputElement ? node.checked : node.getAttribute("aria-checked") === "true",
);
if (!confirmed) failures.push("Example Q25 was not confirmed.");

await page.click("button::-p-text(Review and create draft)");
await page.waitForSelector("#report");
const reportText = await page.$eval("#report", (node) => node.innerText);
if (!reportText.includes("Call Summary Assistant (fictional)"))
  failures.push("Report title missing the example system.");
if (!reportText.includes(ritmValue))
  failures.push(`Report is missing the ServiceNow request number ${ritmValue}.`);
if (!reportText.includes(banner)) failures.push("Draft banner missing.");
if (reportText.includes("Draft for DoIT AI Governance review."))
  failures.push("Old DoIT-review banner is still in the report.");
if (/Bottom line up front|The path is|single most important reason/.test(reportText))
  failures.push("Report still has the old bottom line up front.");
if (
  !reportText.includes(
    "Status: Ready. The coded safeguards are in place, but this is not an authorization to deploy.",
  )
)
  failures.push("Summary does not give the Ready status.");
const summaryFirst = await page.$eval("#report", (node) => {
  const heading = node.querySelector("h2");
  return heading?.textContent?.trim() === "Summary" && heading.id === "sec_summary";
});
if (!summaryFirst) failures.push("Summary is not the first section of the Executive Summary.");
if (!reportText.includes("Next steps")) failures.push("Next steps section missing.");
if (reportText.includes("Red flag")) failures.push("A red flag shows with no prohibited use.");
if (!reportText.includes("Benefits or public services"))
  failures.push("Report does not name the benefits area.");
if (!reportText.includes("Credited (SOC 2"))
  failures.push("Vendor report does not credit the named certification.");
if (!reportText.includes("will provide them to DoIT on request"))
  failures.push("Vendor report does not say certification results are available to DoIT.");
if (/attachment/i.test(reportText)) failures.push("Report still mentions an attachment.");
if (!reportText.includes("Capabilities:"))
  failures.push("Executive summary is missing capabilities.");
if (!reportText.includes("Inventory under SF&P § 3.5-803(b)"))
  failures.push("Inventory table heading missing.");
if (!reportText.includes("Keep the full report package in the agency's records."))
  failures.push("Executive purpose paragraph missing.");
if (!reportText.includes("1 July 2027")) failures.push("Deadline missing from the example report.");
if (!reportText.includes("Jordan Hale"))
  failures.push("Agency Lead name is missing from the report.");
if (!reportText.includes("jordan.hale@example.gov"))
  failures.push("Agency Lead email is missing from the report.");
if (reportText.toLowerCase().includes("quietly")) failures.push("Banned word in the report.");
await page.screenshot({ path: `${outDir}/03-report.png`, fullPage: false });
await axeSerious("report");

await page.setViewport({ width: 390, height: 800 });
await page.screenshot({ path: `${outDir}/04-report-mobile.png` });
await axeSerious("report narrow");

await page.click("button::-p-text(Download report package (.zip))");
await page
  .waitForFunction(() => document.body.innerText.includes("Report package downloaded"), {
    timeout: 20000,
  })
  .catch(() => {
    failures.push("Report package download did not confirm.");
  });
const zipPath = await downloaded(/-report-package\.zip$/);
if (!zipPath) failures.push("Report package zip was not saved.");
else {
  const entries = Object.keys(unzipSync(new Uint8Array(await readFile(zipPath))));
  if (!entries.some((name) => name.endsWith("-0-What-to-Do-Next.pdf")))
    failures.push(`Report package is missing What to Do Next: ${entries.join(", ")}`);
  if (entries.length !== 9)
    failures.push(`Report package has ${entries.length} files, expected 9.`);
}

await page.setViewport({ width: 1280, height: 900 });
await page.click("button::-p-text(Vendor certifications)");
await page.waitForFunction(() =>
  document.querySelector("#section-heading")?.textContent?.includes("Vendor certifications"),
);
const vendorData = await page.$eval("#main", (node) => node.innerText);
if (!vendorData.includes("Certifications the vendor has given"))
  failures.push("Vendor example is missing the certification question.");
if (!vendorData.includes("within the certification's scope"))
  failures.push("Vendor example is missing the in-scope statement.");
if (!vendorData.includes("provided to DoIT on request"))
  failures.push("Vendor example is missing the certification attestation.");
if (/attachment/i.test(vendorData))
  failures.push("Vendor certification section still asks for an attachment.");
await page.screenshot({ path: `${outDir}/05-vendor-certification.png` });
await axeSerious("form section");

await page.click("#go-home");
await page.waitForSelector("#start-assessment");
await page.click("#start-assessment");
await page.waitForSelector("#example-select");
await page.click("#example-select");
await page.waitForSelector("[data-slot='select-item']");
await page.click("[data-slot='select-item']::-p-text(Fraud-risk flag on unemployment claims)");
await page.waitForFunction(() => {
  const button = document.querySelector("#load-example");
  return button instanceof HTMLButtonElement && !button.disabled;
});
await page.click("#load-example");
await page.waitForFunction(() =>
  document.querySelector("#section-heading")?.textContent?.includes("High-risk intake"),
);
const stateRail = await page.$eval("#progress-rail", (node) => node.innerText);
if (!stateRail.includes("Status")) failures.push("State-built rail is missing Status.");
if (stateRail.includes("Vendor certifications"))
  failures.push("State-built rail shows the certification section.");
if (stateRail.includes("Vendor terms"))
  failures.push("State-built rail shows the vendor-terms section.");
if (await page.$("#q16_assurances"))
  failures.push("State-built assessment shows the certification question.");
if (await page.$("#q16_cert_scope"))
  failures.push("State-built assessment shows the certification scope statement.");
if (await page.$("#q16_cert_attest"))
  failures.push("State-built assessment shows the certification attestation.");
await page.screenshot({ path: `${outDir}/06-state-built-no-cert.png` });

await page.click("#go-home");
await page.waitForSelector("#start-assessment");
await page.click("#start-assessment");
await page.waitForSelector("#example-select");
await page.click("#example-select");
await page.waitForSelector("[data-slot='select-item']");
await page.click("[data-slot='select-item']::-p-text(Job interview recorder and ranker)");
await page.waitForFunction(() => {
  const button = document.querySelector("#load-example");
  return button instanceof HTMLButtonElement && !button.disabled;
});
await page.click("#load-example");
await page.waitForSelector("#section-heading");
await (await page.$("button::-p-text(Attestation)"))?.click();
await page.waitForFunction(() =>
  document.querySelector("#section-heading")?.textContent?.includes("Attestation"),
);
await page.click("button::-p-text(Review and create draft)");
await page.waitForSelector("#report");
const flag = await page.$eval("#report", (node) => {
  const alert = node.querySelector(".r-alert-danger");
  const summary = node.querySelector("#summary");
  return {
    alert: alert?.textContent ?? "",
    beforeSummary: Boolean(
      alert && summary && alert.compareDocumentPosition(summary) & Node.DOCUMENT_POSITION_FOLLOWING,
    ),
    summary: summary?.textContent ?? "",
  };
});
if (!flag.alert.includes("Red flag: prohibited use.") || !flag.alert.includes("emotion analysis"))
  failures.push(`Red flag missing for the prohibited use: ${flag.alert}`);
if (!flag.alert.includes("The agency must stop that use and consult DoIT."))
  failures.push("Red flag does not tell the agency to stop and consult DoIT.");
if (!flag.beforeSummary) failures.push("Red flag does not come before the Summary paragraph.");
if (!flag.summary.startsWith("Status: Not ready."))
  failures.push(`Red-flag summary is not Not ready: ${flag.summary}`);
await page.screenshot({ path: `${outDir}/08-red-flag.png` });
await axeSerious("red-flag report");

// --- Keyboard-only pass: Tab, Enter, and arrow keys only. No mouse. ---
try {
  await page.evaluate(() => localStorage.clear());
  await page.goto(base, { waitUntil: "networkidle0" });

  const activeInfo = () =>
    page.evaluate(() => ({
      id: document.activeElement?.id ?? "",
      text: (document.activeElement?.textContent ?? "").trim(),
    }));

  async function tabUntil(test, label, limit = 90) {
    for (let i = 0; i < limit; i += 1) {
      if (await page.evaluate(test)) return;
      await page.keyboard.press("Tab");
    }
    throw new Error(`did not reach ${label}`);
  }

  await page.keyboard.press("Tab");
  if (!(await activeInfo()).text.includes("Skip to content"))
    failures.push("The first keyboard stop is not the skip link.");
  await page.keyboard.press("Enter");
  const skipLanded = await page
    .waitForFunction(() => document.activeElement?.id === "main", { timeout: 5000 })
    .then(() => true)
    .catch(() => false);
  if (!skipLanded) failures.push("The skip link did not move keyboard focus to #main.");

  await tabUntil(() => document.activeElement?.id === "start-assessment", "Start an assessment");
  await page.keyboard.press("Enter");
  await page.waitForSelector("#example-select");
  await tabUntil(() => document.activeElement?.id === "example-select", "the example select");
  await page.keyboard.press("Enter");
  await page.waitForSelector("[data-slot='select-item']", { timeout: 5000 }).catch(async () => {
    await page.keyboard.press("ArrowDown");
    await page.waitForSelector("[data-slot='select-item']", { timeout: 5000 });
  });
  for (let i = 0; i < 20; i += 1) {
    const highlighted = await page.evaluate(() =>
      Boolean(
        document
          .querySelector("[data-slot='select-item'][data-highlighted]")
          ?.textContent?.includes("Call-center call summarizer"),
      ),
    );
    if (highlighted) break;
    await page.keyboard.press("ArrowDown");
    await new Promise((resolve) => setTimeout(resolve, 60));
  }
  await page.keyboard.press("Enter");
  const backOnTrigger = await page
    .waitForFunction(() => document.activeElement?.id === "example-select", { timeout: 5000 })
    .then(() => true)
    .catch(() => false);
  if (!backOnTrigger)
    failures.push("Selecting an example by keyboard did not return focus to the select.");
  const picked = await page.evaluate(() =>
    Boolean(
      document
        .querySelector("#example-select")
        ?.textContent?.includes("Call-center call summarizer"),
    ),
  );
  if (!picked) failures.push("Keyboard selection did not choose the call summarizer example.");
  await page.keyboard.press("Tab");
  const loadFocused = await page
    .waitForFunction(() => document.activeElement?.id === "load-example", { timeout: 5000 })
    .then(() => true)
    .catch(() => false);
  if (!loadFocused)
    failures.push("Keyboard did not land on Load this example after selecting one.");
  if (loadFocused) {
    await page.keyboard.press("Enter");
    const headingFocused = await page
      .waitForFunction(() => document.activeElement?.id === "section-heading", { timeout: 5000 })
      .then(() => true)
      .catch(() => false);
    if (!headingFocused)
      failures.push("Loading an example by keyboard did not focus the section heading.");
  }

  const stepCount = await page.$$eval("#progress-rail nav li", (nodes) => nodes.length);
  const continueSteps = stepCount - 1; // sections, excluding the draft-report step
  for (let step = 1; step <= continueSteps; step += 1) {
    const last = step === continueSteps;
    await tabUntil(
      () =>
        ["Save and continue", "Review and create draft"].includes(
          (document.activeElement?.textContent ?? "").trim(),
        ),
      `the continue button for step ${step} of ${continueSteps}`,
    );
    await page.keyboard.press("Enter");
    const moved = await page
      .waitForFunction(() => document.activeElement?.id === "section-heading", { timeout: 5000 })
      .then(() => true)
      .catch(() => false);
    if (!moved)
      failures.push(`Focus did not move to the section heading after keyboard step ${step}.`);
    if (last) await page.waitForSelector("#report", { timeout: 10000 });
  }

  await tabUntil(() => document.activeElement?.id === "save-draft", "Save draft in the rail");
  await page.keyboard.press("Enter");
  const savedNote = await page
    .waitForFunction(
      () =>
        [...document.querySelectorAll("#save-status, #header-save-status")].some((node) =>
          (node.textContent ?? "").includes("Draft file downloaded."),
        ),
      { timeout: 10000 },
    )
    .then(() => true)
    .catch(() => false);
  if (!savedNote) failures.push("Keyboard save did not show the draft-downloaded note.");

  await tabUntil(
    () => document.activeElement?.id === "download-zip",
    "the zip download in the rail",
  );
  await page.keyboard.press("Enter");
  const zipNote = await page
    .waitForFunction(
      () =>
        (document.querySelector("#export-status")?.textContent ?? "").includes(
          "Report package downloaded",
        ),
      { timeout: 20000 },
    )
    .then(() => true)
    .catch(() => false);
  if (!zipNote) failures.push("Keyboard zip download did not confirm.");
} catch (error) {
  failures.push(
    `Keyboard-only pass failed: ${error instanceof Error ? error.message : String(error)}`,
  );
}

await browser.close();
if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("Smoke passed.", { section, focused, afterTab });
