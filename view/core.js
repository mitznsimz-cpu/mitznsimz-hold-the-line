// Hold the Line: view/core.js. The view's setup: settings, the battle state it draws, and laying the board out to fit the window.
// The view's files are plain scripts that share one scope, loaded in order by index.html (see README, "How it fits together").
'use strict';

const $ = id => document.getElementById(id);
const TAU = Math.PI * 2;
const PACK = HTL.PACK, ROUND = HTL.ROUND;
const trayFor = party => party.concat(HTL.DEFENDER_TYPES); // the party, then the cheap defenders that are always to hand
// what the tray holds: your monsters in Reverse, the bench in a puzzle, otherwise the party and the defenders
const trayOrder = () => { const rv = HTL.battle(S).reverse; return rv ? rv.pool.concat(rv.boss ? [rv.boss] : []) : S.free ? Object.keys(S.free) : trayFor(S.loadout || HTL.HERO_TYPES); };
let HERO_ORDER = trayFor(HTL.HERO_TYPES.slice(0, HTL.PARTY));
// a hero stands as his figure or hers (minis 2.5.0 has both for every hero); the campaign remembers which
let LOOKS = {};
const herFigure = fig => { const root = (MitzMinis.id(fig) || fig).replace(/\.m$/, ''); return MitzMinis.has(root + '.f') ? root + '.f' : null; };
// A figure key is a type, or a hero's type with the look it stands in: 'fighter~f' her figure, 'fighter~m' his. A plain
// type follows the tavern's choice (LOOKS), and him where the choice is both.
const lookKey = key => { const i = key.indexOf('~'); return i < 0 ? [key, ''] : [key.slice(0, i), key.slice(i + 1)]; };
const figType = key => { const [type, lk] = lookKey(key); const fig = (PACK.heroes[type] && PACK.heroes[type].figure) || (PACK.monsters[type] && PACK.monsters[type].figure) || type; return (lk || LOOKS[type]) === 'f' && PACK.heroes[type] && !PACK.heroes[type].figure ? herFigure(fig) || fig : fig; };
// The look a hero placed now stands in: his or hers as the tavern chose, or, where the choice is both (the default),
// each kind of hero takes turns, the first of a battle either at random. peek: which the next one will be, without
// taking the turn. View only: the rules never see a look.
let lookTurn = {};
function skinFor(type, peek) {
  if (!canLook(type)) return type;
  if (LOOKS[type] === 'f' || LOOKS[type] === 'm') return type + '~' + LOOKS[type];
  if (!(type in lookTurn)) lookTurn[type] = Math.random() < 0.5 ? 'm' : 'f';
  const lk = lookTurn[type];
  if (!peek) lookTurn[type] = lk === 'm' ? 'f' : 'm';
  return type + '~' + lk;
}
// on a board that runs left to right, heroes look right and monsters look left (see SPRL)
const canLook = type => !!(PACK.heroes[type] && !PACK.heroes[type].figure && herFigure(type));
const facesLeft = type => { const f = TableMinis.figure(figType(type)); return !!(f && f.sculpt && f.sculpt.face === 'left'); };
// a borrowed figure stands on a hero base; a figure the library doesn't have yet shows as the proxy, on its side's base
const figOpts = key => { const type = lookKey(key)[0]; return (PACK.heroes[type] && PACK.heroes[type].figure) || !TableMinis.has(figType(key)) ? { faction: PACK.heroes[type] ? 'hero' : 'monster' } : undefined; };
const TICK = 0.05;
/* Text that came from outside the game's own code (a file, this browser's storage, a cellar someone shared) is shown as
   text, never as markup: every such string goes through esc() on its way into the page, and numbers through num(). */
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const num = n => (Number.isFinite(+n) ? +n : 0);
const reduceMotion = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
// table settings, one viewer's own: sound, motion, and every effect that can be switched off
// this game's keys in the browser's storage, moved once from their old names (campaign.js: the storage)
try { HTL_CAMPAIGN.moveOldKeys(window.localStorage); } catch (e) { /* storage switched off: nothing to move */ }
const SET_KEY = HTL_CAMPAIGN.STORE.settings;
const SET_DEFAULT = { sound: true, volume: 0.7, motion: reduceMotion ? 'reduced' : 'full', hitstop: true, tumble: true, bits: true, paws: true, torch: true, poses: true, motes: true, lit: true, floors: true };
// stored settings are rebuilt, not trusted: each known one of the right kind, the rest dropped (another page on this address can write here)
function cleanSettings(raw) {
  const out = Object.assign({}, SET_DEFAULT);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const k of Object.keys(SET_DEFAULT)) if (typeof SET_DEFAULT[k] === 'boolean' && typeof raw[k] === 'boolean') out[k] = raw[k];
  if (typeof raw.volume === 'number' && isFinite(raw.volume)) out.volume = Math.max(0, Math.min(1, raw.volume));
  if (raw.motion === 'full' || raw.motion === 'reduced') out.motion = raw.motion;
  if (typeof raw.boardPx === 'number' && isFinite(raw.boardPx) && raw.boardPx > 0) out.boardPx = Math.round(raw.boardPx); // the board's pixel budget, learnt on slow devices
  if (raw.perf === true) out.perf = true; // the frame timings, for Pete: switched on by hand
  return out;
}
const SET = (() => { try { return cleanSettings(JSON.parse(localStorage.getItem(SET_KEY) || '{}')); } catch (e) { return Object.assign({}, SET_DEFAULT); } })();
function saveSettings() { try { localStorage.setItem(SET_KEY, JSON.stringify(SET)); } catch (e) { /* not remembered: fine */ } }
const calm = () => SET.motion === 'reduced';
const motionLevel = () => (calm() ? 0.35 : 1);
const SND = MitzSound.create({ enabled: SET.sound, volume: SET.volume });
const sfx = (name, gain) => { if (SET.sound) SND.play(name, gain == null ? undefined : { gain }); };
// what each mini is made of, for what flies off it when struck: the shared library says (minis 2.3 carries the map)
const materialOf = type => (MitzMinis.material ? MitzMinis.material(figType(type)) : 'flesh');
const matOf = sp => (sp.stone ? 'stone' : materialOf(sp.type));
// how each one falls: constructs and the bony crumble, spirits drift up, oozes melt; the rest topple, and the cats tidy up
const DEATH = { animatedArmour: 'crumble', ironSentinel: 'crumble', clayGolem: 'crumble', stoneColossus: 'crumble', gargoyle: 'crumble', skeleton: 'crumble', skelArcher: 'crumble', risen: 'crumble', boneTitan: 'crumble',
  barricade: 'crumble', ballista: 'crumble', font: 'crumble', wraith: 'drift', shadeWisp: 'drift', emberWisp: 'drift', shade: 'drift', gloom: 'melt', gelCube: 'melt' };
const HIT_SOUND = { metal: 'clang', bone: 'crack', stone: 'crack', wood: 'crack', ooze: 'squish', spirit: 'whiff', ember: 'thud', flesh: 'thud' };
const VERSION = '1.11.0'; // shown in the credits, so testers can say which version they were playing
const UIF = '"Barlow Semi Condensed", "Arial Narrow", Arial, sans-serif';

const cv = $('board'), ctx = cv.getContext('2d');
const tcv = $('track'), tctx = tcv.getContext('2d');

let S = null, acc = 0, speed = 1, diceOn = true, paused = false, started = false, autoOn = false, lastAutoRound = -1;
let selected = null, hover = null, lastTs = 0, drawCount = 0; // drawCount: boards drawn, for the browser tests
// Safari, and every browser on an iPhone or iPad (they're all Safari underneath), draws a canvas much more slowly than
// Chrome or Firefox: on a Mac laptop a full-window board at 2x ran at 17 frames a second and at 1x at 58. So WebKit
// starts with a budget of about a million board pixels (1x to 1.14x on a laptop window, nearer 2x on a phone).
const WEBKIT = (() => { try { const ua = navigator.userAgent; return /AppleWebKit/.test(ua) && !/Chrome|Chromium|Edg|OPR|SamsungBrowser/.test(ua); } catch (e) { return false; } })();
const BOARD_PIXELS = WEBKIT ? 1.0e6 : 4.2e6;
// How many board pixels this browser draws smoothly, learned in battle and remembered. Some browsers slow down in a big
// window: when frames come slowly, the board is drawn softer (never below the screen's own 1x), and a smaller
// window that fits the budget keeps full sharpness.
const boardBudget = () => Math.min(BOARD_PIXELS, SET.boardPx > 0 ? SET.boardPx : BOARD_PIXELS);
const pace = { last: 0, gaps: [], from: 0, counting: false };
let coveredAt = 0, coveredFor = null; // when a menu last covered the board, and what was drawn under it
const WON_KEY = HTL_CAMPAIGN.STORE.won;
function loadWon() { try { const v = JSON.parse(localStorage.getItem(WON_KEY) || '[]'); return Array.isArray(v) ? v.filter(x => typeof x === 'string').slice(0, 200) : []; } catch (e) { return []; } }
let L = null, boardCache = null, V = null;
const SPR = {}, SPRW = {}, SPRS = new Map(); // sprites, their white hit-flash silhouettes, and shaded copies for dark battles
const PASS_FLOOR = '.~^+DH=G'; // squares a barrel rolls along
const SPRP = new Map(); // posed sprites (minis 2.4.0), by type|pose: { sp, white }, or null when the figure has no such pose
// Minis to turn round on a left-to-right board, so the two sides face each other: heroes sculpted facing left, and
// monsters sculpted facing right. '__bear' is a druid in wild shape, who fights as a hero. Filled by buildSprites().
const SPRL = new Set();
const turned = sp => L.horiz && SPRL.has(spriteKey(sp));

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const clock = () => (S ? S.time + acc : 0);

function resetView() {
  lookTurn = {}; // each battle starts the turns afresh
  V = { sprites: new Map(), fx: [], pops: [], coins: [], impacts: [], scorch: [], tavern: [], bad: [],
    shake: null, fireballAt: {}, bounty: {}, hitAt: {}, swing: {}, seen: new Set(), pawTurn: 0, now: 0, feats: freshFeats(), recorded: false, result: null };
}

/* ---------- layout and board mapping ---------- */
function currentMap() { return S ? HTL.mapOf(S) : HTL.MAPS.classic; }
function layout() {
  const wrap = $('boardWrap');
  const W = Math.max(1, wrap.clientWidth), H = Math.max(1, wrap.clientHeight);
  // the board's pixels have a budget: past about four million, a big screen gains little sharpness and every frame pays
  const dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 2.5, Math.sqrt(boardBudget() / (W * H))));
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  const M = currentMap(), MW = M.w, MH = M.h; // squares along a row, and rows
  const horiz = W > H * 1.15;
  const TAV = 0.7, TOP = 0.55, PAD = 0.12;
  let cell, ox, oy;
  if (horiz) {
    cell = Math.floor(Math.min(W / (TAV + MW + PAD * 2), H / (MH + TOP + PAD)));
    ox = Math.round((W - (TAV + MW) * cell) / 2);
    oy = Math.round((H - MH * cell) / 2 + TOP * cell / 2);
  } else {
    cell = Math.floor(Math.min(W / (MH + PAD * 2), H / (TOP + MW + TAV + PAD)));
    ox = Math.round((W - MH * cell) / 2);
    oy = Math.round((H - (MW + TAV) * cell) / 2 + TOP * cell / 2);
  }
  cell = Math.max(cell, 12);
  L = { W, H, dpr, horiz, cell, ox, oy, TAV, MW, MH, map: M, pillars: [], dark: isDark() };
  // two torches on the tavern wall light the mat and throw the minis' shadows away from the tavern
  L.torches = horiz ? [0.22, 0.78].map(f => ({ x: ox + TAV * cell, y: oy + MH * cell * f })) : [0.22, 0.78].map(f => ({ x: ox + MH * cell * f, y: oy + MW * cell }));
  for (let l = 0; l < MH; l++) for (let q = 0; q < MW; q++) if (M.rows[l][q] === '#') L.pillars.push({ lane: l, sq: q });
  buildBoard();
  buildSprites();
  PILLAR = renderPillar(L.cell * L.dpr);
  coveredFor = null; // redraw the board, even under a menu
  pace.last = 0; pace.from = 0; pace.counting = false; // and judge its pace afresh
  warmSprites();
  setupMotes();
}
// this battle's heroes and monsters, drawn when the board is laid out rather than mid-fight; anything else (a summons,
// a monster the Reverse player sends) is drawn the first time it's needed
function warmSprites() {
  if (!S) return;
  const types = new Set(HERO_ORDER);
  const waves = JSON.stringify(HTL.battle(S).waves || []), re = /([A-Za-z]+):/g; let m;
  while ((m = re.exec(waves))) if (PACK.monsters[m[1]]) types.add(m[1]);
  const keys = [...types].filter(t => PACK.heroes[t] || PACK.monsters[t]).flatMap(t => (canLook(t) ? [t + '~m', t + '~f'] : [t])); // both looks of a hero
  for (const k of keys) { spr(k); sprW(k); }
  lightPoses(keys);
}
function gpos(lane, sq) {
  const c = L.cell;
  if (L.horiz) return { x: L.ox + L.TAV * c + (sq + 0.5) * c, y: L.oy + (lane + 0.5) * c };
  return { x: L.ox + (lane + 0.5) * c, y: L.oy + (L.MW - 1 - sq + 0.5) * c };
}
function laneVec(sign) { // screen direction along a lane; sign +1 points toward the dungeon
  return L.horiz ? { x: sign, y: 0, lean: sign } : { x: 0, y: -sign, lean: 0 };
}
function squareAt(px, py) {
  const c = L.cell; let lane, sq;
  if (L.horiz) { lane = Math.floor((py - L.oy) / c); sq = Math.floor((px - L.ox - L.TAV * c) / c); }
  else { lane = Math.floor((px - L.ox) / c); sq = L.MW - 1 - Math.floor((py - L.oy) / c); }
  if (lane < 0 || lane >= L.MH || sq < 0 || sq >= L.MW) return null;
  return { lane, sq };
}
function matRect() { const c = L.cell; return L.horiz ? { x: L.ox + L.TAV * c, y: L.oy, w: L.MW * c, h: L.MH * c } : { x: L.ox, y: L.oy, w: L.MH * c, h: L.MW * c }; }
function tavRect() { const c = L.cell; return L.horiz ? { x: L.ox, y: L.oy, w: L.TAV * c, h: L.MH * c } : { x: L.ox, y: L.oy + L.MW * c, w: L.MH * c, h: L.TAV * c }; }
// a corner of the grid: lb counts row edges from the top row, qb counts square edges from the tavern
function corner(lb, qb) { const c = L.cell; return L.horiz ? { x: L.ox + (L.TAV + qb) * c, y: L.oy + lb * c } : { x: L.ox + lb * c, y: L.oy + (L.MW - qb) * c }; }
function cellAt(lane, sq) { const m = L.map; return lane >= 0 && lane < m.h && sq >= 0 && sq < m.w ? m.rows[lane][sq] : ' '; }
const inMap = ([lane, sq]) => lane >= 0 && lane < L.MH && sq >= 0 && sq < L.MW;
const LEDGE = 0.12; // how far a raised ledge lifts what stands on it, in squares
// the square on each side of a square as it appears on screen
function screenNear(lane, sq) {
  return L.horiz ? { up: [lane - 1, sq], down: [lane + 1, sq], left: [lane, sq - 1], right: [lane, sq + 1] }
                 : { up: [lane, sq + 1], down: [lane, sq - 1], left: [lane - 1, sq], right: [lane + 1, sq] };
}
function sqRect(lane, sq) { const p = gpos(lane, sq), c = L.cell; return { x: p.x - c / 2, y: p.y - c / 2, w: c, h: c }; }
function rrPath(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
