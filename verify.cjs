// The test process drives Chrome. Both examples run offline with page scripts disabled.
const { strict: assert } = require('node:assert');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

async function verify(browser) {
  const page = await browser.newPage({ javaScriptEnabled: false, offline: true, reducedMotion: 'reduce' });
  page.setDefaultTimeout(5000);
  const open = name => page.goto(pathToFileURL(join(__dirname, name)).href);
  const read = (selector, key) => page.locator(selector).evaluate(
    (el, name) => getComputedStyle(el).getPropertyValue(name).trim(), key
  );
  async function expect(selector, expected) {
    // Sample from the test process. Page animation callbacks are disabled.
    const sample = () => page.locator(selector).evaluate(el => {
      const css = getComputedStyle(el);
      return [css.getPropertyValue('--cm-value').trim(), css.getPropertyValue('--cm-change').trim()];
    });
    const target = [String(expected), '0'];
    const deadline = Date.now() + 4000;
    let observed;
    do {
      observed = await sample();
      if (observed[0] === target[0] && observed[1] === '0') break;
      await page.waitForTimeout(25);
    } while (Date.now() < deadline);
    assert.deepEqual(observed, target, selector + ' should hold ' + expected);
    await page.waitForTimeout(80);
    assert.deepEqual(await sample(), target, 'value changed again without another click');
  }
  const click = selector => page.locator(selector).click();

  await open('counter.html');
  await expect('.cm', 0);
  for (let i = 1; i <= 5; ++i) {
    await click('.cm-write');
    await expect('.cm', i);
  }
  await click('.cm-reset');
  await expect('.cm', 0);
  await page.locator('.cm-write').press('Space');
  await expect('.cm', 1);
  await page.reload();
  await expect('.cm', 0);
  console.log('Counter · repeated writes, reset, keyboard and reload');

  await open('index.html');
  assert.equal(await page.locator('script').count(), 0);
  await expect('.cm', 0);
  assert.equal(await read('.cm', '--byte'), '42');
  await click('.write');
  await expect('.cm', 42);
  await click('.switches label:last-child');
  assert.equal(await read('.cm', '--byte'), '43');
  await expect('.cm', 42);
  await click('.mode [value="add"]');
  for (const expected of [85, 128, 171, 214, 1]) {
    await click('.write');
    await expect('.cm', expected);
  }
  await click('.mode [value="replace"]');
  for (const sw of await page.locator('.switches input').all()) await sw.check();
  assert.equal(await read('.cm', '--byte'), '255');
  await expect('.cm', 1);
  await click('.write');
  await expect('.cm', 255);
  for (const width of [320, 390, 768, 1024, 1360]) {
    await page.setViewportSize({width, height: 800});
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'overflow at ' + width);
    await expect('.cm', 255);
  }
  await click('.clear');
  await expect('.cm', 0);
  assert.equal(await read('.cm', '--byte'), '255');
  console.log('Byte · hold, replace, add, wrap, all bits, resize and clear');

  const stylesheet = readFileSync(join(__dirname, 'memory.css'), 'utf8');
  const register = (id, start, next) => `
    <div id="${id}" class="cm" style="--cm-initial:${start}; --cm-next:${next}">
      <input type="checkbox" class="cm-write"><input type="checkbox" class="cm-reset">
      <div class="cm-store"><div class="cm-track"></div></div>
    </div>`;
  // Give the inline fixture its own document. The demo forbids inline styles.
  const fixture = `<!doctype html><style>${stylesheet}</style>
    ${register('a', -1.5, 'calc(var(--cm-value) + .25)')}
    ${register('b', 9, 'calc(var(--cm-value) * -100)')}`;
  await page.goto('data:text/html;charset=utf-8,' + encodeURIComponent(fixture));
  await expect('#a', -1.5);
  await expect('#b', 9);
  await click('#a .cm-write');
  await expect('#a', -1.25);
  await expect('#b', 9);
  await click('#b .cm-write');
  await expect('#b', -256);
  await click('#b .cm-write');
  await expect('#b', 256);
  await expect('#a', -1.25);
  await click('#a .cm-reset');
  await expect('#a', -1.5);
  await expect('#b', 256);
  console.log('Registers · independent state, signed fractions, limits and custom reset');
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', chromiumSandbox: true, args: ['--mute-audio'] });
  console.log('Chrome', browser.version());
  try { await verify(browser); } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
