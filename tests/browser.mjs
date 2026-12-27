import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || '@playwright/test');
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const baseURL = process.env.DASHBOARD_URL || 'http://127.0.0.1:4186';
const screenshots = new URL('../screenshots/', import.meta.url);
await mkdir(screenshots, { recursive: true });
let checks = 0;
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1100 }, reducedMotion: 'reduce' });
  const errors = []; page.on('pageerror', error => errors.push(error.message));
  await page.goto(baseURL); await page.locator('#forecast-cards .forecast-card').first().waitFor();
  assert.equal(await page.locator('canvas').count(), 3); checks++;
  assert.equal(await page.locator('#actual-table tr').count(), 12); checks++;
  const contrastIssues = await page.evaluate(() => {
    const rgba = value => {
      if (value.startsWith('#')) return [...[1, 3, 5].map(i => parseInt(value.slice(i, i + 2), 16)), 1];
      const channels = value.match(/[\d.]+/g)?.map(Number) || [0, 0, 0];
      return [...channels.slice(0, 3), channels[3] ?? 1];
    };
    const luminance = rgb => rgb.slice(0, 3).map(c => c / 255).map(c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4).reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
    const blend = (front, back) => [...front.slice(0, 3).map((c, i) => c * front[3] + back[i] * (1 - front[3])), 1];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const issues = [];
    while (walker.nextNode()) {
      const node = walker.currentNode, parent = node.parentElement;
      if (!node.textContent.trim() || ['SCRIPT', 'STYLE'].includes(parent.tagName)) continue;
      const rect = parent.getBoundingClientRect(), style = getComputedStyle(parent);
      if (rect.width <= 1 || rect.height <= 1 || style.visibility === 'hidden' || style.opacity === '0') continue;
      const layers = [];
      for (let el = parent; el; el = el.parentElement) {
        const s = getComputedStyle(el);
        const gradient = s.backgroundImage.match(/#[\da-f]{6}/gi);
        const background = gradient ? gradient.map(rgba).sort((a, b) => luminance(b) - luminance(a))[0] : rgba(s.backgroundColor);
        layers.push(background);
        if (background[3] === 1) break;
      }
      let background = [255, 255, 255, 1];
      for (const layer of layers.reverse()) background = blend(layer, background);
      const foreground = blend(rgba(style.color), background);
      const values = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
      const ratio = (values[0] + 0.05) / (values[1] + 0.05);
      const large = parseFloat(style.fontSize) >= 24 || (parseFloat(style.fontSize) >= 18.667 && +style.fontWeight >= 700);
      if (ratio < (large ? 3 : 4.5)) issues.push({ text: node.textContent.trim().slice(0, 70), ratio: +ratio.toFixed(2) });
    }
    return issues;
  });
  assert.deepEqual(contrastIssues, [], 'Visible DOM text should meet WCAG AA contrast'); checks++;
  const baseline = await page.locator('.forecast-number').first().innerText();
  await page.locator('label').filter({ has: page.locator('input[value="optimistic"]') }).click();
  const optimistic = await page.locator('.forecast-number').first().innerText();
  assert.notEqual(optimistic, baseline); assert.ok(Number(optimistic.replaceAll('.', '')) > Number(baseline.replaceAll('.', ''))); checks++;
  await page.locator('#year').selectOption('2011');
  assert.ok((await page.locator('#actual-table tr').first().innerText()).includes('2011'));
  assert.ok(page.url().includes('scenario=optimistic') && page.url().includes('year=2011')); checks++;
  const downloadEvent = page.waitForEvent('download'); await page.locator('#download').click();
  const download = await downloadEvent; assert.equal(download.suggestedFilename(), 'pedalcast-2011-optimistic.csv');
  const csv = await (await download.createReadStream()).toArray();
  const csvText = Buffer.concat(csv).toString('utf8');
  assert.equal(csvText.split('\r\n').length, 16); assert.ok(csvText.includes('proyeksi,2013-01')); checks++;
  await page.reload(); await page.locator('#forecast-cards .forecast-card').first().waitFor();
  assert.equal(await page.locator('#year').inputValue(), '2011');
  assert.equal(await page.locator('input[value="optimistic"]').isChecked(), true); checks++;
  await page.locator('#year').selectOption('2012');
  await page.locator('label').filter({ has: page.locator('input[value="base"]') }).click();
  await page.evaluate(() => window.scrollTo(0, 0));
  for (const [name, width, height] of [['desktop', 1440, 1100], ['mobile', 390, 844], ['360px', 360, 800]]) {
    await page.setViewportSize({ width, height }); await page.waitForTimeout(180);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    assert.equal(overflow, false, `Page overflows at ${width}px`);
    const sizes = await page.locator('canvas').evaluateAll(nodes => nodes.map(n => ({ width: n.getBoundingClientRect().width, height: n.getBoundingClientRect().height })));
    assert.ok(sizes.every(s => s.width > 0 && s.height > 0));
    await page.screenshot({ path: fileURLToPath(new URL(`dashboard-${name}.png`, screenshots)), fullPage: true }); checks++;
  }
  await page.route('**/data/day.csv', route => route.abort());
  await page.reload(); await page.locator('#error:not([hidden])').waitFor();
  await page.unroute('**/data/day.csv'); await page.locator('#retry').click();
  await page.locator('#forecast-cards .forecast-card').first().waitFor(); checks++;
  assert.deepEqual(errors, []); checks++;
  console.log(`${checks} pemeriksaan browser lulus. Screenshot desktop, 390px, dan 360px disimpan.`);
  await page.close();
} finally { await browser.close(); }
