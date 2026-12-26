# Changes to review (0.10.0 test build)

Everything since the released **0.9.1**. Nothing here is public yet: no user gets an update until you say so.
Go through the numbers and answer with, for example, "keep all, undo 4 and 12".

**Undoing.** Each change has its own commit. The ones marked *clean* can be undone on their own with `git revert <commit>` (tested).
The others share files with later changes, so a plain revert stops with a conflict: tell Claude the number and it will be taken out by hand.
Saved Sparks, buddies, levels and costumes stay as they are, whatever you keep.

## 1. What you asked for

| # | Change | How to check | Commit |
|---|---|---|---|
| 1 | **The window never opens at startup, only the buddy appears.** The cause: 0.9.1 gave the app a new Windows id, and Windows kept the old "start on login" entry beside the new one. The app was started twice, and the second start opened the window. The old entry is now removed. | Restart the PC with "Start on login" on. Only the buddy should appear. | `545859c` |
| 2 | **New users get a hint.** As the window stays closed, the buddy says "Double-click me to open the shop!" on the first three starts, until the shop has been opened once. | Only shows on a new install. Picture: [hint](docs/review/first-start-tip.png) | `64b194e` |

## 2. New buddies

Drawn from scratch, each with its own walk, sleep, reading pose, costumes that fit, colours, voice lines and three special antics.

| # | Buddy | Antics | Pictures | Commit |
|---|---|---|---|---|
| 3 | **Maple** the red panda, rare | has a cup of tea, tumbles, reads a book | [frames](docs/review/maple-frames.png), [Customise](docs/review/maple-customise.png) | `d5c48f4` |
| 4 | **Hoot** the teal owl, unique | flies a lap, turns its head all the way round, teaches | [frames](docs/review/hoot-frames.png), [costumes](docs/review/hoot-costumes.png), [flight](docs/review/hoot-flight.png), [Customise](docs/review/customise-hoot.png) | `ffbd7ad` |
| 5 | **Ember** the berry-pink baby dragon, legendary | toasts a marshmallow, flies a loop-the-loop, fire hiccups | [frames](docs/review/ember-frames.png), [costumes](docs/review/ember-costumes.png), [antics](docs/review/ember-antics.png) | `64dd95c` |
| 21 | **Pebble** the penguin, rare | slides across the floor on the belly, brings you the perfect pebble, goes fishing | [frames](docs/review/pebble-frames.png), [costumes](docs/review/pebble-costumes.png), [antics](docs/review/pebble-antics.png) | `a288c9d` |
| 22 | **Dune** the fennec fox, unique | leaps at tiny noises and lands nose first, digs for treasure, gets the zoomies | [frames](docs/review/dune-frames.png), [costumes](docs/review/dune-costumes.png), [antics](docs/review/dune-antics.png) | `81de6c2` |
| 27 | **Squiggle** the octopus, unique. Floats like Boo | juggles three balls, does four jobs at once, hides in a puff of ink and comes out somewhere else | [frames](docs/review/squiggle-frames.png), [costumes](docs/review/squiggle-costumes.png), [antics](docs/review/squiggle-antics.png) | `e5ec1e0` |
| 31 | **Biscuit** the capybara, uncommon | takes a hot bath, balances three oranges, eats watermelon very slowly | [frames](docs/review/capybara.png), [costumes](docs/review/capybara-costumes.png) | `1332934` |
| 34 | **Cog** the little robot, rare. A screen for a face | dances with an equaliser for a face, scans you, installs an update that goes slightly wrong | [frames](docs/review/cog.png), [costumes](docs/review/cog-costumes.png) | `f15bda3` |
| 37 | **Moss** the frog, uncommon. Really hops and climbs walls | snaps flies (the first try misses), sings with a puffed-up throat, stands under a leaf in the rain | [frames](docs/review/moss.png), [costumes](docs/review/moss-costumes.png) | `9b37d39` *clean* |

| # | Change | Commit |
|---|---|---|
| 30 | **Buddies play together.** With both on the desktop, Ember roasts marshmallows for Maple, Pebble gives Dune the perfect pebble, and Hoot teaches Squiggle, who takes notes with every arm. Captain Cram shows off while Biscuit goes on eating (`1332934`), and Cog measures Biscuit's stress: 0% (`f15bda3`). Moss sings while Cog dances (`9b37d39`). Boo and Blob, and Merlo and Pib, already had theirs. [Picture, put together from the frames](docs/review/scenes.png) | `ce98a5c` |

## 3. Prices and Sparks

| # | Change | Before | Now | Commit |
|---|---|---|---|---|
| 6 | First new buddy from the gumball machine | 300,000 | **100,000** | `4cfaf29` |
| | Each next buddy | 1.6 times more | 1.8 times more, but never above 1,000,000. Cheaper than before for every buddy | `fc5658d`, `8571ef9` |
| | A finished focus minute | 60 Sparks, about what the app earns by itself anyway | **4 times** what your buddies earn by themselves, feeding not counted | |
| | Daily study goal bonus (new, see 9) | none | **50 Sparks per minute of your goal**, so 5,000 for 100 minutes, at most 10,000 | `fc5658d` |

Calculated for the app being open 5 hours a day. "Feeds a lot" buys every level that pays itself back within a day.

| | First new buddy | All 13 other buddies |
|---|---|---|
| 0.9.1 prices (if it had as many buddies), 2 hours of study a day | day 12 (feeds a lot: 4) | day 2326 (feeds a lot: 287) |
| 0.9.1 prices, no study | day 17 (4) | day 2528 (290) |
| **New, 2 hours of study a day** | **day 2 (feeds a lot: 1)** | **day 61 (feeds a lot: 18)** |
| **New, no study** | **day 6 (2)** | **day 165 (22)** |

Before and after: [Buddies](docs/review/before-after-buddies.png). Left is 0.9.1.

## 4. Study

| # | Change | Commit |
|---|---|---|
| 7 | **Your own timer length** beside 25/5 and 50/10. Starts at 40/8 and has no long break. [Picture](docs/review/study-custom.png) | `893373e` |
| 8 | **After a break the timer waits for you.** It used to start the next focus block by itself, also when you were away. A new setting, "Start the next block by itself", brings that back. [Picture](docs/review/break-over.png) | `00749a3` |
| 9 | **Last 7 days and a daily goal** with a bonus when you reach it. [Picture](docs/review/study-history.png) | `df99a07` |
| 10 | **Exam countdown**, up to 8 exams. The buddy mentions the nearest one, at most every 3 hours and never while you focus. [Picture](docs/review/study-exams.png) | `5fc3895` |
| 25 | **A soft chime when a focus block or break ends.** Off until you switch it on in Settings; it plays once so you hear what you get. [Picture](docs/review/stats-and-chime.png) | `a1367df`, `e77db8f` |
| 26 | **Study stats show focus time**: today, the last 7 days and your best day. Same picture. | `a1367df` |
| 28 | **To-do list** on the Study tab, up to 12 tasks. The first open task is shown under the timer while you focus; finished ones stay until the end of the day. [Picture](docs/review/todo-list.png) | `64325dc` |
| 32 | **Badges.** Twelve milestones on the Study tab (first block, streaks, a two-hour day, daily goals, collecting buddies). Each pays once, 1,000 to 50,000 Sparks; what people already did counts at the first start. The day counts in section 3 leave these rewards out. [Picture](docs/review/badges.png) | `2b14f94` |
| 38 | **Every buddy reads while you focus.** Blob, Boo, Pib and Captain Cram only sat there; now they hold a book, their eyes follow the lines and a page turns now and then. Extra buddies on the desktop read along too (`1a43f44`): before, only the main one did. [Picture](docs/review/reading.png), [together](docs/review/study-group.png) | `225b5fb` |

Before and after: [Study](docs/review/before-after-study.png). The code these four build on is `3d46522`.

## 5. Look and settings

| # | Change | Commit |
|---|---|---|
| 11 | **Hatching shows the real buddy** instead of an emoji. [Picture](docs/review/hatch.png) | `2bf4363` |
| 12 | **The window works with keyboard and screen reader**, has better contrast and clearer texts. | `9924019` *clean* |
| 13 | **"Reduce motion" really calms the buddies.** It did very little before. No big antic after a focus block either. | `e1964d6`, `fc5658d` |
| 14 | **Boo talks and naps as often as the others.** It was four times as much. | `fc433dc` *clean* |
| 23 | **Eight new costumes** (4,000 to 25,000 Sparks): bunny ears, propeller cap, pirate hat, halo, heart glasses, eye patch, little bell, flower garland. [Picture](docs/review/new-costumes.png) | `e140859` *clean* |
| 24 | **The gumball machine shows how far the next buddy is**, in Sparks and in focus time. The button disappears once the collection is complete. [Picture](docs/review/crank-progress.png) | `9c7a9b3` |
| 35 | **What's new.** After an update a card at the top of the window lists the news until "Got it"; the buddy mentions it once. New users never see it. The public release page gets a [real text](docs/releases/0.10.0.md) instead of only the version number. [Picture](docs/review/whats-new.png) | `adc5305` |
| 36 | **Your save is copied before an update** (`buddy-save.from-<version>.json`, the newest three), so going back loses nothing. | `a8af6f3` *clean* |

## 6. Bugs fixed

| # | Bug | Commit |
|---|---|---|
| 15 | Blob could freeze in its climbing pose, or keep hopping against the edge of the screen. | `6f6284e` |
| 16 | Desktop pranks stopped for good once several buddies were out. | `527cb5b` |
| 17 | After sleep, a helper process could stay behind. After a slow login, the app could keep using the weaker fallback. | `18dd199` *clean* |
| 18 | Earning Sparks wrote to the disk every second. | `4e947e1` *clean* |
| 19 | "Start on login" ignored it when you had switched the app off in Task Manager, and the update popup took the focus while you were typing. | `78f6f13` |
| 20 | Safety: damaged settings are repaired, the app's pages cannot open other windows, and slow software graphics are tried again after an update. (In test builds beta.1 to beta.3 this also stopped the buddy from coming back after a graphics hiccup; fixed in beta.4.) | `d70e929`, `75adb6c` |
| 29 | On PCs without working graphics drivers, the cards in the window turned grey bit by bit until the text was hard to read. This was already so in 0.9.1. [Before and after](docs/review/software-mode.png) | `74641fb` |
| 33 | Pop-ups were cut off when longer than the buddy's window ("Daily goal! +5,000"), and covered each other and the spoken line when a block ended. This was already so in 0.9.1. [Now](docs/review/celebration.png) | `4b1f8c4` *clean* |
| 39 | At the start of a focus block the spoken line covered the timer above the buddy. | `33a7710` |
| 40 | With "Pause idle points" on, two buddies could still start a scene together. Antics alone already respected it. | `6408788` *clean* |

README and START-HERE were out of date (they promised a portable version that does not exist) and are corrected.
Tests only, nothing you can notice: `502ec1c`, `2288e32`, `21e7872`. Version number: `10685df`.

## Before you publish

This test build is called **0.10.0-beta.10**. A version with "beta" in it must never go to `main`: installed apps would look for an update file that is not there. The release workflow now refuses it. Set the version to `0.10.0` first, or ask Claude to publish.

## Trying it: the dev version (start here)

**Study Buddy Dev** installs beside your normal Study Buddy. It has its own save, so your real Sparks and buddies are not touched, and it never updates itself.

1. Open the build page Claude gave you, sign in to GitHub, and download **study-buddy-dev-win** at the bottom. It is a zip with `StudyBuddy-Dev-Setup-0.10.0-beta.10.exe` in it.
2. Quit your normal Study Buddy so you do not mix them up, then run the installer. Windows may warn about an unknown publisher: More info, Run anyway.
3. Right-click the tray icon ("Study Buddy DEV BUILD") and choose **DEV: unlock every buddy**. Sparks are endless, so every costume can be bought. The other DEV items start each antic of the newer buddies at once.
4. To see several together, double-click the buddy and tick "On desktop" on the cards in the Buddies tab.

The dev version cannot show three things: starting with Windows (1 and 19), the what's-new card with the save copy (35 and 36), and how fast Sparks really come in (6). Use the normal test build below for those.

## Trying the normal test build, and going back

1. Open the build page Claude gave you, sign in to GitHub, and download **study-buddy-win** at the bottom. It is a zip with `StudyBuddy-Setup-0.10.0-beta.10.exe` in it.
2. Quit Study Buddy, then run the installer. Windows may warn about an unknown publisher: More info, Run anyway.
3. It replaces your 0.9.1 and uses your own Sparks and buddies. When 0.10.0 is published later, it updates itself.

**Going back to 0.9.1:** install it again from the Releases page. Sparks, buddies, levels and streak stay. Costumes that are new in 0.10.0 disappear, with the Sparks you paid for them. To get exactly your old save back, quit the app, open `%APPDATA%\Study Buddy`, delete `buddy-save.json` and rename `buddy-save.from-0.9.json` to `buddy-save.json`.

## Please try these on your own PC

They only exist on real Windows and could not be tried on the computer this was made on:

1. Restart with "Start on login" on: one buddy, no window (1).
2. Switch the app off in Task Manager > Startup apps, then restart: it stays off (19).
3. Let the PC sleep and wake it: the buddy still walks on windows and can be clicked (17).
4. Finish a break and click the notification: the next block starts (8).
5. Let several buddies out with Mischief high: pranks keep coming (16).

The Mac version has not been tried at all.
