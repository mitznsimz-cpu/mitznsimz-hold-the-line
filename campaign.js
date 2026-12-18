/* Hold the Line campaign (the save is version 1): the Cat & Mouse's progress between battles.
   Battles open in order and earn 1 to 3 stars for lives kept; wins pay takings that buy the tavern's upgrades; heroes join
   along the way; trophies reward feats; the trophy wall fills in as monsters are met.
   Pure: no page and no clock. The game hands in its storage and today's date, so Node can test every rule here.
   Loaded after the rules (it reads HTL). */
var HTL_CAMPAIGN = (function (HTL) {
  'use strict';
  /* What the game keeps in this browser. Every Mitz & Simz app on mitznsimz-cpu.github.io shares one storage, so every
     key of this game starts with PREFIX, and it never reads, writes or clears a key without it: the Encounter Tracker's
     (enc_*, custom_monsters, custom_spells, _parser_payload and their dev_ copies) least of all. Before 1.10.4 the keys
     were mitzsimz.holdTheLine.* and htl-settings-v1; moveOldKeys() moves those once. */
  const PREFIX = 'htl_';
  const STORE = { campaign: PREFIX + 'campaign', won: PREFIX + 'won', cellars: PREFIX + 'cellars', difficulty: PREFIX + 'difficulty', settings: PREFIX + 'settings' };
  const VERSION = 1, KEY = STORE.campaign;
  const DIFFS = ['easy', 'medium', 'hard', 'deadly'];
  const B = HTL.BATTLES, IDS = B.map(b => b.id), IDX = {};
  IDS.forEach((id, i) => { IDX[id] = i; });
  // a name from a save or a file is one of the game's own only if the table itself has it: never constructor, __proto__ and the like
  const own = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
  // two campaigns: the cellar under the tavern, then the rest of the house, which opens once the Red Wyrm's Lair is won
  const CELLAR = B.filter(b => (b.stage || 1) === 1).map(b => b.id), HOUSE = B.filter(b => b.stage === 2).map(b => b.id);
  const HOUSE_OPENS = 'lair';

  /* ---------- who's at the tavern ---------- */
  const START = ['fighter', 'ranger', 'wizard', 'cleric', 'bard'];
  // a regular who turns up after a battle is first won; the cats' picks always join before their battle
  const JOINS = { warren: ['rogue'], caves: ['paladin'], crypt: ['barbarian'], vaults: ['druid'], road: ['warlock', 'monk'], march: ['tinker'], flooded: ['sorcerer'] };

  /* ---------- the rooms, opening as you win ---------- */
  const ROOMS = [
    { id: 'cellar', name: 'The cellar map', wins: 0, line: 'Every battle under the tavern, in the order the monsters come up.' },
    { id: 'trophies', name: 'The trophy wall', wins: 1, line: 'Trophies for feats, and every monster you have met.' },
    { id: 'works', name: 'Repairs and extensions', wins: 1, line: 'Spend the takings on the tavern: a stouter door, a deeper till, a kitchen, a training room.' },
    { id: 'armoury', name: 'The armoury', wins: 1, line: 'Magic items won below, each given to one kind of hero, and the belt of things to throw.' },
    { id: 'cats', name: 'The cats’ corner', wins: 2, line: 'Mitz pounces, Simz swats. One of them is on watch each battle.' },
    { id: 'games', name: 'The back room', wins: 3, line: 'Endless, the Daily Challenge, the Boss Rush and the puzzles.' },
    { id: 'board', name: 'Mitz’s drawing board', wins: 0, needs: HOUSE_OPENS, shut: 'Locked away. Mitz gets the cellar plans when the Red Wyrm’s Lair is won.',
      line: 'Draw a cellar of your own, fill it with monsters, and see if it holds.' },
    { id: 'house', name: 'The house plan', wins: 0, needs: HOUSE_OPENS, shut: 'Boarded up. Opens when the Red Wyrm’s Lair is won.',
      line: 'The monsters have found the other ways in. The rest of the Cat & Mouse, part by part.' }
  ].filter(r => (r.id !== 'house' || HOUSE.length) && (r.id !== 'board' || typeof HTL_CELLARS !== 'undefined'));
  const PUZZLE_COUNT = typeof HTL_MODES !== 'undefined' ? HTL_MODES.PUZZLES.length : 0;

  /* ---------- magic items: the first win of each battle brings one up from below ---------- */
  const DROPS = { warren: 'longsword', caves: 'longbow', crypt: 'mace', vaults: 'tankard', road: 'wand', march: 'shield', flooded: 'bracers',
    barrow: 'belt', bridge: 'staff', halls: 'dagger', lair: 'cloak' };
  // who is on watch for the next battle: they take turns, battle by battle
  const duty = c => (c.totals.battles % 2 ? 'simz' : 'mitz');

  /* ---------- the tavern's upgrades: names, prices and what they do in battle ---------- */
  const UPGRADES = {
    door: { name: 'A stouter door', room: 'The front door', wins: 1, levels: [
      { cost: 150, text: 'One more life in every battle.' }, { cost: 400, text: 'Two more lives in every battle.' }] },
    till: { name: 'A deeper till', room: 'The bar', wins: 1, levels: [
      { cost: 100, text: 'Start every battle with 25 more gold.' }, { cost: 250, text: 'Start with 50 more gold.' }, { cost: 500, text: 'Start with 75 more gold.' }] },
    kitchen: { name: 'The kitchen', room: 'The kitchen', wins: 2, levels: [
      { cost: 200, text: 'Short rests heal three quarters of lost hit points.' }, { cost: 450, text: 'Short rests heal every hero fully.' }] },
    training: { name: 'The training room', room: 'The training room', wins: 4, levels: [
      { cost: 350, text: 'The first hero of each kind joins at level 2.' }, { cost: 900, text: 'Every hero joins at level 2.' }] }
  };

  /* ---------- takings ---------- */
  const DIFF_PAY = { easy: 0.75, medium: 1, hard: 1.4, deadly: 1.8 };
  const STAR_PAY = [0, 1, 1.2, 1.5];
  const round5 = v => Math.max(0, Math.round(v / 5) * 5);
  const DAILY_KEEP = 60; // days of Daily Challenge scores kept
  const BELT_MAX = 9; // how many of each throwable the armoury will keep
  const basePay = id => 50 + 10 * (IDX[id] || 0);
  // 3 stars: no lives lost; 2 stars: one or two lost; 1 star: a win all the same
  function starsFor(livesLost) { return livesLost <= 0 ? 3 : livesLost <= 2 ? 2 : 1; }

  /* ---------- trophies: feats, each with a little something for the tavern ---------- */
  const allBattles = (c, fn) => CELLAR.every(id => fn(c.wins[id] || {})); // the cellar trophies stay about the cellar
  const TROPHIES = [
    { id: 'open', name: 'Open for business', text: 'Win your first battle.', reward: 50, test: s => s.won },
    { id: 'flawless', name: 'Not a scratch on the door', text: 'Win a battle without losing a life.', reward: 75, item: 'ammo', test: s => s.won && s.livesLost === 0 },
    { id: 'boss', name: 'The bigger they are', text: 'Fell a boss.', reward: 50, test: s => s.feats.bosses > 0 },
    { id: 'path', name: 'Fully trained', text: 'Take a hero to level 3 and choose its path.', reward: 40, item: 'amulet', test: s => s.feats.paths > 0 },
    { id: 'charge3', name: 'Three in one charge', text: 'One Barbarian charge drops three monsters.', reward: 100, test: s => s.feats.charge3 },
    { id: 'fireball5', name: 'Crowd control', text: 'Catch five monsters in one Fireball.', reward: 80, test: s => s.feats.fireball5 },
    { id: 'crits', name: 'Twenty is a lucky number', text: 'Your heroes roll ten crits in one battle.', reward: 60, test: s => s.feats.crits >= 10 },
    // a party can't win without a Bard (nothing else earns gold), so the trophy asks for just the one; the id stays for old saves
    { id: 'nobard', name: 'One-man band', text: 'Win placing just one Bard.', reward: 100, test: s => s.won && s.feats.bards === 1 },
    { id: 'thrifty', name: 'Money in the till', text: 'Win with 300 gold unspent.', reward: 40, test: s => s.won && s.goldLeft >= 300 },
    { id: 'hard', name: 'Hard going', text: 'Win a battle on Hard.', reward: 60, test: s => s.won && (s.difficulty === 'hard' || s.difficulty === 'deadly') },
    { id: 'deadly', name: 'Deadly serious', text: 'Win a battle on Deadly.', reward: 100, test: s => s.won && s.difficulty === 'deadly' },
    { id: 'swept', name: 'Well swept', text: 'Slay 500 monsters in all.', reward: 100, test: (s, c) => c.totals.kills >= 500 },
    { id: 'bestiary', name: 'A full trophy wall', text: 'Meet every kind of monster.', reward: 150, test: (s, c) => Object.keys(HTL.MONSTERS).every(t => c.seen.monsters[t]) },
    { id: 'campaign', name: 'The cellar is quiet', text: 'Win every battle in the cellar.', reward: 300, test: (s, c) => allBattles(c, w => DIFFS.some(d => w[d])) },
    { id: 'wholehouse', name: 'Cellar to rafters', text: 'Win every battle in the house.', reward: 300, test: (s, c) => HOUSE.every(id => won(c, id)) },
    { id: 'stars', name: 'Three stars everywhere', text: 'Three stars on every battle in the cellar.', reward: 400, test: (s, c) => allBattles(c, w => DIFFS.some(d => w[d] === 3)) },
    { id: 'deadlyflawless', name: 'Not a scratch, even then', text: 'Win a battle on Deadly without losing a life.', reward: 200, test: s => s.won && s.difficulty === 'deadly' && s.livesLost === 0 },
    { id: 'deadlyboss', name: 'The bigger they are, on Deadly', text: 'Win a battle with a boss in it on Deadly.', reward: 150, test: s => s.won && s.difficulty === 'deadly' && s.feats.bosses > 0 },
    { id: 'deadlysix', name: 'Half the cellar, the hard way', text: 'Win six different battles on Deadly.', reward: 300, test: (s, c) => CELLAR.filter(id => (c.wins[id] || {}).deadly).length >= 6 },
    { id: 'deadlylair', name: 'Wyrmslayer', text: 'Win the Red Wyrm’s Lair on Deadly.', reward: 300, test: s => s.won && s.difficulty === 'deadly' && s.battle === 'lair' },
    { id: 'alldeadly', name: 'Every battle on Deadly', text: 'Win every battle in the cellar on Deadly.', reward: 600, test: (s, c) => allBattles(c, w => w.deadly) },
    { id: 'endless10', name: 'The long night', text: 'Hold for ten waves in Endless.', reward: 100, test: (s, c) => c.modes.endless >= 10 },
    { id: 'endless25', name: 'Last orders, never', text: 'Hold for twenty-five waves in Endless.', reward: 250, test: (s, c) => c.modes.endless >= 25 },
    { id: 'daily', name: 'One of the regulars', text: 'Win a Daily Challenge.', reward: 50, test: s => s.mode === 'daily' && s.modeWon },
    { id: 'rush', name: 'One after another', text: 'Win the Boss Rush.', reward: 150, test: (s, c) => c.modes.rush > 0 },
    { id: 'reverse', name: 'Under new management', text: 'Take the tavern in Reverse.', reward: 80, test: s => s.mode === 'reverse' && s.modeWon },
    { id: 'reverseall', name: 'Both sides of the bar', text: 'Take the tavern in Reverse from every battle in the cellar.', reward: 300, test: (s, c) => CELLAR.every(id => c.modes.reverse[id]) },
    { id: 'ringhold', name: 'Both ways covered', text: 'Win a battle round the hay barn without losing a life.', reward: 100,
      test: s => s.won && s.livesLost === 0 && IDX[s.battle] != null && !!(HTL.MAPS[B[IDX[s.battle]].map] || {}).forks },
    { id: 'dryland', name: 'High and dry', text: 'Beat the Thing in the Well out of the water.', reward: 120, test: s => s.feats.dry },
    { id: 'mown', name: 'Mown down', text: 'Beat the Thing Under the Lawn before it can dive.', reward: 120, test: s => s.feats.mown },
    { id: 'strike', name: 'Strike!', text: 'Bowl over three monsters with one barrel.', reward: 80, test: s => s.feats.strike },
    { id: 'puzzles', name: 'Brains as well as brawn', text: 'Solve every puzzle.', reward: 150, test: (s, c) => PUZZLE_COUNT > 0 && Object.keys(c.modes.puzzles).length >= PUZZLE_COUNT },
    // the cellar editor's own, awarded by the drawing board (cellarTrophy below), never by a battle of the campaign, and worth no gold
    { id: 'firstPlans', name: 'First plans', text: 'Draw a cellar of your own.', reward: 0, cellar: true, test: () => false },
    { id: 'proof', name: 'Proof of the pudding', text: 'Beat a cellar of your own drawing.', reward: 0, cellar: true, test: () => false },
    { id: 'petard', name: 'Hoist by your own petard', text: 'Lose to a cellar of your own drawing.', reward: 0, cellar: true, test: () => false },
    { id: 'simzApproves', name: 'Simz approves', text: 'Simz beats a cellar of yours on Deadly.', reward: 0, cellar: true, test: () => false },
    { id: 'simzStumped', name: 'Simz is stumped', text: 'Beat a cellar of yours on Deadly that Simz can’t.', reward: 0, cellar: true, test: () => false },
    { id: 'guestCellar', name: 'A guest cellar', text: 'Beat a cellar someone else drew.', reward: 0, cellar: true, test: () => false },
    { id: 'masterBuilder', name: 'Master builder', text: 'Draw ten cellars.', reward: 0, cellar: true, test: () => false }
  ];

  /* ---------- the save ---------- */
  function fresh() {
    return { v: VERSION, takings: 0, earned: 0, wins: {}, upgrades: { door: 0, till: 0, kitchen: 0, training: 0 }, trophies: {}, items: [], equip: {},
      seen: { monsters: {}, heroes: {} }, totals: { battles: 0, wins: 0, kills: 0, crits: 0 },
      modes: { endless: 0, daily: {}, rush: 0, puzzles: {}, reverse: {} }, belt: {}, looks: {} }; // looks: hero → 'f' her figure, 'm' his; neither: both, taking turns on the board // belt: throwables on the shelf, kind → how many // reverse: battle id → true once the tavern fell to you // endless: most waves held; daily: date → { score, won }; rush: most lives kept in a win
  }
  // anything missing or malformed in a stored save comes back as a fresh value, so an old or hand-edited save still loads
  function clean(raw) {
    const c = fresh();
    if (!raw || typeof raw !== 'object') return c;
    const num = (v, lo, hi) => (typeof v === 'number' && isFinite(v) ? Math.max(lo, Math.min(hi, Math.floor(v))) : lo);
    c.takings = num(raw.takings, 0, 1e9); c.earned = num(raw.earned, 0, 1e9);
    for (const id of IDS) {
      const w = raw.wins && raw.wins[id];
      if (!w) continue;
      const out = {};
      for (const d of DIFFS) if (w[d]) out[d] = num(w[d], 1, 3);
      if (Object.keys(out).length) c.wins[id] = out;
    }
    for (const k in c.upgrades) c.upgrades[k] = num(raw.upgrades && raw.upgrades[k], 0, UPGRADES[k].levels.length);
    // the day each trophy was won (letters, digits and dashes, as the game writes it); anything else still counts as won, on a day unknown
    for (const t of TROPHIES) if (raw.trophies && own(raw.trophies, t.id) && raw.trophies[t.id]) { const d = String(raw.trophies[t.id]).slice(0, 10); c.trophies[t.id] = /^[0-9A-Za-z-]+$/.test(d) ? d : 'earlier'; }
    for (const t in HTL.MONSTERS) { const m = raw.seen && raw.seen.monsters && raw.seen.monsters[t]; if (m) c.seen.monsters[t] = { slain: num(m.slain, 0, 1e9) }; }
    for (const t in HTL.HEROES) { const h = raw.seen && raw.seen.heroes && raw.seen.heroes[t]; if (h) c.seen.heroes[t] = { placed: num(h.placed, 0, 1e9) }; }
    for (const k in c.totals) c.totals[k] = num(raw.totals && raw.totals[k], 0, 1e9);
    (Array.isArray(raw.items) ? raw.items : []).forEach(id => { if (own(HTL.ITEMS, id) && c.items.indexOf(id) < 0) c.items.push(id); });
    const eq = raw.equip && typeof raw.equip === 'object' ? raw.equip : {};
    for (const t of Object.keys(eq)) equip(c, t, eq[t]);
    const md = raw.modes || {};
    c.modes.endless = num(md.endless, 0, 1e6); c.modes.rush = num(md.rush, 0, 99);
    Object.keys(md.daily || {}).filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort().slice(-DAILY_KEEP).forEach(d => {
      const v = md.daily[d]; if (v && typeof v === 'object') c.modes.daily[d] = { score: num(v.score, 0, 1e9), won: !!v.won }; });
    for (let i = 1; i <= PUZZLE_COUNT; i++) if (md.puzzles && md.puzzles[i]) c.modes.puzzles[i] = true;
    for (const id of IDS) if (md.reverse && md.reverse[id]) c.modes.reverse[id] = true;
    for (const k in (HTL.THROWS || {})) { const n = num(raw.belt && raw.belt[k], 0, BELT_MAX); if (n) c.belt[k] = n; }
    for (const t in HTL.HEROES) if (raw.looks && (raw.looks[t] === 'f' || raw.looks[t] === 'm')) c.looks[t] = raw.looks[t];
    return c;
  }
  // which figure stands for a kind of hero: hers or his. Only the look changes; the rules don't.
  function setLook(c, type, look) { if (!own(HTL.HEROES, type)) return false; if (look === 'f' || look === 'm') c.looks[type] = look; else delete c.looks[type]; return true; } // anything else: both
  /* Upgrading old saves: a chain of steps, keyed on the save's version number. STEPS[n] turns a version-n save into a
     version n+1 save, so a save from any earlier version walks up the chain one step at a time, and clean() then tidies
     the result. When the shape of the save changes: raise VERSION, add STEPS[old VERSION], and add a saved example of
     the old shape to the tests (tests/saves/), which load every example and check what comes out.
     Version 0 is the list of won battles the game kept before the campaign. */
  const STEPS = {
    // before the campaign, the game only remembered which battles were won: those count as one-star wins on Medium
    0: old => {
      const c = fresh();
      (Array.isArray(old.wins) ? old.wins : []).forEach(id => { if (own(IDX, id)) { c.wins[id] = { medium: 1 }; c.totals.wins++; c.totals.battles++; } });
      c.takings = c.earned = 50 * Object.keys(c.wins).length; // a welcome back for the regulars
      return c;
    }
  };
  const versionOf = raw => (raw && typeof raw.v === 'number' && isFinite(raw.v) ? Math.floor(raw.v) : 1); // saves before 1.8.4 always said v: 1
  // a save of any version, as this version's campaign; a save from a newer version of the game loads as well as it can
  function upgrade(raw) {
    let v = versionOf(raw);
    while (v < VERSION) { raw = STEPS[v](raw); v++; if (raw) raw.v = v; }
    return clean(raw);
  }
  function migrate(oldWins) { return upgrade({ v: 0, wins: oldWins }); }
  /* Loading never throws progress away. Before the save is rewritten in a new shape, the old one is copied aside once
     (KEY + '.v1', say, for a version-1 save); so is a save from a newer version of the game, and one too damaged to read. */
  function keepAside(storage, key, raw) { try { if (storage.getItem(key) == null) storage.setItem(key, raw); } catch (e) { /* full: nothing more to do */ } }
  function load(storage, oldWins) {
    let raw = null;
    try { raw = storage && storage.getItem(KEY); } catch (e) { raw = null; }
    if (raw) {
      let parsed;
      try { parsed = JSON.parse(raw); } catch (e) { parsed = undefined; }
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        const v = versionOf(parsed);
        if (v !== VERSION) keepAside(storage, KEY + (v > VERSION ? '.newer' : '.v' + v), raw);
        return upgrade(parsed);
      }
      keepAside(storage, KEY + '.unreadable', raw);
    }
    return oldWins && oldWins.length ? migrate(oldWins) : fresh();
  }
  function save(storage, c) { try { storage.setItem(KEY, JSON.stringify(c)); return true; } catch (e) { return false; } }
  // the move to PREFIX: each of this game's old keys is copied to its new name, then the old one is removed. Safe to run
  // again and again: a key already moved is gone, and a new name already in use is never overwritten. Only the game's own
  // old names are touched; if the browser is full, the old key stays where it is and moves next time.
  const OLD = 'mitzsimz.holdTheLine.', OLD_SETTINGS = 'htl-settings-v1';
  const newName = k => (k === OLD_SETTINGS ? STORE.settings : typeof k === 'string' && k.indexOf(OLD) === 0 && k.length > OLD.length ? PREFIX + k.slice(OLD.length) : null);
  function moveOldKeys(storage) {
    const keys = [];
    try { for (let i = 0; i < storage.length; i++) keys.push(storage.key(i)); } catch (e) { return 0; }
    let moved = 0;
    for (const k of keys) {
      const to = newName(k); if (!to) continue;
      try {
        const v = storage.getItem(k);
        if (v != null && storage.getItem(to) == null) storage.setItem(to, v);
        if (storage.getItem(to) != null) { storage.removeItem(k); moved++; }
      } catch (e) { /* full, or storage switched off: try again next time */ }
    }
    return moved;
  }

  /* Export and Import: the campaign as a small file, to move it to another browser or keep a copy. Only the campaign
     travels; settings stay with each browser. */
  const FILE_TAG = 'mitznsimz-hold-the-line', IMPORT_MAX = 2e6; // a full campaign is a few kilobytes
  function exportText(c, date) { return JSON.stringify({ game: FILE_TAG, v: VERSION, saved: date || '', campaign: c }, null, 1); }
  // text from a file → { campaign } or { error } with words for the player. Takes an exported file, or the bare save.
  function importText(text) {
    let o;
    if (String(text).length > IMPORT_MAX) return { error: 'That file is far too big to be a Hold the Line campaign.' };
    try { o = JSON.parse(String(text)); } catch (e) { return { error: 'That file isn’t a Hold the Line campaign: it couldn’t be read.' }; }
    if (!o || typeof o !== 'object' || Array.isArray(o)) return { error: 'That file isn’t a Hold the Line campaign.' };
    let raw = o;
    if (o.game !== undefined) {
      if (o.game !== FILE_TAG) return { error: 'That file is from another game, not Hold the Line.' };
      raw = o.campaign;
      if (!raw || typeof raw !== 'object') return { error: 'That file has no campaign in it.' };
    } else if (!('wins' in o && 'upgrades' in o)) return { error: 'That file isn’t a Hold the Line campaign.' };
    if (versionOf(raw) > VERSION) return { error: 'That campaign was saved by a newer version of the game. Reload the page to get the latest, then try again.' };
    return { campaign: upgrade(raw), saved: typeof o.saved === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(o.saved) ? o.saved : '' };
  }
  // a line that tells two campaigns apart, for the question before one replaces the other
  function summary(c) {
    const n = IDS.filter(id => won(c, id)).length;
    return n + (n === 1 ? ' battle' : ' battles') + ' won, ' + c.takings.toLocaleString('en-GB') + ' gold in the till, ' + Object.keys(c.trophies).length + ' trophies';
  }

  /* ---------- reading the campaign ---------- */
  const won = (c, id) => !!c.wins[id] && DIFFS.some(d => c.wins[id][d]);
  const winsCount = c => IDS.filter(id => won(c, id)).length;
  function stars(c, id, difficulty) {
    const w = c.wins[id] || {};
    return difficulty ? (w[difficulty] || 0) : DIFFS.reduce((m, d) => Math.max(m, w[d] || 0), 0);
  }
  function unlocked(c, id) {
    const h = HOUSE.indexOf(id);
    if (h >= 0) return won(c, h === 0 ? HOUSE_OPENS : HOUSE[h - 1]);
    const i = CELLAR.indexOf(id); return i === 0 || (i > 0 && won(c, CELLAR[i - 1]));
  }
  function roster(c) {
    const out = START.slice();
    for (const id of IDS) if (won(c, id) && JOINS[id]) JOINS[id].forEach(t => { if (out.indexOf(t) < 0) out.push(t); });
    return HTL.HERO_TYPES.filter(t => out.indexOf(t) >= 0);
  }
  // an editor trophy, if it isn't on the wall yet: the trophy, or null
  function cellarTrophy(c, id, today) {
    const t = TROPHIES.find(x => x.id === id && x.cellar);
    if (!t || c.trophies[id]) return null;
    c.trophies[id] = String(today || '').slice(0, 10) || 'yes';
    return t;
  }
  function rooms(c) { const n = winsCount(c); return ROOMS.map(r => Object.assign({ open: n >= r.wins && (!r.needs || won(c, r.needs)) }, r)); }
  function nextUpgrade(c, key) {
    const u = UPGRADES[key], lvl = c.upgrades[key] || 0;
    return { key, name: u.name, room: u.room, level: lvl, max: u.levels.length, open: winsCount(c) >= u.wins, opensAt: u.wins,
      next: lvl < u.levels.length ? u.levels[lvl] : null, now: lvl ? u.levels[lvl - 1].text : null };
  }
  function buy(c, key) {
    const u = nextUpgrade(c, key);
    if (!UPGRADES[key]) return 'unknown';
    if (!u.open) return 'closed';
    if (!u.next) return 'max';
    if (c.takings < u.next.cost) return 'takings';
    c.takings -= u.next.cost; c.upgrades[key]++;
    return null;
  }
  // give an item to a kind of hero (null takes it back); an item goes to one kind at a time
  function equip(c, type, id) {
    if (!own(HTL.HEROES, type) || HTL.HEROES[type].ally || HTL.HEROES[type].defender) return 'hero';
    if (id == null) { delete c.equip[type]; return null; }
    const it = own(HTL.ITEMS, id) ? HTL.ITEMS[id] : null;
    if (!it || c.items.indexOf(id) < 0) return 'item';
    if (it.for.indexOf(type) < 0) return 'wrong';
    for (const t in c.equip) if (c.equip[t] === id) delete c.equip[t];
    c.equip[type] = id;
    return null;
  }
  const roomOpen = (c, id) => rooms(c).some(r => r.id === id && r.open);
  // buy one throwable for the belt, from the takings
  function buyThrow(c, kind) {
    const th = (HTL.THROWS || {})[kind];
    if (!th) return 'unknown';
    if ((c.belt[kind] || 0) >= BELT_MAX) return 'full';
    if (c.takings < th.cost) return 'takings';
    c.takings -= th.cost; c.belt[kind] = (c.belt[kind] || 0) + 1;
    return null;
  }
  // what to hand the rules for a battle
  function battleOptions(c) {
    return { tavern: Object.assign({}, c.upgrades), items: Object.assign({}, c.equip), cats: roomOpen(c, 'cats') ? { duty: duty(c) } : null,
      belt: Object.keys(c.belt).length ? Object.assign({}, c.belt) : null };
  }

  // what a win would pay: the battle's worth, the difficulty, the stars, and whether it is new
  function pay(c, id, difficulty, st) {
    const prev = (c.wins[id] || {})[difficulty] || 0;
    const k = !won(c, id) ? 2 : !prev ? 1.25 : st > prev ? 1 : 0.4;
    return round5(basePay(id) * (DIFF_PAY[difficulty] || 1) * STAR_PAY[st] * k);
  }

  /* ---------- after a battle ----------
     sum: { battle, difficulty, won, livesLost, goldLeft, met: [monster types], slain: { type: n }, placed: { type: n },
            feats: { bosses, paths, charge3, fireball5, crits, bards } }
     Returns what to tell the player: stars, takings, trophies (with rewards), heroes who joined, rooms that opened. */
  function record(c, sum, today) {
    const before = { roster: roster(c), rooms: rooms(c).filter(r => r.open).map(r => r.id), ups: Object.keys(UPGRADES).filter(k => nextUpgrade(c, k).open) };
    const feats = Object.assign({ bosses: 0, paths: 0, charge3: false, fireball5: false, crits: 0, bards: 0 }, sum.feats || {});
    // a win in one of the modes is not a campaign win: the campaign's trophies wait for the cellar's own battles
    const s = Object.assign({}, sum, { feats, won: !!sum.won && !sum.mode, modeWon: !!sum.won && !!sum.mode });
    const out = { stars: 0, takings: 0, best: false, trophies: [], joined: [], rooms: [], upgrades: [], items: [], mode: null };
    const gain = id => { if (id && HTL.ITEMS[id] && c.items.indexOf(id) < 0) { c.items.push(id); out.items.push(id); } };
    c.totals.battles++;
    (sum.met || []).forEach(t => { if (HTL.MONSTERS[t] && !c.seen.monsters[t]) c.seen.monsters[t] = { slain: 0 }; });
    for (const t in (sum.slain || {})) if (HTL.MONSTERS[t]) { (c.seen.monsters[t] = c.seen.monsters[t] || { slain: 0 }).slain += sum.slain[t]; c.totals.kills += sum.slain[t]; }
    for (const t in (sum.placed || {})) if (HTL.HEROES[t]) (c.seen.heroes[t] = c.seen.heroes[t] || { placed: 0 }).placed += sum.placed[t];
    c.totals.crits += feats.crits || 0;
    for (const k in (sum.thrown || {})) if (c.belt[k]) { c.belt[k] = Math.max(0, c.belt[k] - Math.max(0, Math.floor(sum.thrown[k]) || 0)); if (!c.belt[k]) delete c.belt[k]; } // what was thrown is gone
    const d = DIFFS.indexOf(sum.difficulty) >= 0 ? sum.difficulty : 'medium';
    if (sum.won && IDX[sum.battle] != null) {
      if (!won(c, sum.battle)) gain(DROPS[sum.battle]);
      out.stars = starsFor(sum.livesLost || 0);
      out.takings = pay(c, sum.battle, d, out.stars);
      const w = c.wins[sum.battle] = c.wins[sum.battle] || {};
      if (out.stars > (w[d] || 0)) { w[d] = out.stars; out.best = true; }
      c.totals.wins++;
    } else if (IDX[sum.battle] != null) {
      out.takings = round5(basePay(sum.battle) * (DIFF_PAY[d] || 1) * 0.25); // the cats found a few coins all the same
    }
    if (sum.mode) out.mode = recordMode(c, sum, out);
    for (const t of TROPHIES) {
      if (c.trophies[t.id]) continue;
      let ok = false; try { ok = !!t.test(s, c); } catch (e) { ok = false; }
      if (ok) { c.trophies[t.id] = today || '1970-01-01'; out.trophies.push({ id: t.id, name: t.name, reward: t.reward }); out.takings += t.reward; gain(t.item); }
    }
    c.takings += out.takings; c.earned += out.takings;
    out.joined = roster(c).filter(t => before.roster.indexOf(t) < 0);
    out.rooms = rooms(c).filter(r => r.open && before.rooms.indexOf(r.id) < 0).map(r => r.id);
    out.upgrades = Object.keys(UPGRADES).filter(k => nextUpgrade(c, k).open && before.ups.indexOf(k) < 0);
    return out;
  }

  /* ---------- the modes ----------
     sum.mode: endless (sum.waves held), daily (sum.date, sum.score), rush, or puzzle (sum.puzzle, its number). */
  const MODE_PAY = { wave: 5, daily: 100, rush: 200, rushAgain: 50, puzzle: 60, reverse: 80 };
  function recordMode(c, sum, out) {
    const m = c.modes, res = { kind: sum.mode, best: false, first: false };
    if (sum.mode === 'endless') {
      const w = Math.max(0, Math.floor(sum.waves || 0));
      res.waves = w; res.best = w > m.endless; if (res.best) m.endless = w;
      out.takings += round5(MODE_PAY.wave * w);
    } else if (sum.mode === 'daily' && /^\d{4}-\d{2}-\d{2}$/.test(sum.date || '')) {
      const prev = m.daily[sum.date], score = Math.max(0, Math.floor(sum.score || 0));
      res.score = score; res.best = !prev || score > prev.score; res.first = !!sum.won && !(prev && prev.won);
      m.daily[sum.date] = { score: Math.max(score, prev ? prev.score : 0), won: !!sum.won || !!(prev && prev.won) };
      if (res.first) out.takings += MODE_PAY.daily;
      const keep = Object.keys(m.daily).sort().slice(-DAILY_KEEP), all = m.daily; m.daily = {}; keep.forEach(k => { m.daily[k] = all[k]; });
    } else if (sum.mode === 'rush' && sum.won) {
      const kept = Math.max(1, (sum.lives || 0)); res.first = !m.rush; res.best = kept > m.rush;
      if (res.best) m.rush = kept;
      out.takings += res.first ? MODE_PAY.rush : MODE_PAY.rushAgain;
    } else if (sum.mode === 'reverse' && sum.won && IDX[sum.theme] != null) { // won: the tavern fell to your monsters
      res.first = !m.reverse[sum.theme]; m.reverse[sum.theme] = true;
      if (res.first) out.takings += MODE_PAY.reverse;
    } else if (sum.mode === 'puzzle' && sum.won && sum.puzzle >= 1 && sum.puzzle <= PUZZLE_COUNT) {
      res.first = !m.puzzles[sum.puzzle]; m.puzzles[sum.puzzle] = true;
      if (res.first) out.takings += MODE_PAY.puzzle;
    }
    return res;
  }

  return { PREFIX, STORE, moveOldKeys, VERSION, KEY, DIFFS, CELLAR, HOUSE, HOUSE_OPENS, START, JOINS, ROOMS, UPGRADES, TROPHIES, DROPS, MODE_PAY, BELT_MAX, recordMode, cellarTrophy, buyThrow, setLook, fresh, clean, migrate, upgrade, STEPS, load, save, exportText, importText, summary,
    won, winsCount, stars, starsFor, unlocked, roster, rooms, nextUpgrade, buy, equip, duty, battleOptions, pay, record };
})(HTL);
if (typeof module !== 'undefined' && module.exports) module.exports = HTL_CAMPAIGN;
