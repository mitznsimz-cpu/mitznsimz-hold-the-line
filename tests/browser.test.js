// Browser tests: the game in a real browser (Chromium, through Playwright), served from a sub-folder the way GitHub
// Pages serves it. These check what the page does, not how its source is written: the tab, the credits and their
// links, the support line, menus that stop redrawing the board, the board's pixel budget and how it adapts to a slow
// browser, the battle clock, the drawing calls Safari is slow at, and a campaign played to its end.
//
// Usage: node tests/browser.test.js [--require] [--only <part of a test's name>]
//   Needs Playwright with Chromium:  npm i -D playwright && npx playwright install chromium
//   Without it the tests are skipped (exit 0), unless --require is given.
'use strict';
const fs = require('fs');
const path = require('path');
const http = require('http');

let chromium;
try { ({ chromium } = require('playwright')); } catch (e) {
  console.log('Browser tests skipped: Playwright is not installed (npm i -D playwright && npx playwright install chromium).');
  process.exit(process.argv.includes('--require') ? 1 : 0);
}

const ROOT = path.join(__dirname, '..');
const BASE = '/mitznsimz-hold-the-line/';
const SAFARI = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15';
const CHROME = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36';
const SETTINGS = 'htl_settings';

/* ---------- a tiny static server, so the game is served from a sub-folder as on GitHub Pages ---------- */
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.css': 'text/css', '.webmanifest': 'application/manifest+json', '.woff': 'font/woff' };
function serve() {
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent(req.url.split('?')[0]);
    if (!url.startsWith(BASE)) { res.writeHead(404); return res.end(); }
    let file = path.join(ROOT, url.slice(BASE.length) || 'index.html');
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise(ok => server.listen(0, '127.0.0.1', () => ok(server)));
}

/* ---------- the harness ---------- */
const tests = [];
const test = (name, fn) => tests.push({ name, fn });
function assert(ok, msg) { if (!ok) throw new Error(msg); }
const near = (a, b, tol) => Math.abs(a - b) <= tol;

let browser, url;
// a fresh page: its own storage, a window size, a user agent, and anything to run before the game loads
async function open({ w = 1280, h = 800, dpr = 1, ua = CHROME, settings = { sound: false }, campaign = false, before = [], offline = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, userAgent: ua, acceptDownloads: true,
    serviceWorkers: offline ? 'allow' : 'block' }); // the offline worker only where a test is about it
  const page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', e => page.errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error' && !/fonts\.g|ERR_|net::/.test(m.text())) page.errors.push(m.text()); });
  await page.addInitScript(([k, v]) => { try { if (!sessionStorage.getItem('seeded')) { localStorage.setItem(k, v); sessionStorage.setItem('seeded', '1'); } } catch (e) {} }, [SETTINGS, JSON.stringify(settings)]);
  for (const s of before) await page.addInitScript(s);
  await page.goto(url);
  await page.waitForFunction(() => window.HTL_VIEW && window.HTL_CAMPAIGN);
  if (campaign) { // every battle won on Medium: the whole cellar and house open
    await page.evaluate(() => {
      const C = window.HTL_CAMPAIGN, c = C.fresh();
      for (const id of C.CELLAR.concat(C.HOUSE)) { c.wins[id] = { medium: 1 }; c.totals.battles++; c.totals.wins++; }
      for (const b of HTL.BATTLES) for (const t of b.monsters) c.seen.monsters[t] = { slain: 1 }; // and so met every monster in them
      c.takings = c.earned = 2000;
      C.save(localStorage, c);
    });
    await page.reload();
    await page.waitForFunction(() => window.HTL_VIEW);
  }
  await page.waitForTimeout(300);
  page.ctx = ctx;
  return page;
}
const info = page => page.evaluate(() => window.HTL_VIEW.info());
const supportLine = page => page.evaluate(() => { const l = document.querySelector('#overlay:not([hidden]) .support-line'); return l ? l.textContent.trim() : null; });
async function battle(page, room, id, { diff = null, auto = true, speed = 1 } = {}) {
  await page.click('.room[data-room="' + room + '"]');
  await page.click('.battle[data-id="' + id + '"]');
  if (diff) await page.click('.diff button[data-d="' + diff + '"]');
  await page.click('#btnGo');
  await page.waitForFunction(() => window.HTL_VIEW.info().started);
  if (auto && await page.getAttribute('#btnAuto', 'aria-pressed') !== 'true') await page.click('#btnAuto'); // Auto stays on from the last battle
  if (speed !== 1) await page.evaluate(n => window.HTL_VIEW.speed(n), speed);
}
async function playToEnd(page, limitMs = 120000) {
  await page.waitForFunction(() => window.HTL_VIEW.info().phase !== 'running', null, { timeout: limitMs, polling: 500 });
  await page.waitForSelector('#overlay:not([hidden]) #btnChoose', { timeout: 10000 });
  return page.evaluate(() => window.HTL_VIEW.info().phase);
}
// drawing slowed in proportion to the board's pixels, the way a slow browser behaves
const SLOW = cost => `(() => { const di = CanvasRenderingContext2D.prototype.drawImage;
  CanvasRenderingContext2D.prototype.drawImage = function (img, x, y, w, h) {
    if (this.canvas && this.canvas.id === 'board' && arguments.length === 5 && x === 0 && y === 0) {
      const ms = this.canvas.width * this.canvas.height / 1e6 * ${cost}, t = performance.now(); while (performance.now() - t < ms) {} }
    return di.apply(this, arguments); }; })()`;
// frames held to 30 a second, as a battery saver does
const CAP30 = `(() => { const raf = window.requestAnimationFrame.bind(window); let next = 0;
  window.requestAnimationFrame = cb => raf(function tick(ts) { if (ts < next) return raf(tick); next = ts + 31.3; cb(ts); }); })()`;
const saved = page => page.evaluate(k => (JSON.parse(localStorage.getItem(k) || '{}').boardPx) || null, SETTINGS);

/* ---------- the tavern table ---------- */
test('the table is painted round the board on every shape of screen, the same each time, and plain planks stand in for it', async () => {
  const look = page => page.evaluate(() => {
    const at = (cv, x, y, w, h) => { const d = cv.getContext('2d').getImageData(Math.round(x * L.dpr), Math.round(y * L.dpr), Math.max(1, Math.round(w * L.dpr)), Math.max(1, Math.round(h * L.dpr))).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2]; return s / (d.length / 4) / 3; };
    const m = matRect(), one = boardCache.toDataURL(); buildBoard(); const same = boardCache.toDataURL() === one, with_ = [at(boardCache, 12, 12, L.W * 0.3, 10), at(boardCache, m.x, m.y, m.w, m.h)];
    const keep = HTLTable.paint; HTLTable.paint = () => { throw new Error('x'); }; buildBoard(); const plain = [at(boardCache, 12, 12, L.W * 0.3, 10), at(boardCache, m.x, m.y, m.w, m.h)]; HTLTable.paint = keep; buildBoard();
    return { same, table: with_, plain };
  });
  for (const size of [{ w: 1280, h: 800 }, { w: 390, h: 844, dpr: 3 }, { w: 800, h: 390, dpr: 2 }, { w: 820, h: 1180 }]) for (const id of ['vaults', 'caves']) {
    const page = await open({ ...size, campaign: true }), name = size.w + ' by ' + size.h + ', ' + id;
    await battle(page, 'cellar', id);
    const r = await look(page);
    assert(r.same, name + ': the table changed when it was painted again');
    assert(Math.abs(r.table[0] - r.plain[0]) > 1.5, name + ': no table');
    assert(Math.abs(r.table[1] - r.plain[1]) < 0.6, name + ': the mat changed with the table (' + r.table[1] + ', ' + r.plain[1] + ')');
    assert(r.table[0] < r.table[1], name + ': the table is brighter than the mat');
    assert(!page.errors.length, name + ': ' + page.errors.join(' | '));
    await page.ctx.close();
  }
});

/* ---------- the cats' corner ---------- */
test('the cats’ corner shows the cat on watch, changes with the turn, and stands without its picture', async () => {
  for (const size of [{ w: 1280, h: 800 }, { w: 390, h: 844, dpr: 2 }]) {
    const page = await open({ ...size, campaign: true });
    const r = await page.evaluate(() => {
      const pic = () => document.querySelector('#overlay canvas.cats-pic'), duty = CAMP.duty(camp), out = { duty };
      showCats(); const a = pic(); out.first = a && a.dataset.watch; out.inside = a && a.getBoundingClientRect().width <= document.querySelector('#overlay .panel').clientWidth; const one = a && a.toDataURL();
      out.text = document.querySelector('#overlay .persona').textContent;
      const p = HTLCats.corner; HTLCats.corner = () => { throw new Error('x'); }; showCats(); out.without = !pic() && !!document.querySelector('#overlay #btnBack'); HTLCats.corner = p; showCats();
      out.same = pic().toDataURL() === one;
      document.querySelector('#overlay .panel').innerHTML = '<div></div>'; paintCats(duty === 'mitz' ? 'simz' : 'mitz'); out.other = pic() && pic().toDataURL() !== one;
      return out;
    });
    assert(r.first === r.duty, 'the picture shows ' + r.first + ' on watch, not ' + r.duty);
    assert(new RegExp('^' + r.duty, 'i').test(r.text), 'the words and the picture disagree');
    assert(r.inside && r.same && r.other && r.without, JSON.stringify(r));
    assert(!page.errors.length, page.errors.join(' | '));
    await page.ctx.close();
  }
});

/* ---------- the page ---------- */
test('the page loads with no errors on a desktop and a phone, with its tab name and icons', async () => {
  for (const size of [{ w: 1280, h: 800 }, { w: 390, h: 844, dpr: 3 }]) {
    const page = await open(size);
    assert(await page.title() === 'Mitz & Simz: Hold the Line', 'tab name: ' + await page.title());
    for (const f of ['icon.svg', 'icon-32.png', 'icon-180.png']) {
      const r = await page.request.get(url + f);
      assert(r.status() === 200, f + ' answered ' + r.status());
    }
    const icons = await page.evaluate(() => [...document.querySelectorAll('link[rel*=icon]')].map(l => l.getAttribute('href')));
    assert(['icon.svg', 'icon-32.png', 'icon-180.png'].every(f => icons.includes(f)), 'the page links its icons: ' + icons);
    assert(!page.errors.length, 'errors: ' + page.errors.join(' | '));
    await page.ctx.close();
  }
});

test('the credits show the version and every link, the shared way', async () => {
  const page = await open({ w: 390, h: 844, dpr: 2 });
  await page.click('#btnCredits');
  const { text, links } = await page.evaluate(() => ({
    text: document.querySelector('#overlay').textContent,
    links: [...document.querySelectorAll('#overlay a')].map(a => ({ text: a.textContent, href: a.getAttribute('href'), target: a.target, rel: a.rel }))
  }));
  const v = (await info(page)).version;
  assert(text.includes('version ' + v), 'the credits name version ' + v);
  const has = (t, h) => links.some(l => l.text === t && l.href === h);
  assert(has('☕ Enjoying it? Buy Pete some dice, or Mitz & Simz some treats.', 'https://ko-fi.com/mitznsimz'), 'the Ko-fi words, exactly');
  assert(has('🛡 MitzNSimz.co.uk', 'https://mitznsimz.co.uk') && text.includes('3D-printed miniatures and tools for Dungeon Masters'), 'the website words');
  for (const h of ['https://mitznsimz-cpu.github.io/mitznsimz-dungeon-delve/', 'https://mitznsimz-cpu.github.io/mitznsimz-tarokk/',
    'https://mitznsimz-cpu.github.io/DnD-Encounter-Tracker/', 'https://github.com/mitznsimz-cpu/mitznsimz-hold-the-line/issues', 'mailto:mitznsimz@gmail.com'])
    assert(links.some(l => l.href === h), 'the credits link ' + h);
  assert(text.includes('Made by Pete at MitzNSimz, Folkestone') && text.includes('No ads and no tracking'), 'who made it, and no ads or tracking');
  for (const l of links.filter(l => l.target === '_blank')) assert(l.rel === 'noopener noreferrer', l.href + ' opens a new tab without rel="noopener noreferrer"');
  assert(!links.some(l => /mitznsimz\.com|utm_|[?&]ref=/i.test(l.href)), 'always .co.uk, and no tracking tags');
  const overflow = await page.evaluate(() => { const p = document.querySelector('.credits').getBoundingClientRect(); return [...document.querySelectorAll('.credits a')].filter(a => a.getBoundingClientRect().right > p.right + 1).map(a => a.textContent); });
  assert(!overflow.length, 'links run off a phone screen: ' + overflow.join(', '));
  await page.ctx.close();
});

test('the support line is on the tavern screen, and not when the tavern is opened from a paused battle', async () => {
  const fresh = await open();
  assert(await supportLine(fresh) === '☕ Enjoying it? Buy Pete some dice, or Mitz & Simz some treats. · 🛡 MitzNSimz.co.uk', 'a new player sees it: ' + await supportLine(fresh));
  await fresh.ctx.close();
  const page = await open({ campaign: true });
  assert(await supportLine(page), 'a returning player sees it');
  await battle(page, 'cellar', 'vaults', { auto: false });
  await page.click('#btnPause');
  await page.click('#overlay button:has-text("Back to the tavern")');
  assert(await page.evaluate(() => !!document.querySelector('#overlay:not([hidden]) .hub')), 'the tavern opened from the pause screen');
  assert(await supportLine(page) === null, 'no support line while a battle is paused underneath');
  await page.ctx.close();
});

test('each battle has drifting motes to suit it, and Settings turns them off and on again', async () => {
  const page = await open({ campaign: true });
  await battle(page, 'cellar', 'forge', { auto: false });
  let m = (await info(page)).motes;
  assert(m && m.kind === 'embers' && m.n > 10, 'the forge has embers: ' + JSON.stringify(m));
  const before = (await info(page)).draws; await page.waitForTimeout(400);
  assert((await info(page)).draws > before, 'the board keeps drawing');
  await page.click('#btnPause');
  await page.click('#overlay button:has-text("Settings")');
  await page.click('[data-set="motes"]');
  assert((await info(page)).motes === null, 'off');
  await page.click('[data-set="motes"]');
  assert((await info(page)).motes.kind === 'embers', 'and on again');
  assert(!page.errors.length, page.errors.join('\n'));
  await page.ctx.close();
});
test('the minis are lit, their poses are lit in the background before the fighting, and Settings turns it off', async () => {
  const page = await open();
  await battle(page, 'cellar', 'warren', { auto: false });
  let l = (await info(page)).lit;
  assert(l.on && l.standing >= 10, 'the standing minis are lit as the board is laid out: ' + JSON.stringify(l));
  await page.waitForFunction(() => window.HTL_VIEW.info().lit.waiting === 0, null, { timeout: 15000 });
  l = (await info(page)).lit;
  assert(l.poses >= 10, 'and the poses soon after: ' + JSON.stringify(l));
  await page.click('#btnPause');
  await page.click('#overlay button:has-text("Settings")');
  await page.click('[data-set="lit"]');
  l = (await info(page)).lit;
  assert(!l.on && l.standing === 0 && l.poses === 0, 'off: ' + JSON.stringify(l));
  assert(!page.errors.length, page.errors.join('\n'));
  await page.ctx.close();
});
test('every trap lies on the floor as its own mini, dimmed in the dark, and a pillar stands with no round base', async () => {
  for (const id of ['warren', 'caves']) {
    const page = await open({ campaign: true });
    await battle(page, 'cellar', id, { auto: false });
    const seen = await page.evaluate(() => {
      S.traps = [];
      const free = []; for (let l = 0; l < L.map.h; l++) for (let q = 1; q < L.map.w; q++) if (L.map.rows[l][q] === '.') free.push([l, q]);
      ['caltrops', 'oil', 'spring', 'bearings'].forEach((kind, i) => S.traps.push({ id: 9000 + i, kind, lane: free[i][0], sq: free[i][1], uses: 1 }));
      const own = new Map(['caltrops', 'oil', 'trap.spring', 'bearings'].map(t => [spr(t), t])), n = [], di = ctx.drawImage, sh = window.shaded;
      let strokes = 0; const st = ctx.stroke;
      window.shaded = (key, sp, level) => { n.push(own.get(sp) + ' dimmed'); return sh(key, sp, level); };
      ctx.drawImage = function () { n.push('drawn'); return di.apply(this, arguments); };
      ctx.stroke = function () { strokes++; return st.apply(this, arguments); };
      drawTraps(); delete ctx.drawImage; delete ctx.stroke; window.shaded = sh;
      const figs = ['trap.spring', 'bearings', 'pillar'].map(t => TableMinis.sprite(t, 40).figure);
      return { figs, base: MitzMinis.library.pillar.base, stands: PILLAR.cv.height > L.cell * 1.2 * L.dpr, drawn: n.filter(x => x === 'drawn').length, dimmed: n.filter(x => /dimmed/.test(x)), strokes, dark: L.dark };
    });
    assert(seen.drawn === 4, id + ': four figures drawn: ' + JSON.stringify(seen));
    assert(seen.strokes === 0, id + ': and nothing by hand');
    assert(seen.figs.join() === 'trap.spring,bearings,pillar' && seen.base === false && seen.stands, 'the library has them all, not the stand-in: ' + JSON.stringify(seen));
    assert(seen.dark ? seen.dimmed.every(x => /^(caltrops|oil|trap\.spring|bearings) dimmed$/.test(x)) : !seen.dimmed.length, JSON.stringify(seen));
    if (id === 'caves') assert(seen.dark, 'the caves are dark');
    assert(!page.errors.length, page.errors.join('\n'));
    await page.ctx.close();
  }
});
test('each battle is laid with its themed floor, Settings goes back to the mat, and without WebGL 2 the mat stays', async () => {
  let page = await open();
  await battle(page, 'cellar', 'warren', { auto: false });
  let f = (await info(page)).floor;
  assert(f && f.theme === 'damp' && f.px > 16, 'the warren is laid with damp flagstones: ' + JSON.stringify(f));
  await page.click('#btnPause');
  await page.click('#overlay button:has-text("Settings")');
  await page.click('[data-set="floors"]');
  assert((await info(page)).floor === null, 'off: the vinyl mat');
  assert(!page.errors.length, page.errors.join('\n'));
  await page.ctx.close();
  page = await open({ before: [() => { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, o) { return k === 'webgl2' ? null : get.call(this, k, o); }; }] });
  await battle(page, 'cellar', 'warren', { auto: false });
  assert((await info(page)).floor === null && (await info(page)).started, 'no WebGL 2: the mat, and the battle runs');
  assert(!page.errors.length, page.errors.join('\n'));
  await page.ctx.close();
});
test('the trophy wall hangs a plaque for every trophy, won or not', async () => {
  const page = await open({ campaign: true });
  await page.click('.room[data-room="trophies"]');
  const r = await page.evaluate(() => ({ n: HTL_CAMPAIGN.TROPHIES.length, drawn: [...document.querySelectorAll('#overlay canvas.plaque')].filter(c => c.width > 0).length,
    got: document.querySelectorAll('#overlay .trophy.got canvas.plaque').length }));
  assert(r.drawn === r.n && r.n >= 30, 'plaques: ' + JSON.stringify(r));
  assert(!page.errors.length, page.errors.join('\n'));
  await page.ctx.close();
});
test('Mitz’s drawing board: draw a cellar, see where the monsters walk, play it, and the campaign is untouched', async () => {
  const page = await open({ campaign: true });
  const before = await page.evaluate(() => localStorage.getItem(HTL_CAMPAIGN.KEY));
  await page.click('.room[data-room="board"]');
  await page.click('#btnNewCellar');
  await page.click('.ed-tile[data-ch="#"]');
  for (const [l, q] of [[0, 4], [1, 4], [3, 4], [4, 4]]) await page.click('.ed-sq[data-l="' + l + '"][data-q="' + q + '"]');
  assert((await page.$$('.ed-sq.route')).length > 20, 'the routes show');
  assert(/Ready to play/.test(await page.textContent('#edChecks')), 'ready');
  // seal the doors in and the checks say so, and Play it does nothing
  for (const l of [0, 1, 2, 3, 4]) await page.click('.ed-sq[data-l="' + l + '"][data-q="8"]');
  assert(/has no way through/.test(await page.textContent('#edChecks')), 'a sealed door is named');
  await page.click('#btnPlayCellar'); assert(!(await page.$('#btnGo')), 'not played');
  await page.click('.ed-tile[data-ch="."]');
  for (const l of [0, 1, 2, 3, 4]) await page.click('.ed-sq[data-l="' + l + '"][data-q="8"]');
  await page.fill('#edName', 'Test Cellar');
  // a third wave: only monsters met in the campaign are offered
  await page.click('#btnAddWave');
  const offered = await page.$$eval('.ed-wave[data-w="2"] select[data-f="type"] option', os => os.map(o => o.value));
  const met = await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem(HTL_CAMPAIGN.KEY)).seen.monsters));
  assert(offered.length && offered.every(t => met.indexOf(t) >= 0), 'only met monsters: ' + offered.join(','));
  await page.fill('[data-wname="2"]', 'The Third');
  await page.click('.ed-wave[data-w="2"] [data-f="count"][data-d="1"]');
  assert((await page.evaluate(() => drawing.cellar.waves[2].spawns)).endsWith(':0*3'), 'three of them');
  assert(/About as tough as/.test(await page.textContent('.ed-wave[data-w="2"]')), 'its threat is read');
  await page.click('#btnPlayCellar'); await page.click('#btnGo');
  await page.waitForFunction(() => HTL_VIEW.info().started);
  const id = (await info(page)).battle; assert(/^cellar:/.test(id), id);
  await page.click('#btnAuto'); await page.evaluate(() => HTL_VIEW.speed(8));
  assert((await page.textContent('#waveLbl').catch(() => '')) !== null);
  await page.waitForFunction(() => HTL_VIEW.info().phase !== 'running', null, { timeout: 300000 });
  await page.waitForSelector('#btnGames');
  assert(/drawing board/i.test(await page.textContent('#btnGames')));
  const after = await page.evaluate(() => localStorage.getItem(HTL_CAMPAIGN.KEY)), was = JSON.parse(before), now = JSON.parse(after);
  const canon = v => JSON.stringify(v, (k, x) => x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort()) : x);
  const strip = c => { const t = Object.assign({}, c); delete t.trophies; return canon(t); }; // the same contents, in whatever order
  if (strip(now) !== strip(was)) { const d = []; for (const k of Object.keys(now)) if (canon(now[k]) !== canon(was[k]) && k !== 'trophies') d.push(k + ': ' + JSON.stringify(was[k]).slice(0, 120) + ' → ' + JSON.stringify(now[k]).slice(0, 120)); assert(false, 'the campaign is untouched, but: ' + d.join('; ')); }
  const editor = ['firstPlans', 'proof', 'petard', 'masterBuilder'];
  assert(Object.keys(now.trophies).filter(k => !was.trophies[k]).every(k => editor.indexOf(k) >= 0), 'only the editor’s own trophies: ' + Object.keys(now.trophies));
  await page.click('#btnGames');
  assert((await page.inputValue('#edName')) === 'Test Cellar', 'back at the drawing');
  await page.click('#btnMine');
  assert(/Test Cellar/.test(await page.textContent('.cellar-list')), 'kept in My cellars');
  assert(!page.errors.length, page.errors.join('\n'));
  await page.ctx.close();
});
test('a cellar is shared only once beaten on Medium: Simz’s trial seals it, it exports, and a friend imports and plays it', async () => {
  const page = await open({ campaign: true });
  await page.click('.room[data-room="board"]'); await page.click('#btnNewCellar'); await page.fill('#edName', 'Shared Cellar');
  assert(await page.evaluate(() => !!camp.trophies.firstPlans), 'First plans for drawing one');
  await page.click('#btnExportCellar', { force: true });
  assert(/Beat it on Medium/.test(await page.textContent('#edShare')), 'not shareable yet');
  await page.click('#btnTrial');
  await page.waitForFunction(() => /of 5/.test(document.getElementById('edTrial').textContent) && !document.getElementById('btnTrial').disabled, null, { timeout: 180000 });
  assert(/Beaten on Medium by Simz/.test(await page.textContent('#edShare')), 'Simz sealed it');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#btnExportCellar')]);
  assert(/^cellar-shared-cellar\.json$/.test(dl.suggestedFilename()), dl.suggestedFilename());
  await page.click('#btnMine');
  await page.setInputFiles('#impCellar', await dl.path());
  await page.waitForFunction(() => /is in/.test(document.getElementById('impMsg').textContent));
  assert(/From a friend/.test(await page.textContent('.cellar-list')), 'listed as a friend’s');
  await page.setInputFiles('#impCellar', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"game":"mitznsimz-hold-the-line","v":1,"campaign":{}}') });
  await page.waitForFunction(() => /campaign, not a cellar/.test(document.getElementById('impMsg').textContent));
  await page.click('.cellar-list [data-open^="f"]'); await page.click('#btnGo');
  await page.waitForFunction(() => HTL_VIEW.info().started);
  await page.click('#btnAuto'); await page.evaluate(() => HTL_VIEW.speed(8));
  await page.waitForFunction(() => HTL_VIEW.info().phase !== 'running', null, { timeout: 240000 });
  await page.waitForSelector('#btnGames');
  if ((await info(page)).phase === 'won') assert(await page.evaluate(() => !!camp.trophies.guestCellar), 'A guest cellar');
  await page.click('#btnGames'); assert(await page.$('#btnImportCellar'), 'back at the list');
  assert(!page.errors.length, page.errors.join('\n'));
  await page.ctx.close();
});
test('privacy: opening the game and playing a battle asks no other site for anything, and the fonts are the game’s own', async () => {
  const page = await open({ campaign: true }), out = [];
  page.on('request', r => { const u = r.url(); if (!/^(data|blob):/.test(u) && new URL(u).origin !== new URL(page.url()).origin) out.push(u); });
  await page.reload(); await page.waitForFunction(() => window.HTL_VIEW);
  await page.evaluate(() => document.fonts.ready);
  const fonts = await page.evaluate(() => [document.fonts.check('800 20px "Grenze Gotisch"'), document.fonts.check('500 16px "Barlow Semi Condensed"'),
    document.fonts.check('700 16px "Barlow Semi Condensed"'), [...document.fonts].filter(f => f.status === 'loaded').length]);
  assert(fonts.slice(0, 3).every(Boolean) && fonts[3] >= 2, 'the fonts load from the game: ' + JSON.stringify(fonts));
  await page.click('#btnCredits').catch(() => {}); await page.click('#btnBack').catch(() => {});
  await battle(page, 'cellar', 'forge');
  await page.waitForFunction(() => window.HTL_VIEW.info().time > 4, null, { timeout: 20000 });
  assert(!out.length, 'asked other sites: ' + out.join(', '));
  assert(!page.errors.length, page.errors.join('\n'));
  await page.ctx.close();
});
test('Export saves the campaign to a file, and Import brings it back after asking, keeping the old one aside', async () => {
  const page = await open({ campaign: true });
  await page.click('#btnSettings');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#btnExport')]);
  assert(/^hold-the-line-campaign-\d{4}-\d{2}-\d{2}\.json$/.test(dl.suggestedFilename()), 'file name: ' + dl.suggestedFilename());
  const file = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
  assert(file.game === 'mitznsimz-hold-the-line' && file.campaign && file.campaign.takings === 2000, 'the file holds the campaign');
  assert(/downloads/.test(await page.textContent('#campMsg')), 'it says where the file went');
  // a file that isn't a campaign is turned away, and nothing changes
  await page.setInputFiles('#impFile', { name: 'notes.json', mimeType: 'application/json', buffer: Buffer.from('{"hello":1}') });
  await page.waitForFunction(() => /isn’t a Hold the Line campaign/.test(document.getElementById('campMsg').textContent));
  // the campaign from the file, with different takings, replaces this one only when asked
  file.campaign.takings = 1234;
  await page.setInputFiles('#impFile', { name: 'c.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file)) });
  await page.waitForSelector('#btnReplace');
  const ask = await page.textContent('#overlay .panel');
  assert(/2,000 gold/.test(ask) && /1,234 gold/.test(ask), 'it shows both campaigns: ' + ask);
  await page.click('#btnKeep');
  assert(await page.evaluate(k => JSON.parse(localStorage.getItem(k)).takings, 'htl_campaign') === 2000, 'Keep changes nothing');
  await page.setInputFiles('#impFile', { name: 'c.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file)) });
  await page.click('#btnReplace');
  const st = await page.evaluate(k => [JSON.parse(localStorage.getItem(k)).takings, JSON.parse(localStorage.getItem(k + '.before-import')).takings], 'htl_campaign');
  assert(st[0] === 1234 && st[1] === 2000, 'imported, with the old campaign kept aside: ' + st);
  await page.click('#btnSettings'); // and the tavern behind shows the imported campaign
  await page.click('#btnBack');
  assert(/1,234/.test(await page.textContent('.takings')), 'the tavern shows the imported takings');
  // mid-battle, the tavern's Settings have no Export or Import
  await battle(page, 'cellar', 'warren', { auto: false });
  await page.click('#btnPause');
  await page.click('#overlay button:has-text("Back to the tavern")');
  await page.click('#btnSettings');
  assert(!(await page.$('#btnImport')), 'no Import while a battle is paused underneath');
  assert(!page.errors.length, page.errors.join('\n'));
  await page.ctx.close();
});
/* ---------- security (the Encounter Tracker audit's brief, December 2026) ---------- */
// one payload that breaks out of an attribute, one that stays inside CSS and adds a web address, and one whole element
const XSS_ATTR = 'x\');" data-xss="1" onfocus="window.__xss=1" y="';
const XSS_CSS = 'data:image/png;base64,AA\'), url(\'https://xss.invalid/x.png';
const XSS_TAG = '<img src="https://xss.invalid/i.png" data-xss="1" onerror="window.__xss=1">';
const XSS_NAME = '"><b data-xss=1>Bad cellar';
// counts every element that ever carries data-xss or an on… handler written by markup, from before the game's first line
const WATCH = `(() => { window.__xssSeen = 0; const bad = n => n.nodeType === 1 && (n.hasAttribute('data-xss') || [...n.attributes].some(a => /^on/i.test(a.name)) || n.querySelector('[data-xss]'));
  new MutationObserver(ms => { for (const m of ms) { if (m.type === 'attributes' && bad(m.target)) window.__xssSeen++; for (const n of m.addedNodes || []) if (bad(n)) window.__xssSeen++; } })
    .observe(document, { childList: true, subtree: true, attributes: true }); })()`;
const TRACKER = { enc_party: '{"players":["Nigel"]}', custom_monsters: '[{"name":"Grick"}]', custom_spells: '[]', _parser_payload: 'x', dev_enc_party: '{}', delve_save: '{"floor":3}' };
async function seedTracker(page) { await page.evaluate(t => { for (const k in t) localStorage.setItem(k, t[k]); }, TRACKER); }
async function trackerUntouched(page) {
  const now = await page.evaluate(keys => keys.map(k => localStorage.getItem(k)), Object.keys(TRACKER));
  assert(JSON.stringify(now) === JSON.stringify(Object.values(TRACKER)), 'another app’s storage changed: ' + JSON.stringify(now));
}
test('security: hostile values in storage and files show as text on every screen; nothing runs and nothing is fetched from another site', async () => {
  const page = await open({ campaign: true, before: [WATCH] }), hits = [];
  await page.route(/xss\.invalid/, r => { hits.push(r.request().url()); return r.abort(); });
  page.on('request', r => { const u = r.url(); if (!/^(data|blob):/.test(u) && new URL(u).origin !== new URL(page.url()).origin) hits.push(u); });
  await seedTracker(page);
  await page.evaluate(([A, C, T, N]) => {
    const camp = JSON.parse(localStorage.getItem(HTL_CAMPAIGN.KEY));
    camp.trophies.open = A; camp.trophies.firstPlans = C; camp.items = ['constructor', '__proto__', 'toString'];
    camp.seen.monsters.goblin = { slain: A }; camp.takings = T; camp.equip = {};
    let raw = JSON.stringify(camp).replace(/^\{/, '{"__proto__":{"polluted":1},"constructor":{"prototype":{"polluted":1}},');
    raw = raw.replace(/"equip":\{\}/, '"equip":{"__proto__":"x","constructor":"constructor"}');
    localStorage.setItem(HTL_CAMPAIGN.KEY, raw);
    const K = HTL_CELLARS, own = K.blank(), friend = K.blank();
    own.name = N; own.waves[0].name = A; own.waves[0].line = T; own.waves[1].line = C;
    friend.name = N; friend.waves[0].name = N; friend.waves[0].line = T; friend.waves[1].line = A;
    localStorage.setItem(HTL_CAMPAIGN.STORE.cellars, JSON.stringify([
      { id: 'cown1', saved: T, cellar: own, friend: false }, { id: A, saved: '2026-12-01', cellar: own, friend: false },
      { id: 'ffriend1', saved: '2026-12-02', cellar: friend, friend: true }, { id: 'cbad', saved: '', cellar: { rows: 'nope' } }]));
    localStorage.setItem(HTL_CAMPAIGN.STORE.settings, '{"__proto__":{"polluted":1},"sound":"' + 'x' + '","volume":"<b>","motion":"<b data-xss=1>","boardPx":"x","lit":false}');
    localStorage.setItem(HTL_CAMPAIGN.STORE.difficulty, 'constructor');
    localStorage.setItem(HTL_CAMPAIGN.STORE.won, JSON.stringify(['constructor', T]));
  }, [XSS_ATTR, XSS_CSS, XSS_TAG, XSS_NAME]);
  await page.reload(); await page.waitForFunction(() => window.HTL_VIEW);
  assert(await page.evaluate(() => Object.keys(camp.wins).length > 20), 'the hostile campaign still loads, cleaned');
  // every room, every tab of the trophy wall
  const rooms = await page.evaluate(() => [...document.querySelectorAll('#overlay .room[data-room]:not([disabled])')].map(b => b.dataset.room));
  for (const r of rooms) {
    await page.click('.room[data-room="' + r + '"]');
    if (r === 'trophies') for (const t of await page.$$eval('.tabs button', bs => bs.map(b => b.dataset.tab))) await page.click('.tabs button[data-tab="' + t + '"]');
    await page.reload(); await page.waitForFunction(() => window.HTL_VIEW);
  }
  // the drawing board: the list, the question before throwing one away, the editor and its waves
  await page.click('.room[data-room="board"]');
  assert((await page.$$('.cellar-list .item')).length === 3, 'the three readable cellars are listed, the broken one is not');
  assert((await page.textContent('.cellar-list')).includes(XSS_NAME), 'the cellar’s name shows as written');
  await page.click('.cellar-list [data-del="cown1"]'); await page.click('[data-keep]');
  await page.click('.cellar-list [data-open="cown1"]');
  assert(await page.inputValue('#edName') === XSS_NAME, 'the name sits in its box as written');
  assert(await page.inputValue('[data-wline="0"]') === XSS_TAG, 'and the wave’s line in its box');
  await page.click('#btnMine');
  // a friend’s cellar: the common room, the battle, the pause screen and the end
  await page.click('.cellar-list [data-open="ffriend1"]');
  assert((await page.textContent('#overlay .eyebrow')).includes(XSS_NAME), 'the common room names the cellar as written');
  await page.click('#btnGo'); await page.waitForFunction(() => HTL_VIEW.info().started);
  await page.click('#btnPause'); await page.waitForSelector('#btnResume');
  assert((await page.textContent('#overlay .eyebrow')).includes(XSS_NAME), 'the pause screen too');
  await page.click('#btnResume');
  if (await page.getAttribute('#btnAuto', 'aria-pressed') !== 'true') await page.click('#btnAuto');
  await page.evaluate(() => HTL_VIEW.speed(8));
  await playToEnd(page, 240000);
  assert((await page.textContent('#overlay .eyebrow')).includes(XSS_NAME), 'and the end of the battle');
  // a campaign file with the same: the question before it replaces this one
  await page.click('#btnChoose'); await page.click('#btnSettings');
  const file = { game: 'mitznsimz-hold-the-line', v: 1, saved: XSS_ATTR, campaign: JSON.parse(await page.evaluate(() => HTL_VIEW.camp())) };
  file.campaign.trophies.open = XSS_TAG;
  const text = JSON.stringify(file).replace('"campaign":{', '"campaign":{"__proto__":{"polluted":1},');
  await page.setInputFiles('#impFile', { name: 'c.json', mimeType: 'application/json', buffer: Buffer.from(text) });
  await page.waitForSelector('#btnReplace'); await page.click('#btnKeep');
  const after = await page.evaluate(() => ({ seen: window.__xssSeen, ran: window.__xss, polluted: ({}).polluted, set: JSON.stringify(SET), trophy: camp.trophies.open, items: camp.items }));
  assert(after.seen === 0, 'markup from the data reached the page ' + after.seen + ' times');
  assert(after.ran === undefined, 'a handler from the data ran');
  assert(after.polluted === undefined, 'an object prototype was changed');
  assert(after.trophy === 'earlier' && !after.items.length, 'the campaign was rebuilt: ' + JSON.stringify(after));
  assert(!/<b|polluted/.test(after.set), 'the settings were rebuilt: ' + after.set);
  assert(!hits.length, 'asked another site: ' + hits.join(', '));
  await trackerUntouched(page);
  assert(!page.errors.length, page.errors.join('\n'));
  await page.ctx.close();
});
test('security policy: the page carries one, script written into the page does not run, and it can fetch nothing', async () => {
  const page = await open();
  const csp = await page.getAttribute('meta[http-equiv="Content-Security-Policy"]', 'content');
  const dir = n => (csp.split(';').map(d => d.trim()).find(d => d.startsWith(n + ' ')) || '');
  assert(dir('script-src') === "script-src 'self'" && dir('connect-src') === "connect-src 'none'" && dir('default-src') === "default-src 'none'", 'the policy: ' + csp);
  const r = await page.evaluate(async () => {
    let refused = 0; document.addEventListener('securitypolicyviolation', () => refused++);
    const box = document.createElement('div'); box.innerHTML = '<button id="xssBtn" onclick="window.__clicked=1">x</button><img src="x" onerror="window.__clicked=2">';
    document.body.appendChild(box); document.getElementById('xssBtn').click();
    const s = document.createElement('script'); s.textContent = 'window.__inline = 1'; document.body.appendChild(s);
    let fetched = 'refused'; try { await fetch('https://example.com/'); fetched = 'fetched'; } catch (e) { /* refused */ }
    await new Promise(ok => setTimeout(ok, 300)); box.remove(); s.remove();
    return { clicked: window.__clicked, inline: window.__inline, fetched, refused };
  });
  assert(r.clicked === undefined && r.inline === undefined, 'script written into the page ran: ' + JSON.stringify(r));
  assert(r.fetched === 'refused' && r.refused >= 3, 'the browser did not refuse: ' + JSON.stringify(r));
  await page.ctx.close();
});
test('storage: a browser as 1.10.3 left it moves to the htl_ keys once, everything loads unchanged, and no other app’s keys are touched', async () => {
  const live = JSON.parse(fs.readFileSync(path.join(__dirname, 'live-1.10.3.json'), 'utf8')).storage;
  const seed = `(() => { if (sessionStorage.getItem('old-seeded')) return; sessionStorage.setItem('old-seeded', '1'); localStorage.clear();
    const s = ${JSON.stringify(Object.assign({}, live, TRACKER))}; for (const k in s) localStorage.setItem(k, s[k]); })()`;
  const page = await open({ before: [seed] });
  const moved = to => to === 'htl-settings-v1' ? 'htl_settings' : 'htl_' + to.slice('mitzsimz.holdTheLine.'.length);
  const read = () => page.evaluate(keys => keys.map(k => localStorage.getItem(k)), Object.keys(live).map(moved).concat(Object.keys(live)));
  let got = await read();
  Object.keys(live).forEach((k, i) => assert(got[i] === live[k], moved(k) + ' did not come through unchanged'));
  assert(got.slice(Object.keys(live).length).every(v => v === null), 'old keys are left behind');
  assert(await page.evaluate(() => HTL_VIEW.camp()) === live['mitzsimz.holdTheLine.campaign'], 'the campaign loads as it was saved');
  assert(/1,234/.test(await page.textContent('#overlay .takings')), 'the takings show');
  await page.reload(); await page.waitForFunction(() => window.HTL_VIEW);
  got = await read();
  Object.keys(live).forEach((k, i) => assert(got[i] === live[k], 'a second load changed ' + moved(k)));
  await page.click('.room[data-room="board"]');
  assert((await page.$$('.cellar-list .item')).length === 2, 'both cellars are on the drawing board');
  const keys = await page.evaluate(() => Object.keys(localStorage).sort());
  assert(keys.every(k => k.startsWith('htl_') || k in { enc_party: 1, custom_monsters: 1, custom_spells: 1, _parser_payload: 1, dev_enc_party: 1, delve_save: 1 }), 'keys: ' + keys.join(', '));
  await trackerUntouched(page);
  assert(!page.errors.length, page.errors.join('\n'));
  await page.ctx.close();
});
test('after one visit the game installs to the home screen and plays with no connection', async () => {
  const page = await open({ offline: true });
  // read from outside the page: the page itself may fetch nothing (its security policy, connect-src 'none')
  const manUrl = await page.evaluate(() => document.querySelector('link[rel=manifest]').href), man = await (await page.request.get(manUrl)).json();
  assert(man.start_url === './' && man.display === 'standalone' && man.icons.some(i => i.sizes === '512x512' && i.purpose === 'maskable'), 'the manifest');
  for (const i of man.icons) assert((await page.request.get(new URL(i.src, manUrl).href)).status() === 200, 'icon ' + i.src);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 10000 });
  await page.ctx.setOffline(true);
  await page.reload();
  await page.waitForFunction(() => window.HTL_VIEW, null, { timeout: 10000 });
  assert((await info(page)).version, 'the game loads offline');
  await battle(page, 'cellar', 'warren');
  await page.waitForFunction(() => window.HTL_VIEW.info().time > 3, null, { timeout: 20000 });
  assert(!page.errors.filter(e => !/Failed to load resource|fonts/.test(e)).length, page.errors.join('\n'));
  await page.ctx.setOffline(false);
  await page.ctx.close();
});
test('every room of the tavern opens, and every game in the back room starts, with no errors', async () => {
  const page = await open({ w: 1280, h: 800, campaign: true });
  const rooms = await page.evaluate(() => [...document.querySelectorAll('#overlay .room[data-room]:not([disabled])')].map(b => b.dataset.room));
  assert(rooms.length >= 6, 'rooms open in a full campaign: ' + rooms.join(', '));
  for (const r of rooms) {
    await page.click('.room[data-room="' + r + '"]');
    assert(await page.evaluate(() => !document.getElementById('overlay').hidden && !!document.getElementById('ovTitle')), 'the ' + r + ' did not open');
    await page.reload(); await page.waitForFunction(() => window.HTL_VIEW);
  }
  await page.click('.room[data-room="games"]');
  const modes = await page.evaluate(() => [...document.querySelectorAll('#overlay .room[data-mode]')].map(b => b.dataset.mode));
  assert(modes.length >= 5, 'games in the back room: ' + modes.join(', '));
  for (const m of modes) {
    await page.click('.room[data-mode="' + m + '"]');
    const started = () => page.evaluate(() => window.HTL_VIEW.info().started);
    for (let i = 0; i < 3 && !(await started()) && !(await page.$('#overlay:not([hidden]) #btnGo')); i++) { // a game may ask one more thing first: take the first offer
      const next = await page.$('#overlay:not([hidden]) .room:not([disabled]), #overlay:not([hidden]) .battle:not([disabled]), #overlay:not([hidden]) .btnrow button.primary:not([disabled])');
      if (!next) break; await next.click();
    }
    if (!(await started())) { // most games go through the common room; Reverse starts as soon as a cellar is picked
      const go = await page.$('#overlay:not([hidden]) #btnGo:not([disabled])');
      assert(go, m + ': no way into a battle');
      await go.click();
    }
    await page.waitForFunction(() => window.HTL_VIEW.info().started, null, { timeout: 5000 });
    await page.waitForTimeout(1500);
    await page.reload(); await page.waitForFunction(() => window.HTL_VIEW);
    await page.click('.room[data-room="games"]');
  }
  assert(!page.errors.length, 'errors: ' + page.errors.join(' | '));
  await page.ctx.close();
});

/* ---------- menus ---------- */
test('a menu stops the board redrawing: no blur, it settles, and a resize redraws it once', async () => {
  const page = await open({ w: 1440, h: 900, dpr: 2, campaign: true });
  await battle(page, 'cellar', 'vaults', { auto: false });
  await page.click('#btnPause');
  const blur = await page.evaluate(() => getComputedStyle(document.getElementById('overlay')).backdropFilter || 'none');
  assert(blur === 'none', 'the menu blurs the board: ' + blur);
  await page.waitForTimeout(2000); // it finishes what's moving
  const t0 = (await info(page)).time;
  await page.click('#overlay button:has-text("Settings")'); await page.waitForTimeout(800);
  assert((await info(page)).time === t0, 'the battle ran on under a menu');
  const a = (await info(page)).draws; await page.waitForTimeout(1000); const b = (await info(page)).draws;
  assert(b === a, 'the board kept redrawing under the menu: ' + (b - a) + ' draws in a second');
  await page.setViewportSize({ width: 1200, height: 800 }); await page.waitForTimeout(400);
  const c = (await info(page)).draws;
  assert(c > b, 'a resize under the menu redraws the board');
  await page.waitForTimeout(2200); const d = (await info(page)).draws; await page.waitForTimeout(800);
  assert((await info(page)).draws === d, 'and then it rests again');
  await page.ctx.close();
});

/* ---------- the board's pixels ---------- */
test('the board keeps to its pixel budget: about a million in Safari, 4.2 million elsewhere, full sharpness when it fits', async () => {
  const s = await open({ w: 1440, h: 900, dpr: 2, ua: SAFARI });
  let i = await info(s);
  assert(i.webkit && i.board[0] * i.board[1] <= 1.1e6 && i.dpr >= 1, 'Safari on a laptop: ' + i.board + ' at ' + i.dpr);
  await s.ctx.close();
  const p = await open({ w: 390, h: 844, dpr: 3, ua: SAFARI.replace('Macintosh; Intel Mac OS X 10_15_7', 'iPhone; CPU iPhone OS 18_1 like Mac OS X') });
  i = await info(p);
  assert(i.board[0] * i.board[1] <= 1.1e6 && i.dpr > 1.5, 'an iPhone stays sharp on its small board: ' + i.board + ' at ' + i.dpr);
  await p.ctx.close();
  const c = await open({ w: 1440, h: 900, dpr: 2, ua: CHROME });
  i = await info(c);
  assert(!i.webkit && i.board[0] * i.board[1] > 2e6 && i.board[0] * i.board[1] <= 4.3e6, 'Chrome on a laptop: ' + i.board + ' at ' + i.dpr);
  await c.ctx.close();
});

test('on a slow browser the board drops to what it can draw within a few seconds, and remembers', async () => {
  const page = await open({ w: 1728, h: 1117, dpr: 2, campaign: true, before: [SLOW(9)] });
  const start = await info(page);
  await battle(page, 'cellar', 'lair');
  await page.waitForTimeout(4000);
  const now = await info(page), px = now.board[0] * now.board[1];
  assert(px < 0.6 * start.board[0] * start.board[1] && now.dpr >= 1, 'the board did not drop: ' + start.board + ' -> ' + now.board);
  assert(await saved(page), 'the level is saved for next time');
  await page.reload(); await page.waitForFunction(() => window.HTL_VIEW); await page.waitForTimeout(300);
  const again = await info(page);
  assert(near(again.board[0] * again.board[1], px, px * 0.1), 'after a reload it starts at the saved level: ' + again.board);
  await page.ctx.close();
});

test('a battery saver holding frames to 30 a second is left alone, and so is a fast browser', async () => {
  for (const before of [[CAP30], []]) {
    const page = await open({ w: 1728, h: 1117, dpr: 2, campaign: true, before });
    await battle(page, 'cellar', 'lair');
    const start = await info(page); // the board's size in battle (the HUD takes a little room)
    await page.waitForTimeout(5000);
    const now = await info(page);
    assert(now.dpr === start.dpr && now.board[0] === start.board[0], (before.length ? 'capped' : 'fast') + ': the board changed ' + start.board + ' at ' + start.dpr + ' -> ' + now.board + ' at ' + now.dpr);
    assert(!(await saved(page)), (before.length ? 'capped' : 'fast') + ': a level was saved');
    await page.ctx.close();
  }
});

test('a slow browser still plays the battle at the right speed', async () => {
  const page = await open({ w: 1728, h: 1117, dpr: 2, campaign: true, before: [SLOW(30)] });
  await battle(page, 'cellar', 'lair');
  await page.waitForTimeout(1500);
  const a = await page.evaluate(() => [window.HTL_VIEW.info().time, performance.now()]);
  await page.waitForTimeout(3000);
  const b = await page.evaluate(() => [window.HTL_VIEW.info().time, performance.now()]);
  const rate = (b[0] - a[0]) / ((b[1] - a[1]) / 1000);
  assert(rate > 0.9 && rate < 1.1, 'game time ran at ' + rate.toFixed(2) + ' of real time');
  await page.ctx.close();
});

/* ---------- what the board draws with ---------- */
test('a battle draws without the calls Safari is slow at, from bitmaps, and builds only the minis it needs', async () => {
  const COUNT = `(() => { window.__calls = { dash: 0, filter: 0, bitmaps: 0 }; const P = CanvasRenderingContext2D.prototype;
    const sd = P.setLineDash; P.setLineDash = function (a) { if (this.canvas && this.canvas.id === 'board' && a && a.length) window.__calls.dash++; return sd.apply(this, arguments); };
    const fd = Object.getOwnPropertyDescriptor(P, 'filter'); Object.defineProperty(P, 'filter', { get: fd.get, set(v) { if (this.canvas && this.canvas.id === 'board') window.__calls.filter++; fd.set.call(this, v); } });
    const cb = window.createImageBitmap; window.createImageBitmap = function () { window.__calls.bitmaps++; return cb.apply(this, arguments); }; })()`;
  const page = await open({ w: 1440, h: 900, dpr: 1, campaign: true, before: [COUNT] });
  await battle(page, 'cellar', 'vaults', { auto: false }); // between waves: the marching routes are showing
  await page.waitForTimeout(2500);
  const calls = await page.evaluate(() => window.__calls), i = await info(page);
  assert(calls.dash === 0, 'canvas line dashes: ' + calls.dash);
  assert(calls.filter === 0, 'the canvas filter was touched ' + calls.filter + ' times with no mini turned to stone');
  assert(calls.bitmaps > 0, 'nothing was drawn from a bitmap');
  assert(i.sprites > 0 && i.sprites < i.monsterTypes, 'minis built: ' + i.sprites + ' of ' + i.monsterTypes + ' monster types');
  await page.ctx.close();
});

test('on a wide board the two sides face each other', async () => {
  const page = await open({ w: 1440, h: 900, campaign: true });
  await battle(page, 'cellar', 'vaults', { auto: false });
  const wrong = await page.evaluate(() => { const f = window.HTL_VIEW.faces, P = window.HTL;
    return Object.keys(P.MONSTERS).filter(t => f(t) !== 'left').concat(Object.keys(P.HEROES).filter(t => f(t) !== 'right' || f(t, null, 'm') !== 'right' || f(t, null, 'f') !== 'right'), f('druid', 'bear') !== 'right' ? ['druid as a bear'] : []); });
  assert(!wrong.length, 'facing the wrong way: ' + wrong.join(', '));
  await page.ctx.close();
});

test('heroes take turns as him and her on the board, unless the common room fixes one', async () => {
  const page = await open({ w: 1440, h: 900, campaign: true });
  await battle(page, 'cellar', 'vaults', { auto: false });
  const placeFour = type => page.evaluate(t => { S.gold = 9999; for (let l = 0; l < 4; l++) HTL.place(S, t, l, t === 'ranger' ? 0 : 1); }, type);
  await placeFour('fighter'); await page.waitForTimeout(400);
  const mixed = (await page.evaluate(() => HTL_VIEW.skins())).filter(k => k.startsWith('fighter'));
  assert(mixed.length === 4 && mixed.every((k, i) => i === 0 || k !== mixed[i - 1]) && /~[mf]$/.test(mixed[0]), 'four fighters, taking turns: ' + mixed);
  await page.evaluate(() => { LOOKS.ranger = 'f'; }); await placeFour('ranger'); await page.waitForTimeout(400);
  const hers = (await page.evaluate(() => HTL_VIEW.skins())).filter(k => k.startsWith('ranger'));
  assert(hers.length === 4 && hers.every(k => k === 'ranger~f'), 'fixed to her: ' + hers);
  assert(!page.errors.length, page.errors.join('\n'));
  await page.ctx.close();
});
test('the board image has rounded corners and is fully opaque inside them', async () => {
  const page = await open({ w: 1280, h: 800, campaign: true });
  await battle(page, 'cellar', 'vaults', { auto: false });
  await page.waitForTimeout(500);
  const a = await page.evaluate(() => { const c = document.getElementById('board'), g = c.getContext('2d');
    return { corner: g.getImageData(1, 1, 1, 1).data[3], middle: g.getImageData(c.width >> 1, c.height >> 1, 1, 1).data[3] }; });
  assert(a.corner === 0, 'the corner is not cut: alpha ' + a.corner);
  assert(a.middle === 255, 'the board is see-through in the middle: alpha ' + a.middle);
  await page.ctx.close();
});

test('the page around the board stays still: the board on its own layer, the grain painted once, no needless writes', async () => {
  const page = await open({ w: 1280, h: 800, campaign: true });
  const css = await page.evaluate(() => ({
    body: getComputedStyle(document.body).backgroundImage, grain: getComputedStyle(document.body, '::before').backgroundImage,
    board: getComputedStyle(document.getElementById('board')).willChange, clip: getComputedStyle(document.querySelector('.board')).overflow
  }));
  assert(css.body === 'none' && /gradient/.test(css.grain), 'the grain should be on body::before, not the body: ' + JSON.stringify(css));
  assert(css.board === 'transform' && css.clip !== 'hidden', 'the board should be its own layer and not clipped: ' + JSON.stringify(css));
  await battle(page, 'cellar', 'vaults');
  await page.evaluate(() => { window.__same = 0; new MutationObserver(rs => { for (const r of rs) if (r.oldValue === r.target.getAttribute(r.attributeName)) window.__same++; })
    .observe(document.body, { subtree: true, attributes: true, attributeOldValue: true, attributeFilter: ['aria-pressed', 'disabled', 'data-cool', 'style', 'class'] }); });
  await page.waitForTimeout(2500);
  const same = await page.evaluate(() => window.__same);
  assert(same === 0, same + ' writes that changed nothing in 2.5 seconds of battle');
  await page.ctx.close();
});

test('Frame timings show in a battle only when switched on', async () => {
  for (const on of [true, false]) {
    const page = await open({ campaign: true, settings: { sound: false, perf: on } });
    await battle(page, 'cellar', 'vaults');
    await page.waitForTimeout(1200);
    const box = await page.evaluate(() => { const b = document.getElementById('perf'); return b ? b.textContent : null; });
    assert(on ? /fps/.test(box || '') : box === null, 'Frame timings ' + (on ? 'on' : 'off') + ': ' + box);
    await page.ctx.close();
  }
});

/* ---------- a campaign to its end ---------- */
test('winning the last battle of the house shows the Ko-fi line, an ordinary win does not, and every trophy feat is passed on', async () => {
  const page = await open({ w: 1280, h: 800, campaign: true });
  await page.evaluate(() => { const C = window.HTL_CAMPAIGN, rec = C.record; C.record = function (c, md) { window.__recorded = JSON.parse(JSON.stringify(md)); return rec.apply(this, arguments); }; });
  await battle(page, 'house', 'attic', { diff: 'easy', speed: 8 });
  assert(await playToEnd(page) === 'won', 'Simz lost the Attic on Easy');
  const asked = new Set([...fs.readFileSync(path.join(ROOT, 'campaign.js'), 'utf8').matchAll(/s\.feats\.(\w+)/g)].map(m => m[1]));
  const feats = await page.evaluate(() => window.__recorded && window.__recorded.feats);
  assert(feats, 'the battle handed no feats to the campaign');
  const missing = [...asked].filter(k => !(k in feats));
  assert(!missing.length, 'trophy feats never passed on: ' + missing.join(', '));
  assert(/Enjoying it\? Buy Pete some dice/.test(await supportLine(page) || ''), 'no Ko-fi line after the last house battle');
  await page.click('#btnChoose');
  await battle(page, 'cellar', 'warren', { diff: 'easy', speed: 8 });
  assert(await playToEnd(page) === 'won', 'Simz lost the Warren on Easy');
  assert(await supportLine(page) === null, 'an ordinary win shows the support line');
  assert(!page.errors.length, 'errors: ' + page.errors.join(' | '));
  await page.ctx.close();
});

/* ---------- run ---------- */
(async () => {
  const server = await serve();
  url = 'http://127.0.0.1:' + server.address().port + BASE;
  browser = await chromium.launch();
  let passed = 0, failed = 0; const t0 = Date.now();
  const only = process.argv.indexOf('--only') > 0 ? process.argv[process.argv.indexOf('--only') + 1] : null; // run the tests whose names contain this
  for (const t of tests.filter(t => !only || t.name.includes(only))) {
    try { await t.fn(); passed++; console.log('  ok   ' + t.name); }
    catch (e) { failed++; console.log('  FAIL ' + t.name + '\n       ' + String(e && e.message || e).split('\n')[0]); }
  }
  await browser.close(); server.close();
  console.log(passed + ' passed, ' + failed + ' failed (' + ((Date.now() - t0) / 1000).toFixed(0) + ' s)');
  process.exit(failed ? 1 : 0);
})();
