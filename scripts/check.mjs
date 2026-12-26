// Signed-out browser check. Usage: node scripts/check.mjs https://address [all|pages|claims] [1280|360]
import { chromium } from 'playwright-core';

const part = process.argv[3] ?? 'all';
const WIDTHS = process.argv[4] ? [Number(process.argv[4])] : [1280, 360];
const base = (process.argv[2] ?? 'http://localhost:4173').replace(/\/$/, '');
const HEADINGS = {
  '/': 'Never lose a bid to one missing paper', '/app': 'Bid dashboard', '/app/tenders': 'Tenders and requirements', '/app/drafts': 'Proposal drafts',
  '/app/analyse': 'Analyse a message', '/app/readiness': 'Readiness and tracker', '/app/approvals': 'Approvals by a person', '/features': 'Feature claims',
  '/demo-user': 'Try as a sample user', '/demo-admin': 'Try as a sample admin', '/admin': 'Admin control', '/data': 'Data and privacy', '/security': 'Security and roles',
  '/architecture': 'Architecture and agents', '/audit': 'Audit and quality', '/docs': 'User guide and FAQ', '/presentation': 'Product presentation', '/pitchdeck': 'Pitch deck and launch kit',
};
let browser;
for (const channel of ['msedge', 'chrome']) { try { browser = await chromium.launch({ channel }); break; } catch { /* try the next one */ } }
if (!browser) { console.error('No installed browser found'); process.exit(1); }

const failures = [];
let pages = 0, claims = 0;
async function visit(path, width, fn) {
  const ctx = await browser.newContext({ viewport: { width, height: 800 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  const name = `${path} at ${width}px`;
  let ok = false;
  try {
    await page.goto(base + path, { waitUntil: 'load', timeout: 45000 });
    await page.locator('main h1').waitFor({ timeout: 15000 });
    await fn(page);
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (wide > 0) failures.push(`${name}: scrolls sideways by ${wide}px`);
    if (errors.length) failures.push(`${name}: ${errors[0]}`);
    ok = wide <= 0 && errors.length === 0;
    if (ok && fn.isPage) pages++;
  } catch (e) { failures.push(`${name}: ${String(e.message).split('\n')[0]}`); }
  await ctx.close();
  return ok;
}
const need = (text, parts) => { for (const p of parts) if (!text.includes(p)) throw new Error(`"${p}" not found`); };

const jobs = [], claimJobs = [];
for (const width of WIDTHS) for (const [path, h1] of Object.entries(HEADINGS)) jobs.push(() => visit(path, width, Object.assign(async (page) => {
  const got = await page.locator('main h1').innerText();
  if (got !== h1) throw new Error(`heading is "${got}"`);
  if ((await page.locator('main').innerText()).length < 200) throw new Error('under 200 characters');
}, { isPage: true })));

const main = (p) => p.locator('main');
const link = (p, label, name) => p.getByRole('navigation', { name: label }).getByRole('link', { name, exact: true }).click();
const CLAIMS = {
  F1: ['/app/tenders?id=TND-001', async (p) => {
    await p.getByRole('button', { name: 'Extract requirements' }).click();
    const rows = await p.getByRole('region', { name: 'Compliance matrix' }).locator('tbody tr').count();
    if (rows !== 8) throw new Error(`${rows} rows`);
  }],
  F2: ['/app/drafts?id=TND-001', async (p) => {
    await p.getByRole('button', { name: 'Generate draft' }).click();
    if (await p.getByTestId('section').count() !== 5) throw new Error('not 5 sections');
    need((await p.locator('textarea').evaluateAll((x) => x.map((y) => y.value))).join(' '), ['[Information needed]', 'EV-06']);
  }],
  F3: ['/app/analyse', async (p) => {
    await p.getByLabel('Sample message').selectOption('MSG-2');
    await main(p).getByRole('button', { name: 'Analyse' }).click();
    need(await p.getByTestId('result').innerText(), ['Not ready', 'R2', 'R5', 'R6', '0.86', 'BDT 100,000', 'Expired']);
  }],
  F4: ['/app/readiness?id=TND-002', async (p) => {
    await p.getByRole('button', { name: 'Calculate' }).click();
    need(await p.getByTestId('score').innerText(), ['74%', 'Not ready', '40 + 18 + 16', 'Internal cut-off', 'Drafting']);
  }],
  F5: ['/app/approvals', async (p) => {
    await p.getByTestId('approval').first().getByRole('button').first().click();
    await p.getByRole('button', { name: 'Approve', exact: true }).click();
    need(await main(p).innerText(), ['Approved']);
    await link(p, 'All pages', 'Audit');
    need(await p.getByRole('region', { name: 'Activity log' }).innerText(), ['Approve', 'APR-1']);
  }],
  F6: ['/app', async (p) => {
    await p.getByRole('button', { name: 'Switch to Bangla' }).click();
    need(await p.locator('body').innerText(), ['বিড ড্যাশবোর্ড', 'দরপত্র', 'খসড়া চলছে']);
  }],
  F7: ['/audit?tab=tests', async (p) => {
    await p.getByRole('button', { name: 'Run tests' }).click();
    need(await main(p).innerText(), ['Total: 12 of 12 passed', '4 of 4 pairs match']);
  }],
  F8: ['/admin', async (p) => {
    await p.getByLabel(/Approval threshold/).fill('0.9');
    await p.getByRole('button', { name: 'Save', exact: true }).click();
    need(await main(p).getByRole('status').innerText(), ['Saved']);
    await p.goto(base + '/app/analyse?sample=MSG-2');
    await main(p).getByRole('button', { name: 'Analyse' }).click();
    need(await p.getByTestId('result').innerText(), ['threshold 0.9']);
    await link(p, 'All pages', 'Audit');
    need(await p.getByRole('region', { name: 'Activity log' }).innerText(), ['Change settings']);
  }],
};
for (const width of WIDTHS) for (const [id, [path, fn]] of Object.entries(CLAIMS)) claimJobs.push(async () => {
  const ok = await visit(path, width, fn);
  if (ok) claims++;
  console.log(`${id} at ${width}px: ${ok ? 'pass' : 'FAIL'}`);
});
const queue = [...(part === 'claims' ? [] : jobs), ...(part === 'pages' ? [] : claimJobs)];
const total = [part === 'claims' ? 0 : jobs.length, part === 'pages' ? 0 : claimJobs.length];
// Every job has its own signed-out context, so four can run at once.
await Promise.all([0, 1, 2, 3].map(async () => { while (queue.length) await queue.shift()(); }));
await browser.close();
console.log(`${pages} of ${total[0]} page views and ${claims} of ${total[1]} claim checks passed at ${base}`);
if (failures.length) { console.log(failures.join('\n')); process.exit(1); }
