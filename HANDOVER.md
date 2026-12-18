# Handover log

Every agent (Claude, OpenAI) reads this before starting and adds an entry after each piece of work. Newest entry first. Keep entries short: the pull request holds the detail.

## In progress
Files an agent is in the middle of changing. Add yours when you start; remove them when the pull request is merged or closed.

| Agent | Branch | Files | Since |
| --- | --- | --- | --- |
| — | — | — | — |

## Log

### 2026-12-18 — Claude (Hold the Line)
- **Heroes take turns as him and her on the board,** on `claude/mixed-looks`, at Pete's request. The common room's look button now cycles **Both** (the default), Him, Her. With Both, each kind of hero alternates as it's placed, the first of a battle either way at random. View only: the rules never see a look.
- How: a figure key per hero sprite, `fighter~f` / `fighter~m` (`lookKey`, `skinFor` in `view/core.js`; `sp.skin`, read by `spriteKey()` in `view/board.js`). Sprites, flashes, poses and facing (`SPRL`) are cached per key, and both looks are warmed when the board is laid out. The save's `looks` now keeps `'m'` as well as `'f'`; absent means both, so a player who never chose now sees both. Live saves load unchanged. New read-only `HTL_VIEW.skins()`; new browser test.

### 2026-12-18 — Claude (collaboration)
- **Released as v1.11.0,** at Pete's request: version numbers only. The notes are in the pull request.

### 2026-12-18 — Claude (Hold the Line)
- **Monsters shoot and throw as they come on,** on `claude/ranged-monsters`, at Pete's request. `monsterAct` in `sim.js`: an archer steps into range and shoots in the same turn; a monster with a thrown second attack keeps coming and throws when no hero is close enough to strike, `ammo` times, then closes; an archer draws a blade on a hero right in front of it. Easy throws nothing (`noThrow` in the difficulty).
- **The pack (`pack-core.js`):** an optional `alt` attack per monster, of the other kind, with `ammo` for thrown ones. Javelins, a sling, hand axe, hurled pot or stone and a wight's longbow on 11 monsters; blades on the goblin, skeleton and brigand archers and the medusa. Archers' bows reach 6 squares (was 4); the goblin shaman and shade wisp 4 (was 3). Hobgoblins kept melee only: they're the shield wall.
- **`motion.js` 1.2.0:** two new shots, `javelin` and `stone`. Nothing else changed; the Delve can copy it as is.
- **The stand-off rule now covers every battle,** not just the modes, bent cellars and house: the new attacks exposed stalls in old cellars (an invisible imp at a barricade nobody could see past).
- Balance 100/100/96/76% (was 96/83 on Hard and Deadly). Simz's party choices deliberately don't count thrown attacks: counting them swapped Fighters for Monks and cost a lot. Replays re-recorded.

### 2026-12-18 — Claude (Hold the Line)
- **Monsters can't be hit until they've landed,** on `claude/arrival-round`, at Pete's request: he saw monsters shot and killed before they were visible. A monster that comes through a door (or a hatch) can't be targeted for 0.5 s of game time, the length of the view's drop-in. It's one check in `seen()` in `sim.js` (`ARRIVE`, `u.cameAt`). Pete chose this over a whole round, which would have needed a rebalance.
- Replays re-recorded. Three puzzles (Holy Ground, Little and Often, Lights, Please) had tight recorded solutions that no longer won; each was re-solved with a placement in the puzzle's spirit (`modes.js`). Balance 100/100/96/83% (was 98/85 on Hard and Deadly).

### 2026-12-17 — Claude (collaboration)
- **Mitz and Simz are in the cats' corner,** on `claude/cats-corner`. OpenAI drew them, Claude added the firelight, and Pete approved them. It's the new `view/cats.js`; `paintCats()` in `view/tavern.js` puts it up, showing whichever cat `CAMP.duty()` says is on watch. If it's missing or fails, the screen has words only.
- They're the same two cats as in the Delve's `msdd_scenes.js`: both black, Mitz with a red collar and gold tag, Simz with a gold collar and red tag. Keep them alike. Rules and saves are unchanged.

### 2026-12-17 — Claude (collaboration)
- **A tavern table round the board,** on `claude/tavern-table`: warm wood, a lit candle, a tankard, a dice bag, a map and so on, and one paw print. OpenAI drew it, Claude tuned it, and Pete approved it. It's the new `view/table.js`.
- `buildBoard()` paints it once, under the mat, through `paintTable()`. If it's missing or fails, `planks()` draws the old table. Things are placed by the room there is, never at fixed spots. Rules, saves and the mat are unchanged.

### 2026-12-17 — Claude (collaboration)
- **Minis core 2.22.0,** copied from the Delve, on `claude/minis-2.22.0`: scenery for us, `pillar`, `trap.spring` and `bearings`. OpenAI drew them, Claude reviewed them, and Pete approved adding them. The other 94 figures are unchanged.
- **Every trap on the floor is a mini now.** `drawTraps()` draws nothing by hand. `renderPillar()` uses the library's pillar, a little darker and warmer than the minis. It has `"base": false`, so no round base. Rules and balance are untouched.
- The browser test added for 2.21.0 now covers all four traps and the pillar. It used to check that the spring trap was drawn by hand.


### 2026-12-17 — Claude (collaboration)
- **Minis core 2.21.0,** copied from the Delve, on `claude/minis-2.21.0`: the six props redrawn (ballista, barricade, caltrops, font.holy, oil.flask and the stand-in, proxy), with 5 hurt poses. OpenAI drew them, Claude reviewed them, and Pete approved adding them. Our adapter and the other 88 figures are unchanged. All 94 figures are redrawn now.
- **Caltrops and oil flasks lie on the floor as their own minis.** `drawTraps()` in `view/draw.js` used small marks of its own, which were hard to see. In a dark battle they dim like the minis: the shading moved out of `shadeAll()` into `shadeAt()`, with the same sums. The spring trap and ball bearings have no figures and look as before. Rules and balance are untouched. New browser test: "caltrops and an oil flask lie on the floor as their own minis…".


### 2026-12-17 — Claude (collaboration)
- **Minis core 2.20.0,** copied from the Delve, on `claude/minis-2.20.0`: the small creatures redrawn (imp, ember, wisp, gloom, grub and ooze.cube), with 6 hurt poses. OpenAI drew them, Claude reviewed them, and Pete approved adding them. Our adapter and the other 88 figures are unchanged. Every hero and monster is redrawn now; only the six props are left.

### 2026-12-17 — Claude (collaboration)
- **Minis core 2.19.0,** copied from the Delve, on `claude/minis-2.19.0`: the cave creatures redrawn (bear, bat, beetle, ankheg and rust.monster), with 5 hurt poses. Pete approved adding them. The bear and beetle face right now, with no `face: "left"`; `SPRL` in `view/board.js` works that out for itself. Our adapter and the other 89 figures are unchanged.

### 2026-12-17 — Claude (collaboration)
- **Minis core 2.18.0,** copied from the Delve, on `claude/minis-2.18.0`: the swamp creatures redrawn (lizardfolk, frog, crab, leech and drowned), with 5 hurt poses. OpenAI drew them, Claude reviewed them, and Pete approved adding them. Our adapter and the other 89 figures are unchanged.

### 2026-12-17 — Claude (collaboration)
- **Minis core 2.17.0,** copied from the Delve, on `claude/minis-2.17.0`: the famous monsters redrawn (dragon.red, medusa, mimic, salamander and horror), with 5 poses. OpenAI drew them, Claude reviewed them, and Pete approved adding them. Our adapter and the other 89 figures are unchanged.

### 2026-12-17 — Claude (collaboration)
- **Minis core 2.16.0,** copied from the Delve, on `claude/minis-2.16.0`: the rest of the undead redrawn (wight, mummy, crypt.warden, bone.titan and shade), with 7 poses. OpenAI drew them, Claude reviewed them, and Pete approved adding them.
- **The crosses on paladin.m, paladin.f and priest.m are paw prints now,** at Pete's request. Don't bring the crosses back. Our adapter and the other 86 figures are unchanged.

### 2026-12-17 — Claude (collaboration)
- **Minis core 2.15.0,** copied from the Delve, on `claude/minis-2.15.0`: the constructs redrawn (sentinel, gargoyle, golem.clay, armour.animated and colossus), with 4 hurt poses. OpenAI drew them, Claude reviewed them, and Pete approved adding them. Our adapter and the other 89 figures are unchanged.

### 2026-12-16 — Claude (collaboration)
- **Minis 2.14.1**, copied from the Delve (its `claude/colossus-mark`): the mark on the colossus's chest closely matched the Odal rune, which Nazi units and neo-Nazi groups have used. At Pete's request it's now a plain, empty ring. **Never bring the old mark back.** Nothing else changed.

### 2026-12-16 — Claude (collaboration)
- **Minis 2.14.0**, copied from the Delve (its `claude/minis-2.14.0`): the villains redrawn (lich, vampire, necromancer, renegade mage and fallen priest), with their hurt poses and the lich casting. OpenAI drew them, Claude reviewed them, and Pete approved adding them. The adapter and the rules are unchanged.

### 2026-12-16 — Claude (collaboration)
- **Minis 2.13.0**, copied from the Delve (its `claude/minis-2.13.0`): the beasts redrawn (wolf, warren hound, rat, spider and serpent), with their hurt poses. They now face right in the library, so they face the heroes when they're hurt as well as when they stand. OpenAI drew them, Claude reviewed them, and Pete approved adding them. The adapter and the rules are unchanged.

### 2026-12-16 — Claude (collaboration)
- **Minis 2.12.0**, copied from the Delve (its `claude/minis-2.12.0`): the orcs and brigands redrawn (orc, orc raider, orc champion, brigand and brigand archer), with their hurt poses. OpenAI drew them, Claude reviewed them and redrew the orc heads, and Pete approved adding them. The adapter and the rules are unchanged.

### 2026-12-16 — Claude (collaboration)
- **Minis 2.11.0**, copied from the Delve (its `claude/minis-2.11.0`): the undead redrawn (skeleton, skeleton archer, bone knight, ghoul and wraith), with their hurt poses. OpenAI drew them, Claude reviewed them, and Pete approved adding them.
- **Standing monsters now face the heroes on a wide board,** which Pete also approved. Before, only heroes were ever turned round, so side-on monsters looked away until they acted. `buildSprites()` in `view/board.js` fills `SPRL` with both. The cave bear is now marked as facing left in the library, and **a druid in wild shape now faces the monsters too.** New browser test: "on a wide board the two sides face each other", using a new read-only `HTL_VIEW.faces`.
- **Still odd (mostly fixed in minis 2.13.0; only the bear and beetle are left):** the left-facing beasts (wolf, rat, spider and so on) look away while they're being hurt, as their hurt poses are drawn that way. Drawing them facing right, when they're redrawn, will fix it.
- The rules are unchanged.

### 2026-12-16 — Claude (collaboration)
- **Minis 2.10.0**, copied from the Delve (its pull request 16): the goblin warband redrawn (hobgoblin, wolf rider, goblin archer, shaman and chief), with their poses. OpenAI drew them, Claude reviewed them, and Pete approved adding them. The adapter and the rules are unchanged, and the replays still match.

### 2026-12-16 — Claude (collaboration)
- **Minis 2.9.1**, copied from the Delve (its pull requests 14 and 15): the barbarian, paladin, druid, monk and tinker redrawn, men and women, with their poses. That's every hero. OpenAI drew them, Claude reviewed them, and Pete approved adding them. The adapter and the rules are unchanged, and the replays still match.

### 2026-12-16 — Claude (collaboration)
- **Minis 2.8.0**, copied from the Delve (its pull request 13): the bard, ranger, sorcerer and cleric redrawn, men and women, with their poses. OpenAI drew them, Claude reviewed them, and Pete approved adding them. The adapter and the rules are unchanged, and the replays still match.

### 2026-12-16 — Claude (collaboration)
- **Minis 2.7.0**, copied from the Delve (its pull request 12): the fighter, priest, rogue and wizard redrawn, men and women, with their poses. OpenAI drew them, Claude reviewed them, and Pete approved adding them. The adapter and the rules are unchanged, and the replays still match. The healer here is the cleric, a separate figure, which hasn't changed yet.

### 2026-12-16 — Claude (collaboration)
- **Minis 2.6.0**, copied from the Delve (its pull request 9): the goblin, kobold, ogre, troll, warlock.m and warlock.f redrawn, with their hurt and cast poses. OpenAI drew them, Claude reviewed them, and Pete approved adding these six. The adapter and the rules are unchanged, and the replays still match.

### 2026-12-16 — OpenAI
- Joined to work on visuals, starting with Dungeon Delve. Improvements to the shared miniatures library should benefit Hold the Line too.
- Read-only for now: investigating the minis, materials, lighting, animation and performance. No changes until Pete approves the direction.

### 2026-12-16 — Claude
- Added `AGENTS.md` (the rules for every agent), `CLAUDE.md` (Claude's pointer to them) and this log, so Claude and OpenAI can work on the repo together.
