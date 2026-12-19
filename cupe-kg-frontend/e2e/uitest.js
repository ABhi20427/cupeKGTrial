const { chromium } = require('playwright-core');
const OUT = __dirname + '/shots/';
require('fs').mkdirSync(OUT, { recursive: true });

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const ctx = await browser.newContext({
    viewport: { width: 1400, height: 900 },
    geolocation: { latitude: 28.6139, longitude: 77.209 },
    permissions: ['geolocation'],
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(8000);
  page.on('dialog', async d => { console.log('     [dialog] ' + d.message()); await d.dismiss(); });
  const errors = [];
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`[${m.type()}] ` + m.text().slice(0, 250)); });
  page.on('pageerror', e => errors.push('[pageerror] ' + e.message.slice(0, 300)));
  page.on('response', r => { if (r.status() >= 400) errors.push(`[http ${r.status()}] ${r.url()}`); });
  page.on('requestfailed', r => { if (!r.url().includes('tile.openstreetmap')) errors.push(`[reqfail] ${r.url()} ${r.failure()?.errorText}`); });

  let fails = 0;
  const step = async (name, fn) => {
    const before = errors.length;
    try { await fn(); console.log(`OK   ${name}`); }
    catch (e) { fails++; console.log(`FAIL ${name}: ${e.message.split('\n')[0]}`); }
    await page.screenshot({ path: OUT + name + '.png' });
    const newErr = [...new Set(errors.slice(before))];
    if (newErr.length) console.log('     errors:\n       ' + newErr.slice(0, 10).join('\n       '));
  };
  const lum = (c) => { const m = c.match(/\d+/g).map(Number); return (0.299 * m[0] + 0.587 * m[1] + 0.114 * m[2]) / 255; };
  const expect = (cond, msg) => { if (!cond) throw new Error(msg); };
  const closeInfo = async () => { const b = page.locator('.info-panel.open .close-button'); if (await b.count()) { await b.click(); await page.waitForTimeout(600); } };

  await step('01-load', async () => {
    await page.goto('http://localhost:3000', { waitUntil: 'networkidle' });
    await page.waitForSelector('.leaflet-marker-icon', { timeout: 15000 });
    const n = await page.locator('.leaflet-marker-icon').count();
    console.log('     markers:', n); expect(n === 35, 'expected 35 markers');
    expect(await page.locator('.leaflet-tile-loaded').count() > 0, 'no map tiles loaded');
  });

  await step('01b-tokens-light', async () => {
    const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    console.log('     body bg:', bg); expect(bg === 'rgb(250, 247, 242)', 'paper token not applied');
    const fonts = await page.evaluate(async () => { await document.fonts.ready; await document.fonts.load('16px Fraunces'); await document.fonts.load('16px Inter'); return [document.fonts.check('16px Fraunces'), document.fonts.check('16px Inter')]; });
    expect(fonts[0] && fonts[1], `fonts not loaded: ${fonts}`);
  });

  await step('01c-map-style', async () => {
    const f = await page.locator('.leaflet-tile-pane').evaluate(el => getComputedStyle(el).filter);
    console.log('     tile filter:', f); expect(/saturate/.test(f), 'tile filter missing');
    const pin = await page.locator('.site-pin').count();
    expect(pin === 35, `expected 35 .site-pin markers, got ${pin}`);
    expect(await page.locator('.home-btn').isVisible(), 'home button hidden');
  });

  await step('01d-header-style', async () => {
    const bg = await page.locator('button.btn-primary').first().evaluate(el => getComputedStyle(el).backgroundColor);
    console.log('     primary bg:', bg); expect(bg === 'rgb(180, 68, 27)', 'accent not applied to primary button');
    const ff = await page.locator('.logo').first().evaluate(el => getComputedStyle(el).fontFamily);
    expect(/Fraunces/.test(ff), `logo font is ${ff}`);
  });

  await step('02-marker-click', async () => {
    await page.locator('.leaflet-marker-icon').first().click({ force: true });
    await page.waitForSelector('.info-panel.open');
    await page.waitForTimeout(2000);
    const n = await page.locator('.info-panel').count();
    console.log('     info panels:', n, '| title:', await page.locator('.info-panel .location-title').textContent());
    expect(n === 1, 'expected exactly one info panel');
  });

  await step('02b-story-panel', async () => {
    const r = await page.evaluate(() => {
      const p = document.querySelector('.info-panel'), c = document.querySelector('.info-panel .site-cover');
      const t = document.querySelector('.info-panel .location-title');
      return { ph: p.getBoundingClientRect().height, ch: c ? c.getBoundingClientRect().height : 0,
               tf: getComputedStyle(t).fontFamily, cover: c ? c.className : '' };
    });
    console.log('     cover:', r.cover, '| ratio:', (r.ch / r.ph).toFixed(2));
    expect(/Fraunces/.test(r.tf), 'title not in Fraunces');
    expect(r.ch / r.ph >= 0.4, 'cover shorter than 40% of the panel');
    const dc = await page.locator('.info-panel .history-body p').first().evaluate(el => getComputedStyle(el, '::first-letter').float);
    expect(dc === 'left', `drop cap float is ${dc}`);
  });

  await step('02c-cover-credit', async () => {
    // Sourced (Commons) photos must carry their credit line.
    await closeInfo();
    await page.fill('.search-input', 'bodh gaya');
    await page.press('.search-input', 'Enter');
    await page.waitForSelector('.info-panel.open');
    await page.waitForTimeout(1500);
    const credit = page.locator('.info-panel .site-cover__credit');
    expect(await credit.count() === 1, 'sourced photo has no credit line');
    console.log('     credit:', await credit.innerText());
    expect(/^https:\/\/commons\.wikimedia\.org/.test(await credit.getAttribute('href')), 'credit does not link to the source');
    await closeInfo();
    await page.locator('.leaflet-marker-icon').first().dispatchEvent('click');
    await page.waitForSelector('.info-panel.open'); await page.waitForTimeout(1500);
  });

  await step('03-tabs', async () => {
    for (const i of [1, 2, 0]) { await page.locator('.info-panel .tab-button').nth(i).click(); await page.waitForTimeout(400); }
    expect((await page.locator('.info-panel .panel-content').textContent()).length > 100, 'tab content empty');
  });

  await step('04-ask-cultural-ai', async () => {
    await page.locator('.info-panel .ci-trigger-btn').click();
    await page.waitForSelector('.cultural-intelligence-overlay');
    await page.waitForTimeout(2500);
  });

  await step('05-close-ci-while-panel-open', async () => {
    await page.locator('.cultural-intelligence-overlay .close-btn').click();
    await page.waitForTimeout(500);
    expect(await page.locator('.cultural-intelligence-overlay').count() === 0, 'CI still open');
  });

  await step('06-explore-route-from-panel', async () => {
    await page.locator('.info-panel .explore-more-btn').click();
    await page.waitForSelector('.route-preferences-modal');
    await page.locator('.route-preferences-modal .close-btn').click();  // must be clickable (not covered by info panel)
    await page.waitForTimeout(400);
    expect(await page.locator('.route-preferences-modal').count() === 0, 'route modal did not close');
  });

  await step('07-close-info', async () => {
    await closeInfo();
    expect(await page.locator('.info-panel.open').count() === 0, 'info panel still open');
  });

  await step('08-search', async () => {
    await page.fill('.search-input', 'hampi');
    await page.press('.search-input', 'Enter');
    await page.waitForSelector('.info-panel.open');
    await page.waitForTimeout(1500);
    const t = await page.locator('.info-panel .location-title').textContent();
    console.log('     panel title:', t); expect(t.includes('Hampi'), 'search did not select Hampi');
    await closeInfo();
    await page.locator('.home-btn').click(); await page.waitForTimeout(1500);
  });

  await step('08b-long-title', async () => {
    await page.fill('.search-input', 'golden temple');
    await page.press('.search-input', 'Enter');
    await page.waitForSelector('.info-panel.open');
    await page.waitForTimeout(1200);
    const fits = await page.locator('.info-panel .location-title').evaluate(el => el.scrollWidth <= el.clientWidth + 1);
    expect(fits, 'long title overflows');
    await closeInfo();
  });

  await step('09-create-route', async () => {
    await page.click('button.btn-primary');
    const modal = page.locator('.route-preferences-modal');
    await modal.waitFor();
    await page.waitForTimeout(1000);
    expect(await modal.getByText('Debug Info').count() === 0, 'debug info still shown');
    await modal.locator('.interest-btn').first().click();
    await modal.locator('.interest-btn').nth(2).click();
    await modal.locator('.create-route-btn').click();
    await page.waitForTimeout(5000);
    const n = await page.locator('path.leaflet-interactive').count();
    console.log('     route polylines:', n); expect(n > 0, 'no route drawn');
  });

  await step('09b-trip-plan', async () => {
    const trip = page.locator('.trip-plan');
    await trip.waitFor();
    const days = await trip.locator('.trip-day').count();
    console.log('     trip days:', days, '|', (await trip.locator('h2').innerText()).trim());
    expect(days >= 2, 'trip plan shows no days');
    // A June start is off-season for almost every site, so the plan must warn.
    await trip.locator('input[type="date"]').fill('2027-06-07');
    await page.waitForTimeout(300);
    const warnings = await trip.locator('.trip-warning').count();
    console.log('     warnings for a June start:', warnings); expect(warnings > 0, 'no season warnings in June');
    await trip.locator('input[type="date"]').fill('2027-01-04');
  });

  await step('09c-trip-close', async () => {
    await page.locator('.trip-plan button[aria-label="Close trip"]').click();
    await page.waitForTimeout(300);
    expect(await page.locator('.trip-plan').count() === 0, 'trip plan did not close');
  });

  await step('10-nearby', async () => {
    await page.click('button.btn-ghost:has-text("Nearby")');
    await page.waitForTimeout(3500);
    const n = await page.locator('[class*="nearby"] [class*="place"]').count();
    console.log('     nearby items:', n); expect(n > 0, 'no nearby places');
    await page.click('button.btn-ghost:has-text("Nearby")');
  });

  await step('11-graph', async () => {
    await page.click('button.btn-graph');
    await page.waitForSelector('canvas');
    await page.waitForTimeout(2500);
    const painted = await page.evaluate(() => {
      const c = document.querySelector('canvas'); if (!c) return -1;
      const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      let n = 0; for (let i = 3; i < d.length; i += 40) if (d[i] > 0) n++; return n;
    });
    console.log('     painted canvas samples:', painted); expect(painted > 50, 'graph canvas is empty');
  });

  await step('12-graph-close', async () => {
    await page.locator('.close-graph').click(); await page.waitForTimeout(500);
    expect(await page.locator('canvas').count() === 0, 'graph still open');
  });

  await step('12b-graph-why-linked', async () => {
    await page.fill('.search-input', 'kanchipuram');
    await page.press('.search-input', 'Enter');
    await page.waitForSelector('.info-panel.open');
    await page.waitForTimeout(800);
    await page.click('button.btn-graph');
    await page.waitForSelector('.connection-list button');
    await page.locator('.connection-list button').first().click();
    const card = page.locator('.connection-card');
    const title = (await card.locator('.connection-title').innerText()).replace(/\s+/g, ' ');
    const reasons = await card.locator('.connection-reasons li').allInnerTexts();
    console.log('     ' + title + ' :: ' + reasons.join(' | '));
    expect(reasons.length > 0, 'no reasons shown for a link');
    await page.locator('.close-graph').click(); await page.waitForTimeout(400);
    await closeInfo();
  });

  await step('13-cultural-ai-header', async () => {
    await page.click('button.btn-ghost-alt');
    await page.waitForSelector('.cultural-intelligence-overlay');
    await page.waitForTimeout(1500);
    await page.locator('.cultural-intelligence-overlay .close-btn').click();
  });

  await step('13b-modals-style', async () => {
    await page.click('button.btn-ghost-alt');
    await page.waitForSelector('.cultural-intelligence-panel');
    await page.waitForTimeout(1200);
    const ci = await page.evaluate(() => {
      const p = document.querySelector('.cultural-intelligence-panel');
      return { bg: getComputedStyle(p).backgroundImage, title: getComputedStyle(document.querySelector('.ci-title')).fontFamily,
               toc: getComputedStyle(document.querySelector('.ci-toc')).flexDirection };
    });
    expect(ci.bg === 'none', 'CI panel still has a gradient');
    expect(/Fraunces/.test(ci.title), 'CI title not in Fraunces');
    expect(ci.toc === 'column', 'CI table of contents is not a side column at desktop width');
    await page.locator('.ci-toc-item').nth(2).click(); await page.waitForTimeout(300);
    console.log('     related sites:', await page.locator('.ci-related-item').count());
    await page.keyboard.press('Escape'); await page.waitForTimeout(300);
    expect(await page.locator('.cultural-intelligence-overlay').count() === 0, 'Escape did not close CI');

    await page.click('button.btn-primary');
    await page.waitForSelector('.route-preferences-modal');
    const chip = await page.locator('.route-preferences-modal .interest-btn:not(.selected)').first().elementHandle();
    await chip.click(); await page.waitForTimeout(400);
    const chipBg = await chip.evaluate(el => getComputedStyle(el).backgroundColor);
    await page.locator('.route-preferences-modal .cancel-btn').click(); await page.waitForTimeout(300);
    expect(chipBg === 'rgb(180, 68, 27)', `selected chip is ${chipBg}`);
  });

  await step('14-timeline-period', async () => {
    await page.locator('.timeline-header').click();
    await page.waitForSelector('.timeline-period');
    const labels = await page.locator('.period-label').allTextContents();
    console.log('     labels:', labels.slice(0, 6).join(' | '));
    expect(!labels.some(l => /\b(1|2|3)th\b/.test(l)), 'bad ordinal in labels');
    await page.locator('.timeline-period').nth(1).click();
    await page.waitForTimeout(2000);
    console.log('     historical view open:', await page.locator('.close-historical').count());
  });

  await step('15-historical-close', async () => {
    const b = page.locator('.close-historical');
    if (await b.count()) { await b.click(); await page.waitForTimeout(500); }
    await closeInfo();
    await page.locator('.timeline-header').click();
  });

  await step('15b-secondary-screens', async () => {
    await page.locator('.timeline-header').click();
    await page.waitForSelector('.period-label');
    const tl = await page.locator('.period-label').first().evaluate(el => getComputedStyle(el).fontFamily);
    expect(/Fraunces/.test(tl), 'timeline labels not serif');
    await page.locator('.timeline-header').click();

    await page.click('button.btn-graph');
    await page.waitForSelector('.graph-visualization');
    const gbg = await page.locator('.graph-visualization').evaluate(el => getComputedStyle(el).backgroundColor);
    expect(gbg === 'rgb(20, 17, 15)', `graph background is ${gbg}`);
    await page.locator('.close-graph').click(); await page.waitForTimeout(300);

    await page.click('button.btn-ghost:has-text("Nearby")');
    await page.waitForSelector('.place-card', { timeout: 8000 });
    expect(await page.locator('.place-card .site-cover').count() > 0, 'nearby cards have no thumbnails');
    await page.locator('.nearby-close').click(); await page.waitForTimeout(300);
    expect(await page.locator('.nearby-places-panel').count() === 0, 'nearby did not close');
  });

  await step('16-dark-theme', async () => {
    await page.click('button.theme-toggle');
    await page.waitForTimeout(1200);
    console.log('     body:', await page.evaluate(() => document.body.className));
  });

  await step('16b-dark-everywhere', async () => {
    const bodyBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(bodyBg === 'rgb(20, 17, 15)', `dark body is ${bodyBg}`);
    await page.locator('.leaflet-marker-icon').nth(5).dispatchEvent('click');
    await page.waitForSelector('.info-panel.open'); await page.waitForTimeout(1200);
    const checks = await page.evaluate(() => ['.top-nav', '.nav-menu', '.info-panel', '.panel-footer', '.chat-toggle']
      .map(sel => { const el = document.querySelector(sel); return el ? [sel, getComputedStyle(el).backgroundColor] : [sel, null]; }));
    for (const [sel, bg] of checks) {
      if (!bg || sel === '.chat-toggle' || bg === 'rgba(0, 0, 0, 0)') continue;
      expect(lum(bg) < 0.3, `${sel} is light in dark mode (${bg})`);
    }
    const ink = await page.locator('.info-panel .panel-standfirst').evaluate(el => getComputedStyle(el).color);
    expect(lum(ink) > 0.6, `standfirst text is dark in dark mode (${ink})`);
    await page.screenshot({ path: OUT + '16b-dark-panel.png' });
    await closeInfo();
  });

  await step('17-light-theme', async () => {
    await page.click('button.theme-toggle');
    await page.waitForTimeout(1200);
    console.log('     body:', await page.evaluate(() => document.body.className));
  });

  await step('18-language-hindi', async () => {
    await page.click('.language-switcher-button');
    await page.locator('.language-option', { hasText: 'हिन्दी' }).click();
    await page.waitForTimeout(3000);
    console.log('     nav:', (await page.locator('.nav-menu').innerText()).replace(/\n/g, ' | '));
    const ff = await page.locator('.nav-link').first().evaluate(el => getComputedStyle(el).fontFamily);
    console.log('     hindi font:', ff); expect(/Noto/.test(ff), 'Hindi text not using Noto font');
    await page.click('.language-switcher-button');
    await page.locator('.language-option', { hasText: 'English' }).click();
    await page.waitForTimeout(800);
  });

  await step('19-about', async () => {
    await page.locator('.nav-link').nth(3).click();
    await page.waitForSelector('.about-popup');
    await page.keyboard.press('Escape'); await page.waitForTimeout(300);
    expect(await page.locator('.about-popup').count() === 0, 'about did not close');
  });

  await step('20-chat', async () => {
    await page.locator('.chat-toggle').click();
    await page.waitForTimeout(600);
    await page.locator('.chat-input').fill('Tell me about Hampi');
    await page.locator('.chat-input').press('Enter');
    await page.waitForTimeout(6000);
    const t = await page.locator('.chat-messages').innerText();
    console.log('     reply mentions Hampi:', /hampi/i.test(t.split('Tell me about Hampi').pop() || ''));
  });

  // Cover falls back to the typographic design when the photo is missing.
  await step('21-cover-fallback', async () => {
    await page.route('**/assets/images/taj-mahal.jpg', r => r.fulfill({ status: 404, body: '' }));
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector('.leaflet-marker-icon', { timeout: 15000 });
    await page.fill('.search-input', 'taj mahal');
    await page.press('.search-input', 'Enter');
    await page.waitForSelector('.info-panel.open');
    await page.waitForTimeout(1200);
    expect(await page.locator('.info-panel .site-cover--typographic').count() === 1, 'no typographic fallback');
    await page.unroute('**/assets/images/taj-mahal.jpg');
    await closeInfo();
    errors.splice(0, errors.length, ...errors.filter(e => !e.includes('taj-mahal.jpg')));
  });

  // Phone layout
  await page.setViewportSize({ width: 390, height: 844 });
  await step('22-phone-header', async () => {
    await page.waitForTimeout(800);
    const sw = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(sw <= 390, `page scrolls sideways (${sw}px)`);
    expect(!(await page.locator('.nav-actions .btn-ghost-alt').isVisible()), 'header Cultural AI still visible on phone');
    expect(await page.locator('.menu-toggle').isVisible(), 'menu toggle hidden on phone');
  });

  await step('23-phone-sheet', async () => {
    await page.locator('.leaflet-marker-icon').nth(3).dispatchEvent('click');
    await page.waitForSelector('.info-panel.open');
    await page.waitForTimeout(1200);
    const b = await page.locator('.info-panel').boundingBox();
    console.log('     sheet:', Math.round(b.y), Math.round(b.height));
    expect(b.width >= 389 && b.y > 300, 'panel is not a bottom sheet');
    await page.locator('.info-panel .sheet-handle').click(); await page.waitForTimeout(500);
    const b2 = await page.locator('.info-panel').boundingBox();
    expect(b2.height > b.height, 'sheet did not expand');
    await closeInfo();
  });
  await page.setViewportSize({ width: 1400, height: 900 });

  console.log(`\n${fails} failing step(s)`);
  console.log('ALL UNIQUE ERRORS/WARNINGS:\n  ' + [...new Set(errors)].join('\n  '));
  await browser.close();
})();
