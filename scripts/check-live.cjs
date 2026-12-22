// Loads a deployed copy of the game in a real browser and plays the first steps.
// Fails on any failed request, console error or missing screen. `notrack` keeps
// the check out of the usage data (docs/usage-tracking.md).
//
//   node scripts/check-live.cjs https://vochtvreter.github.io/tower/
//
// Needs Playwright with a Chromium browser available (it is not a project dependency).
const { chromium } = require('playwright');

const url = process.argv[2] || 'https://vochtvreter.github.io/tower/';

(async () => {
  const problems = [];
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1420, height: 800 } });
  page.on('pageerror', (e) => problems.push(`page error: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && problems.push(`console error: ${m.text()}`));
  page.on('requestfailed', (r) => problems.push(`request failed: ${r.url()} (${r.failure()?.errorText})`));
  page.on('response', (r) => r.status() >= 400 && problems.push(`HTTP ${r.status()}: ${r.url()}`));

  const step = async (name, fn) => {
    try {
      await fn();
      console.log(`ok   ${name}`);
    } catch (e) {
      problems.push(`${name}: ${String(e.message).split('\n')[0]}`);
      console.log(`FAIL ${name}`);
    }
  };

  await step('page loads', () => page.goto(`${url}${url.includes('?') ? '&' : '?'}check=${Date.now()}&notrack`, { waitUntil: 'networkidle' }));
  await step('class select is shown', () => page.getByRole('button', { name: /Climb as Knight/ }).waitFor({ timeout: 10000 }));
  await step('picking a class opens the gate', async () => {
    await page.getByRole('button', { name: /Climb as Knight/ }).click();
    await page.getByRole('button', { name: /Start the climb/ }).waitFor({ timeout: 10000 });
  });
  await step('the forecast for the next climb appears', async () => {
    // Needs the background worker to load and answer, which only a real browser on the real path shows.
    await page.locator('.build-bar .bb-reach').waitFor({ timeout: 15000 });
  });
  await step('the dock leads to every place and back to the climb', async () => {
    const dock = page.getByRole('navigation', { name: 'Places' });
    await dock.locator('[data-track="dock-camp"]').click();
    await page.getByRole('dialog', { name: 'Upgrades' }).locator('.upg-navbtn.on').waitFor({ timeout: 5000 });
    await dock.locator('[data-track="dock-towers"]').click();
    await page.locator('.screen.towers').waitFor({ timeout: 5000 });
    await dock.locator('[data-track="dock-codex"]').click();
    await page.getByRole('dialog', { name: 'Codex' }).waitFor({ timeout: 5000 });
    await dock.locator('[data-track="dock-climb"]').click();
    await page.getByRole('dialog', { name: 'Codex' }).waitFor({ state: 'detached', timeout: 5000 });
  });
  await step('the Climber tab opens the Upgrades window, which shows every page', async () => {
    await page.locator('[data-track="dock-climber"]').click();
    const dialog = page.getByRole('dialog', { name: 'Upgrades' });
    await dialog.getByRole('button', { name: /Level up/ }).waitFor({ timeout: 5000 });
    await dialog.locator('.upg-navbtn').nth(1).click();
    await dialog.getByRole('button', { name: 'Train' }).waitFor({ timeout: 5000 });
    await dialog.locator('.upg-navbtn').nth(2).click();
    await dialog.getByRole('tablist', { name: 'Gear' }).waitFor({ timeout: 5000 });
    await dialog.getByRole('tab', { name: /Material bag/ }).click();
    await dialog.getByRole('table', { name: 'Materials' }).waitFor({ timeout: 5000 });
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'detached', timeout: 5000 });
  });
  await step('the settings window opens with sound, music and default view', async () => {
    await page.getByRole('button', { name: 'Settings' }).click();
    const dialog = page.getByRole('dialog', { name: 'Settings' });
    await dialog.getByRole('group', { name: 'Sound effects' }).getByRole('button', { name: 'On' }).waitFor({ timeout: 5000 });
    await dialog.getByRole('group', { name: 'Music' }).getByRole('button', { name: 'Off' }).waitFor({ timeout: 5000 });
    await dialog.getByRole('slider', { name: 'Music volume' }).waitFor({ timeout: 5000 });
    await dialog.getByRole('button', { name: 'Room' }).waitFor({ timeout: 5000 });
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'detached', timeout: 5000 });
  });
  await step('a climb starts and reaches a fight', async () => {
    await page.getByRole('button', { name: /Start the climb/ }).click();
    await page.locator('.enemy-wrap').first().waitFor({ timeout: 20000 });
  });
  await step('fonts are loaded', async () => {
    const ok = await page.evaluate(() => {
      const loaded = [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replace(/['"]/g, ''));
      return loaded.includes('Jersey 10') && loaded.includes('Silkscreen');
    });
    if (!ok) throw new Error('game fonts did not load');
  });

  await browser.close();
  if (problems.length) {
    console.error(`\n${url} has problems:\n- ${[...new Set(problems)].join('\n- ')}`);
    process.exit(1);
  }
  console.log(`\n${url} runs cleanly.`);
})();
