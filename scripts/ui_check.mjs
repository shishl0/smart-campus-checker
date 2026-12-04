// Real-Chrome check of the page against the case table (tests/testcases.json, written from docs/contract.md).
// It types into the REAL page, presses the button and compares the visible answer with the expected one.
//   npm run dev                    (in one terminal: http://localhost:5174)
//   npm run ui-check               (both widths: 1100 px and 390 px)
//   node scripts/ui_check.mjs --width 390 --only T5,T8 --shots out/
// Options: --width N  --only T1,T2  --shots DIR  --json FILE      Env: APP_URL, CHROME_PATH
import puppeteer from 'puppeteer-core';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const opt = (name, dflt) => { const i = process.argv.indexOf('--' + name); return i > -1 ? process.argv[i + 1] : dflt; };
const URL_ = process.env.APP_URL ?? 'http://localhost:5174/';
const CHROME = process.env.CHROME_PATH ?? { darwin: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', win32: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', linux: '/usr/bin/google-chrome' }[process.platform];
const widths = opt('width', null) ? [Number(opt('width'))] : [1100, 390];
const only = opt('only', null);
const shotsDir = opt('shots', null);
const jsonOut = opt('json', null);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const tests = JSON.parse(readFileSync(new URL('../tests/testcases.json', import.meta.url), 'utf8'));
const all = [...tests.required, ...tests.extra];

// select() + Backspace really empties a field (a triple click sent as one event does not select the text)
async function clearAndType(page, selector, text) {
  await page.click(selector);
  await page.$eval(selector, (el) => el.select());
  await page.keyboard.press('Backspace');
  if (text !== '') await page.type(selector, text);
}
const readAnswer = (page) => page.evaluate(() => {
  const r = document.querySelector('#result');
  return r ? {
    available: r.getAttribute('data-available') === 'true',
    code: r.getAttribute('data-code'),
    kind: (r.querySelector('.verdict')?.textContent ?? '').trim(),
    message: (r.querySelector('.reason')?.textContent ?? '').trim(),
  } : null;
});
const bookings = (page) => page.$$eval('#booking-list li', (items) => items.map((li) => li.textContent.trim()));
async function runOne(page, input) {
  const now = await page.$eval('#blocked-toggle', (el) => el.checked);
  if (now !== input.blocked) await page.click('#blocked-toggle');
  await clearAndType(page, '#start', input.start);
  await clearAndType(page, '#duration', input.duration);
  await page.click('#check-btn');
  for (let i = 0; i < 40; i++) { const a = await readAnswer(page); if (a && a.code) return a; await sleep(100); }
  return null;
}
// Issue #1: the live hint under the fields must show the same text as the result box (empty form: the rules text, not checked here)
const HINT_VALID = 'Times look valid. Press "Check availability".';
const readHint = (page) => page.$eval('#hint', (el) => el.textContent.trim());
const same = (a, b) => a && a.available === b.available && a.code === b.code && a.kind === b.kind && a.message === b.message;

const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new' });
let failed = false;
const report = [];
for (const width of widths) {
  const mobile = width < 600;
  const results = [];
  for (const t of all) {
    if (only && !only.split(',').includes(t.id)) continue;
    const page = await browser.newPage();
    await page.setViewport({ width, height: mobile ? 844 : 800, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile });
    await page.goto(URL_, { waitUntil: 'networkidle0' });
    let ok = false, note = '', observed = null;
    try {
      if (t.type === 'state') { // bookings unchanged after running the listed steps in one page
        const before = await bookings(page);
        const codes = [];
        for (const id of t.steps) codes.push((await runOne(page, all.find((x) => x.id === id).input))?.code);
        const want = t.steps.map((id) => all.find((x) => x.id === id).expected.code);
        const after = await bookings(page);
        observed = { before, after, codes };
        ok = JSON.stringify(codes) === JSON.stringify(want) && JSON.stringify(before) === JSON.stringify(t.expected.bookings) && JSON.stringify(after) === JSON.stringify(t.expected.bookings);
      } else {
        observed = await runOne(page, t.input);
        ok = same(observed, t.expected);
        if (!ok) note = ' observed ' + JSON.stringify(observed) + ' | expected ' + JSON.stringify(t.expected);
        if (t.input.start.trim() !== '' || t.input.duration.trim() !== '') {
          const hint = await readHint(page);
          const wantHint = t.expected.available ? HINT_VALID : t.expected.message;
          if (hint !== wantHint) { ok = false; note += ' [live hint ' + JSON.stringify(hint) + ' != ' + JSON.stringify(wantHint) + ']'; }
        }
      }
      if (await page.evaluate(() => window.__xss !== undefined || document.querySelectorAll('#result img, #result script, #result iframe').length > 0)) { ok = false; note += ' [markup became live]'; }
      if (await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1)) { ok = false; note += ' [horizontal scroll]'; }
      if (shotsDir && /^T\d/.test(t.id)) { mkdirSync(shotsDir, { recursive: true }); await page.screenshot({ path: path.join(shotsDir, `${t.id}_${width}.png`), fullPage: true }); }
    } catch (e) { note = ' ERROR ' + e.message; }
    results.push({ id: t.id, description: t.description, ok, observed, note });
    console.log(`${ok ? 'PASS' : 'FAIL'} ${String(width).padStart(4)}px ${t.id.padEnd(4)} ${t.description}${note}`);
    await page.close();
  }
  const n = results.filter((r) => r.ok).length;
  console.log(`ui-check ${width}px: ${n} of ${results.length} passed\n`);
  if (n !== results.length) failed = true;
  report.push({ width, results });
}
await browser.close();
if (jsonOut) writeFileSync(jsonOut, JSON.stringify(report, null, 1));
process.exit(failed ? 1 : 0);
