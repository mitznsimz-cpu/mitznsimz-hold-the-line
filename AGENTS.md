# Working on Mitz & Simz: Hold the Line

This file is for every AI agent that works on this repo: Claude and OpenAI both. Pete owns the game; the agents help. Two agents can be at work on the repo at the same time, and neither one can see the other's work except through this repo. So:

1. **Before you start:** pull `main`, read `HANDOVER.md`, and look at the commits and open pull requests since your last session.
2. **When you finish a piece of work:** add an entry to `HANDOVER.md`.

## How we work together
- **Branches and pull requests, always.** Name the branch `claude/<topic>` or `openai/<topic>`, so it's clear whose work it is. Never push to `main`, never force-push, and never rewrite history.
- **Who merges:**
  - Claude may merge its own pull requests once the gate passes.
  - OpenAI's pull requests are merged by Pete, or by a Claude session after Pete asks it to review them.
- **Before you start on a file another agent is in the middle of,** check the "In progress" list in `HANDOVER.md`. If the file is there, pick other work, or tell Pete.
- **One logical change per pull request.** Make targeted edits. Don't reformat, reorder or re-indent code you aren't changing. A noisy diff hides real changes and collides with the other agent's work.
- **Version numbers belong to the release.** A feature pull request doesn't touch `VERSION` in `view/core.js` or `CACHE` in `sw.js`. Releases are cut by Claude or Pete.
- **Describe every pull request:** what changed and why, which files it touches, and the gate result. If it changes how the game looks, include a screenshot.
- **Never change or skip a test to make it pass** without saying so plainly in the pull request.
- **Never commit keys, tokens or passwords.**

## How the game is built
- **No build system.** Vanilla JavaScript and HTML canvas, with WebGL 2 used only to bake the floors. No npm packages in the shipped game. It's a PWA hosted on GitHub Pages at https://mitznsimz-cpu.github.io/mitznsimz-hold-the-line/.
- **The README's "How it fits together" table lists every file and its load order.** In short:
  - **Rules:** `sim.js`, `pack-core.js`, `modes.js` and `campaign.js` hold the rules, and never touch the page.
  - **View:** the files in `view/` draw what the rules send. They are plain scripts sharing one scope, loaded in the order in `index.html`. Only `view/app.js` starts anything.
- **Where the visuals live:**
  - `view/table.js`: the tavern table round the mat.
  - `view/board.js`: the mat and the minis as sprites.
  - `view/draw.js`: each frame, in depth order.
  - `view/floors.js`: the themed floors.
  - `view/motes.js`: drifting particles.
  - `view/plaques.js`: trophies.
  - `view/cats.js`: Mitz and Simz in the cats' corner.
  - `view/hud.js` and `view/tavern.js`: panels and the hub.
  - `motion.js`: movement and effects.
  - `mitznsimz_minis.js`: the figures.
- **Visual changes must not change how battles play.** Given a seed, the rules always play the same game, and `tests/replays.json` replays every battle. If a visual change moves a replay, something is wrong. A deliberate rules change re-records the replays (`node tests/record_replays.js`) and says so.
- **Every event the rules send is listed in `HTL.EVENTS`.** `view/events.js` either shows it or says in `SHOWN_FROM_STATE` why it needs nothing.
- **New files:** add them to `index.html` in the right load order, and to `FILES` in `sw.js` (a test checks the two match).

## Files shared with Dungeon Delve
The two games share code, and each shared file has one owner. Change a shared file only in its owner's repo, then copy it across, as a pull request in each repo that links to the other.

| File | Owner | Notes |
| --- | --- | --- |
| `mitznsimz_minis.js`, between `MINI CORE START` and `MINI CORE END` | **Dungeon Delve** | Change figures in the Delve's copy, then copy the core block here. Hold the Line's adapter, after `MINI CORE END`, belongs to this repo. Check the copies with `node tests/minis.test.js mitznsimz_minis.js path/to/delve/mitznsimz_minis.js`. |
| `msdd_materials.js` | **Dungeon Delve** | Copy it across unchanged; never edit it here. |
| `motion.js`, `sound.js` | **Hold the Line** | Edit them here. The Delve copies them, so a change has to work in both games. |

## The look
- **The minis:** every hero and monster is an unpainted miniature on a round base, on a battle mat. They're drawn in code by `mitznsimz_minis.js`, in one style shared with Dungeon Delve, and move as whole minis on a tabletop (`motion.js`). The figures and the Mitz & Simz characters are © MitzNSimz.
- **Mitz and Simz** are Pete's two cats and the brand's characters. They keep the Cat & Mouse tavern, take turns, and get equal billing. Mitz has a red collar with a gold M, Simz a gold collar with a red S. The brand colours are red and gold.
- **Original art only:**
  - No renders of real sculptors' miniatures.
  - No recognisable characters, logos or copyrighted artwork from anyone else.
  - Monsters and rules come from SRD 5.1 (credited in the README) or are original. No Wizards of the Coast product identity, such as beholders, mind flayers or displacer beasts.
- **Pictures in the repo:** add raster images (PNG or WebP) only if they really help, keep them small, and record in `CREDITS.md` (create it if it isn't there yet) how each was made and under what licence.
- **Phones and Safari matter.** The board has a pixel budget on Safari, adapts its sharpness on slow devices, and avoids the drawing calls Safari is slow at; the browser tests check all three. New effects must respect that budget and honour Settings: every effect can be switched off, and there's Reduced motion.
- **Check your pictures by looking at them.** Render, take a screenshot, look, fix, and only then open the pull request.

## Rules that never bend
- **The game collects nothing and sends nothing anywhere.** No analytics, tracking or remote logging. No fonts, images, scripts or styles from other sites: everything is in the repo. The fonts are bundled in `fonts/` under the SIL Open Font License.
- **Storage:** every key and cache this game uses starts with `htl_` (`HTL_CAMPAIGN.STORE`). Never read, write or clear another app's storage, and never call `localStorage.clear()`. Every Mitz & Simz app on `mitznsimz-cpu.github.io` shares one storage, and the Encounter Tracker's keys (`enc_*`, `custom_monsters`, `custom_spells`, `_parser_payload`, and their `dev_` copies) must never be touched.
- **Security:**
  - Anything from a file, from storage or from a shared cellar is rebuilt before use (`clean()` in `campaign.js` and `cellars.js`, `cleanSettings()` in `view/core.js`), and shown as text with `esc()`, never as markup.
  - The page's security policy allows scripts only from the game's own files. So: no inline scripts, no inline `on…=` handlers, no `eval`, no `new Function`.
- **Saves from the live version must keep loading.** If you change the save's shape, raise `VERSION` in `campaign.js`, add a step to `STEPS`, and add an example of the old shape to `tests/saves/`.

## Tests
- **Every pull request:** `bash tests/run_gate.sh` must end with `Gate passed.`.
- **Visual and view changes:** also run `bash tests/run_gate.sh --full`. It needs Playwright: `npm i -D playwright && npx playwright install chromium`. It adds balance, the stall hunt, the browser tests and the play bot.
- **Docs:** if you add a file or a feature, update `README.md` in the same pull request.
