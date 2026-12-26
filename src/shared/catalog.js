// Single source of truth for characters, costs and app constants.
// Metadata lives here (main process owns it); the visual art + rigs live in
// the renderer (src/renderer/characters.js), keyed by the same `id`.

const CURRENCY = { name: 'Sparks', symbol: '⚡' }; // ⚡
// DEV-ONLY testing tools (bonus Sparks + sell buddy). MUST be false for public
// releases, set to false in the commit that merges dev -> main. (search: DEV_TOOLS)
const DEV_TOOLS = false;
// Cost of the first gumball-machine roll (random unowned buddy); every extra buddy you own makes the next one GUMBALL_STEP times dearer, up to GUMBALL_MAX (gumballPrice below).
// Base earn is 1 Spark/sec (+0.4/sec per extra owned buddy, +0.1/sec per feed level) and a finished focus minute pays 4 times that rate, feeding not counted
// (STUDY_PAY in src/main/study.js). With the app open 5 h a day the first friend takes about 2 days for somebody who studies 2 h of it,
// and most of a week for somebody who only leaves it running: a real reward, and studying is the fast way. (Was 300000: 12 and 17 days.)
// All seven take 2 to 8 weeks with 2 h of study a day, depending on how much is spent on feeding. Every crank is cheaper than it was in 0.9.1 (300000, x1.6).
const GUMBALL_COST = 100000, GUMBALL_STEP = 1.8, GUMBALL_MAX = 1000000;   // the ceiling keeps the last buddies within reach, however many there are

// move:  'walk'  gravity, walks + climbs edges
//        'float' drifts, ignores gravity (ghosts)
//        'fly'   drifts higher + swoops (birds)
//        'swim'  lurks below the screen, surfaces in arcs (sea creatures)
// rarity: common | uncommon | rare | unique | legendary  (drives the future gacha)
// Focused on Blob while we perfect the art/animation pipeline. More characters
// return later via the gacha, each generated through the Canva -> cutout ->
// soft-body-mesh pipeline. (search: ROSTER)
const CHARACTERS = [
  { id: 'blob',  name: 'Blob', tier: 1, move: 'walk',  rarity: 'common',   cost: 0,   personality: 'sunny', sizeScale: 0.66, blurb: 'A cheerful little slime. Squishy, glossy, alive.', implemented: true },
  { id: 'ghost', name: 'Boo',  tier: 1, move: 'float', rarity: 'uncommon', cost: 600, personality: 'shy',   blurb: 'A bashful ghost, floats, swirls, and phases in and out.', implemented: true },
  { id: 'cat',   name: 'Pib',  tier: 1, move: 'walk',  gait: 'step', rarity: 'rare', cost: 900, personality: 'playful', blurb: 'A cozy orange tabby, strolls about, sits to watch, and curls up for naps. Now and then it spots a butterfly and gives chase.', implemented: true },
  { id: 'panda', name: 'Maple', tier: 1, move: 'walk', gait: 'step', rarity: 'rare', cost: 1200, personality: 'cosy', blurb: 'A red panda in a leaf-green scarf. Brews tea, reads beside you while you focus, and rolls across the desktop like a stripy ball.', implemented: true },
  // Tier 2: rarer (unique), but can come out of any crank.
  { id: 'hero',  name: 'Captain Cram', tier: 2, move: 'walk', gait: 'step', rarity: 'unique', cost: 1500, personality: 'hyper', blurb: 'A tiny 16-bit caped crusader fuelled by revision. Leaps off the top of the screen, patrols the skies and powers up with +1 INT.', implemented: true },
  { id: 'owl',   name: 'Hoot', tier: 2, move: 'walk', gait: 'step', rarity: 'unique', cost: 1800, personality: 'wise', blurb: 'A teal owl who never skipped a class. Flaps across the desktop, gives tiny lectures and can turn its head all the way round.', implemented: true },
  { id: 'fox', name: 'Dune', tier: 2, move: 'walk', gait: 'step', rarity: 'unique', cost: 1600, personality: 'curious', blurb: 'A fennec fox with enormous ears. Pounces on tiny noises, digs for treasure and gets the zoomies.', implemented: true },
  { id: 'capybara', name: 'Biscuit', tier: 1, move: 'walk', gait: 'step', rarity: 'uncommon', cost: 800, personality: 'calm', blurb: 'A capybara that nothing can upset. Takes hot baths, balances oranges and eats watermelon very slowly.', implemented: true },
  { id: 'robot', name: 'Cog', tier: 2, move: 'walk', gait: 'step', rarity: 'rare', cost: 1000, personality: 'precise', blurb: 'A little robot with a screen for a face. Dances, scans everything and installs updates at the worst moment.', implemented: true },
  { id: 'penguin', name: 'Pebble', tier: 2, move: 'walk', gait: 'step', rarity: 'rare', cost: 900, personality: 'cheerful', blurb: 'A round little penguin. Slides on its belly, goes fishing and brings you the very best pebbles.', implemented: true },
  { id: 'octopus', name: 'Squiggle', tier: 2, move: 'float', rarity: 'unique', cost: 1900, personality: 'helpful', blurb: 'An octopus that floats about your desktop. Juggles, does four jobs at once and hides in a puff of ink.', implemented: true },
  { id: 'spider', name: 'Bobbin', tier: 2, move: 'float', gait: 'web', rarity: 'unique', cost: 1700, personality: 'crafty', blurb: 'A spider that lives in the top corner of your screen and spins a web across it. Your cursor is a pair of scissors, so expect a few looks.', implemented: true },
  { id: 'dragon', name: 'Ember', tier: 3, move: 'walk', gait: 'step', rarity: 'legendary', cost: 2400, personality: 'fiery', blurb: 'A real dragon in a small size. Breathes fire along your taskbar, dives out of the sky, sleeps on a hoard of gold and shows you its true form.', implemented: true },
  // Tier 3: legendary. Sprite-only spell antics (levitate, potions, blink, study, star show) plus the big desktop spells.
  { id: 'wizard', name: 'Merlo', tier: 3, move: 'walk', gait: 'step', rarity: 'legendary', cost: 3000, personality: 'wise', blurb: 'A tiny 16-bit wizard who opens portals, brews potions and hurls fireballs across your desktop, between bouts of serious spellbook revision.', implemented: true },
];

// Buddies that left the app (Moss the frog, after 0.10.0). store.js takes them out of a save and pays the crank back; never reuse one of these ids.
const RETIRED_IDS = ['frog'];

// Which buddies the gumball machine can hand out: every implemented buddy you don't own yet.
// Tiers no longer gate the machine (since 0.8): any buddy can come out of any crank, weighted by rarity.
function tierUnlocked(tier, owned) { return true; }
function rollPool(owned) { return CHARACTERS.filter(c => c.implemented && !owned.includes(c.id)); }
function lockedIds(owned) { return []; }
// Pick one buddy from the pool, weighted by rarity (rarer = less likely, never impossible).
function pickWeighted(pool, rand) {
  const r = typeof rand === 'function' ? rand : Math.random;
  const w = (c) => (RARITIES[c.rarity] && RARITIES[c.rarity].weight) || 1;
  const total = pool.reduce((a, c) => a + w(c), 0);
  let x = r() * total;
  for (const c of pool) { x -= w(c); if (x < 0) return c; }
  return pool[pool.length - 1];
}

const RARITIES = {
  common:    { label: 'Common',    color: '#9aa4b2', weight: 50 },
  uncommon:  { label: 'Uncommon',  color: '#54e0a0', weight: 30 },
  rare:      { label: 'Rare',      color: '#53b9ff', weight: 15 },
  unique:    { label: 'Unique',    color: '#c08bff', weight: 6 },
  legendary: { label: 'Legendary', color: '#ffb43f', weight: 2 },
};

const PERSONALITIES = ['chill', 'hyper', 'sleepy', 'naughty'];

// ---- TEST BUILD: every implemented character is owned so movement/looks can
// be checked without grinding. For release, set owned back to ['blob'] and let
// the gacha hand them out. (search: TEST_UNLOCK_ALL)
const IMPLEMENTED_IDS = CHARACTERS.filter(c => c.implemented).map(c => c.id);

const DEFAULTS = {
  version: 6,
  sparks: 800,                 // a little to play with (feeding, a first look at the Wardrobe prices); the gumball machine costs far more
  active: 'blob',
  owned: ['blob'],             // start with just Blob; everyone else lives in the gumball machine
  levels: {},
  shopSeen: false,             // the Shop & Settings window has been opened at least once
  shopTips: 0,                 // how often the buddy has told the user how to open it (three times at most)
  newsSeen: '', newsTold: '',  // "What's new": the news whose card was dismissed / that the buddy mentioned (src/shared/whatsnew.js)
  names: {},                   // per-character custom names { blob: 'Gloop' }
  colors: {},                  // per-character hue-rotate degrees { blob: 120 }
  cosmetics: { owned: [], equipped: {} },   // Wardrobe: owned item ids + per-buddy equipped { charId: { head, face, neck } } (src/shared/wardrobe.js)
  codes: [],                   // redeemed easter-egg codes (future)
  study: { total: 0, streak: 0, lastDay: '', today: 0, todayDay: '' },   // study timer stats (src/main/study.js)
  settings: {
    size: 50,                 // XS by default (now goes much smaller)
    speed: 1.0,
    personality: 'chill',
    mischief: 25,
    sound: false,
    speech: true,
    chatter: 0.6,              // 0..1 how talkative (ghost gets scaled down)
    startOnBoot: true,   // on by default (v0.5.2+)
    paused: false,
    stayPut: false,            // "naughty corner": stay in place, idle animations only
    reduceMotion: false,
    windowAware: true,         // perch on the active window's top edge (Windows)
    showAll: false,
    hideBuddies: [],           // multi-pet: owned buddies the user chose NOT to show (ids)            // show every owned pet at once (future multi-pet)
    studyFocusMin: 40,         // study timer: the user's own (custom) focus and break lengths in minutes, see CUSTOM in src/shared/studyview.js
    studyBreakMin: 8,
    studyAuto: false,          // start the next focus block by itself when a break ends (false: wait for the user, so nobody earns sessions while away)
    studyNotify: true,         // system notification when a focus block or a break ends (the buddy may be hidden behind a fullscreen app)
    antics: true,              // now-and-then special antics (cat butterfly chase, Captain Cram's stunts)
    deskMischief: true,        // desktop mischief (overlay illusions, Windows): ON by default since 0.7.1. An explicit false (turned off, or tray "Stop mischief") stays off
    studyGoal: 100,            // study timer: daily goal in focus minutes (0 = off)
    deskMischiefFreq: 'normal',// rare | normal | chaos
  },
};

// ---- Wardrobe: cosmetics bought with Sparks, one item per slot per buddy ----
// Art lives in src/renderer/art-cosmetics.js (scripts/gen_cosmetics.py); anchors per buddy and pose in src/renderer/cosmetics.js.
// `not` lists buddies that cannot wear an item (Merlo already has the iconic hat, so he takes no head items).
const COSMETIC_SLOTS = ['head', 'face', 'neck'];
const COSMETICS = [
  { id: 'blush',         slot: 'face', name: 'Blush stickers',  price: 2000 },
  { id: 'beanie',        slot: 'head', name: 'Cosy beanie',     price: 2000, not: ['wizard'] },
  { id: 'party_hat',     slot: 'head', name: 'Party hat',       price: 3000, not: ['wizard'] },
  { id: 'bow_tie',       slot: 'neck', name: 'Bow tie',         price: 3000 },
  { id: 'flower_crown',  slot: 'head', name: 'Flower crown',    price: 4000, not: ['wizard'] },
  { id: 'eye_patch',     slot: 'face', name: 'Eye patch',       price: 4000 },
  { id: 'bell',          slot: 'neck', name: 'Little bell',     price: 4000 },
  { id: 'grad_cap',      slot: 'head', name: 'Graduation cap',  price: 5000, not: ['wizard'] },
  { id: 'round_glasses', slot: 'face', name: 'Round glasses',   price: 5000 },
  { id: 'chef_hat',      slot: 'head', name: 'Chef hat',        price: 6000, not: ['wizard'] },
  { id: 'scarf',         slot: 'neck', name: 'Cosy scarf',      price: 6000 },
  { id: 'monocle',       slot: 'face', name: 'Monocle',         price: 7000 },
  { id: 'bunny_ears',    slot: 'head', name: 'Bunny ears',      price: 7000, not: ['wizard'] },
  { id: 'lei',           slot: 'neck', name: 'Flower garland',  price: 7000 },
  { id: 'frog_hat',      slot: 'head', name: 'Frog hat',        price: 8000, not: ['wizard'] },
  { id: 'star_shades',   slot: 'face', name: 'Star sunglasses', price: 9000 },
  { id: 'propeller_cap', slot: 'head', name: 'Propeller cap',   price: 9000, not: ['wizard'] },
  { id: 'heart_glasses', slot: 'face', name: 'Heart glasses',   price: 10000 },
  { id: 'top_hat',       slot: 'head', name: 'Top hat',         price: 12000, not: ['wizard'] },
  { id: 'pirate_hat',    slot: 'head', name: 'Pirate hat',      price: 15000, not: ['wizard'] },
  { id: 'halo',          slot: 'head', name: 'Halo',            price: 25000, not: ['wizard'] },
  { id: 'crown',         slot: 'head', name: 'Royal crown',     price: 40000, not: ['wizard'] },
  { id: 'gold_medal',    slot: 'neck', name: 'Gold medal',      price: 40000 },
];
function cosmeticById(id) { return COSMETICS.find(c => c.id === id); }
function canWear(charId, item) { return !!item && !(item.not && item.not.includes(charId)); }

function characterById(id) { return CHARACTERS.find(c => c.id === id); }
// On-screen size for a buddy: the Size setting times its own scale (Blob reads one size step smaller, so its Medium is the old Small).
function sizeFor(id, size) { const c = characterById(id), k = c && c.sizeScale > 0 ? c.sizeScale : 1; return Math.round((size || 140) * k); }

// price of the next crank for someone who owns these buddies, rounded to 1000
function gumballPrice(owned) {
  const n = CHARACTERS.filter(c => c.implemented && (owned || []).includes(c.id)).length;
  return Math.round(Math.min(GUMBALL_MAX, GUMBALL_COST * Math.pow(GUMBALL_STEP, Math.max(0, n - 1))) / 1000) * 1000;
}

module.exports = { RETIRED_IDS, gumballPrice, GUMBALL_STEP, GUMBALL_MAX, sizeFor, tierUnlocked, rollPool, lockedIds, pickWeighted, CURRENCY, DEV_TOOLS, GUMBALL_COST, CHARACTERS, RARITIES, PERSONALITIES, DEFAULTS, characterById, IMPLEMENTED_IDS, COSMETICS, COSMETIC_SLOTS, cosmeticById, canWear };
