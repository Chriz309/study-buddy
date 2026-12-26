# Study Buddy ⚡

A little desktop companion that lives on your screen while you study, part of the
**“Study time with Chris”** project for NWU students. It roams freely across your
desktop (and every monitor), reacts to your cursor, can be dragged and patted, and
slowly earns **Sparks** you spend to unlock new characters.

Built for, and with, **Christopher Blair Hook**.

---

## Download & run (no coding needed)

Grab the latest build from the **[Releases](../../releases)** page:

- **`StudyBuddy-Setup-x.y.z.exe`**, installs it, adds a Start-menu/desktop shortcut,
  and keeps itself up to date automatically.

Only your buddy appears when the app starts. **Double-click the buddy**, or click the ⚡ icon
in your system tray (bottom-right, near the clock), to open **Shop & Settings**.

> Windows may show a SmartScreen warning the first time because the app isn’t
> code-signed yet. Click **More info → Run anyway**.

### Mac

- **`StudyBuddy-x.y.z-mac-arm64.dmg`**, Apple Silicon Macs (M1, M2, M3, M4…).
- **`StudyBuddy-x.y.z-mac-x64.dmg`**, older Intel Macs.
  (Not sure? Apple menu → **About This Mac**: “Chip: Apple M…” = arm64, “Processor: Intel” = x64.)

Open the .dmg and drag **Study Buddy** into **Applications**. The first time, macOS
will say it’s from an unidentified developer because the app isn’t Apple-signed:
**right-click the app → Open → Open**. (On newer macOS: try to open it once, then
go to **System Settings → Privacy & Security** and click **Open Anyway**.)

Look for the ⚡ icon in the menu bar (top-right) to open **Shop & Settings**.
On Mac, new versions show a pop-up with a **Download** button instead of
installing silently, just drag the new version over the old one in Applications.
Your Sparks and buddies are kept.

---

## What it does

- **Lives on the real desktop**, a transparent always-on-top layer, not a window.
- **Roams on its own**: walks, sits, naps, jumps, climbs the screen edges, and wanders
  across multiple monitors.
- **Reacts to you**: pat it with a click, drag it, throw it (sometimes it opens a parachute).
- **Study timer**: 25/5, 50/10 or your own length, a daily goal, your last 7 days, a
  countdown to your exams, a to-do list, and badges to earn. Your buddy reads along quietly while you focus.
- **Sparks**: your buddies earn them on their own, and a finished focus minute pays
  4 times as much. Feeding a buddy raises what it earns on its own.
- **14 buddies**: you start with **Blob**. The gumball machine hands out the others: Pib the
  cat, Boo the ghost, Captain Cram the hero, Merlo the wizard, Maple the red panda, Hoot the owl,
  Pebble the penguin, Biscuit the capybara, Cog the robot, Dune the fennec fox, Squiggle the octopus, Bobbin the spider (who spins a web in the corner that your cursor can snip) and Ember the dragon. Each has its own voice lines and special antics.
- **Several buddies at once**, plus names, colours, hats, glasses and scarves.
- **Personality & mischief**, from chill to naughty, with harmless desktop pranks (Windows).
- **Fits in**: size, speed, speech bubbles, reduce motion, start on login, pause.

---

## Run from source (for development)

```bash
npm install
npm start
```

### Build installers

```bash
npm run dist      # full installers into dist/  (see electron-builder.yml)
npm run pack      # quick unpacked build for testing
```

### Test build and release

- **Private test installer**: Actions tab, "Build & Release", **Run workflow** on any branch except
  `main`. The installer is attached to that run. Nobody gets an update.
- **Public release**: raise `version` in `package.json` and push to `main`. The workflow runs the
  tests, builds for Windows and macOS and publishes the release. Installed Windows copies update themselves.

---

## How it’s put together

```
src/
  main/        Electron main process
    main.js      windows, tray, Sparks, updates, messages between the windows
    engine.js    physics, state machine, non-repeating behaviour scheduler
    scripts.js   the special antics of each buddy
    launch.js    what may happen at startup (never opens the window)
    study.js, exams.js, tasks.js   study timer, daily goal, exam countdown, to-do list
    badges.js    one-time milestones and their rewards
    store.js     the save file
  renderer/    the buddy overlay (WebGL soft body, voice lines, costumes, art-<buddy>.js)
  settings/    the Shop & Settings window, hatching and the update popup
  mischief/    the desktop pranks
  shared/      catalog.js (buddies, prices, defaults) and code both sides use
scripts/       tools that draw the art, for example draw_dragon.js
test/          npm test
```

A new buddy starts with one entry in `src/shared/catalog.js` and a `scripts/draw_<buddy>.js`. The tests
name everything that is still missing: art, costumes, voice lines, antics.

---

*Sparks, unlocks and settings are saved locally on your computer.*
