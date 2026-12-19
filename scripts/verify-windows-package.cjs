const { spawn } = require('node:child_process');
const { once } = require('node:events');
const assert = require('node:assert/strict');
const { chromium } = require('@playwright/test');
(async () => {
  const port = 4187;
  const origin = `http://127.0.0.1:${port}`;
  const child = spawn(process.execPath, ['release/Stardew-Mod-Library-Windows-x64/server.cjs'], { env: { ...process.env, SDMODCHECK_PORT: String(port), SDMODCHECK_NO_OPEN: '1' }, stdio: ['ignore', 'pipe', 'inherit'] });
  let browser;
  try {
    await Promise.race([once(child.stdout, 'data'), new Promise((_, reject) => {const timer=setTimeout(()=>reject(new Error('Server startup timeout')),5000);timer.unref();})]);
    const home = await fetch(origin);
    assert.equal(home.status, 200);
    assert.match(home.headers.get('content-type'), /text\/html/);
    assert.equal((await fetch(origin, { method: 'POST' })).status, 405);
    assert.equal((await fetch(origin + '/runtime/node.exe')).status, 404);
    assert.equal((await fetch(origin + '/reference/SMAPI-latest.txt')).status, 404);
    assert.equal((await fetch(origin + '/%2e%2e%2fserver.cjs')).status, 403);
    assert.equal((await fetch(origin + '/sw.js')).status, 200);
    browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' });
    const context = await browser.newContext();
    const page = await context.newPage();
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto(origin);
    await page.getByRole('heading', { name: '스타듀 모드 라이브러리' }).waitFor();
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await context.setOffline(true);
    await page.reload();
    await page.getByRole('heading', { name: '스타듀 모드 라이브러리' }).waitFor();
    await page.locator('input[type=file]').first().setInputFiles('reference/SMAPI-latest.txt');
    await page.locator('.mod-card').first().waitFor();
    assert.equal(await page.locator('.heading-count').innerText(), '161');
    assert.deepEqual(errors, []);
    console.log('PASS: packaged static server, asset boundaries, offline app launch, log parsing');
  } finally {
    if(browser) await browser.close();
    child.kill();
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
