// Num Rush — every tunable number lives here. Edit and reload the page.
// A number with its sign shown (−30, +20): relic tooltips quote their trigger numbers this way.
const fmtSigned = (n) => (n < 0 ? '−' + Math.abs(n) : '+' + n);

window.CONFIG = {
  // The stage plan (BUILD_07 §B6). Each stage's type is decided as the run reaches it.
  schedule: {
    BOSS_FIRST: 10,            // the first boss stage
    BOSS_EVERY_MIN: 10,        // then a boss every 10–12 stages
    BOSS_EVERY_MAX: 12,
    SHOP_START: 5,             // no shop before this stage
    SHOP_MIN_GAP: 5,           // no shop closer than this to the last one
    SHOP_FORCE_AFTER: 8,       // a shop is forced this many stages after the last one at the latest
    SHOP_CHANCE_BASE: 0.15,    // per eligible stage: base chance...
    SHOP_CHANCE_STEP: 0.05,    // ...+this for each further stage without a shop...
    SHOP_CHANCE_CAP: 0.25,     // ...up to this (proposed in BUILD_07; confirm in playtests)
    EVENT_MIN_NORMAL_BETWEEN: 1,  // BUILD_18 §6: at least this many normal fights between two event stages (shop, question room, special level)
    EVENT_MAX_NORMAL_RUN: 3,      // ...and no more than this many normal fights in a row: then an event is forced
    QUESTION_FIRST: 3,         // the first stage a question room can appear (not in the spec: chosen here)
    QUESTION_CHANCE: 0.25,     // chance per eligible stage (not in the spec: chosen here)
    QUESTION_COOLDOWN_MIN: 5,  // after a question room, none for this many stages...
    QUESTION_COOLDOWN_MAX: 7,  // ...to this many
  },

  // Stage map: how many stages show around the current one, and how they move.
  map: {
    PREV_VISIBLE: 1,           // stages shown before the current one
    AHEAD_VISIBLE: 2,          // stages shown after it
    SLIDE_MS: 500,             // the lineup slides one node left in this long
    // BUILD_11 §2: the circles are as large as fit allows, up to MAP_NODE_TARGET (3× the original 66 px).
    MAP_NODE_TARGET: 198,      // the largest a circle gets (px); the row shrinks it to fit the window
    MAP_CURRENT_SCALE: 1.25,   // the current stage is this much bigger than the others (no ring)
    MAP_SPACING_RATIO: 1.5,    // distance between node centres, as a multiple of a circle's diameter
    MAP_MARGIN_PX: 56,         // clear space kept to the screen edges (and the HUD and content around the row)
    MAP_MAX_WIDTH: 1700,       // the row never gets wider than this
    MAP_NUM_GAP: 0.14,         // space between a circle and its number, as a share of the circle's diameter
    MAP_NUM_SIZE: 0.26,        // stage number size, as a share of the circle's diameter
    MAP_PILL_SIZE: 0.13,       // WIN / LOSS pill text size, as a share of the circle's diameter
    MAP_BORDER: 0.05,          // circle border width, as a share of the circle's diameter
    MAP_FONT: "'Rubik', 'Inter', 'Segoe UI', system-ui, sans-serif", // one clean sans-serif for the whole row
    MAP_FONT_WEIGHT: 700,
    // MAP_TYPE_COLORS: the icon and the circle border.
    MAP_TYPE_COLORS: {
      fight: '#ffffff',        // normal fight: white
      boss: '#ff4d4d',         // boss: the HP-bar danger red
      shop: '#ffd34d',         // shop: the coin gold
      question: '#9670d2',     // question room: the special-card purple
      restrict: '#ff8a1f',     // restriction level: orange
      bonus: '#3fa9ff',        // bonus fight (a question room that rolled it): blue
      treasure: '#ffd34d',     // what the room shows once you have entered it
      exchange: '#4fd1c5',
      pick: '#ff8fb8',
    },
    HIDE_QUESTION_ROOMS: true, // BUILD_15 Part B: question rooms and special rooms look like one plain mystery node until you enter them (BUILD_33: Question Sense is gone)
    // MAP_GLOW: which types glow, and how far (px at a 198 px circle; it scales with the circle).
    MAP_GLOW: { boss: true, bonus: true, fight: false, shop: false, question: false, restrict: false, SPREAD: 30 },
    MAP_WIN_COLOR: '#3ecf6a',  // WIN pill
    MAP_LOSS_COLOR: '#ff5c5c', // LOSS pill
  },

  boss: {
    targetScale: 1.6,          // boss target = normal target for that stage x this
    scoreMult: 2,              // fight base score x this when you beat a boss
    parts: 2,                  // BOSS_PARTS: bosses after the first are this many fights back to back
    BOSS_TWO_PART_FROM: 3,     // BUILD_14 §5: bosses 1 and 2 are one fight each (label "BOSS"); boss 3 and later have two parts
    BOSS2_SCALE: 1.25,         // boss 2's number = round(boss 1's number × this) (proposed: tune in playtests)
    SINGLE_WIN: 20,            // BOSS_SINGLE_WIN_REWARD: coins for beating a single-part boss
    SINGLE_LOSE: 7,            // coins for losing it
    FIRST_BOSS_VALUE_MIN: 70,  // BUILD_12 §5.1: the first boss's number is rolled from MIN to MAX (FIRST_BOSS_VALUE_MAX is the cap)
    FIRST_BOSS_VALUE_MAX: 75,
    PART2_SCALE: 1.30,         // BOSS_PART2_SCALE (BUILD_10 §6): part 2's number = round(part 1's number × this)
    PREVIEW_OPACITY: 0.35,     // BOSS_PREVIEW_OPACITY: part 2's number, faded red, at the side during part 1
    PREVIEW_COLOR: '#ff4d4d',
    TRANSITION_MS: 700,        // BOSS_TRANSITION_MS: part 1 slides out, part 2 glides to the centre
    partCoins: [20, 20],       // BUILD_34 C: coins a two-part boss pays for beating [part 1, part 2]. Part 1's are paid the moment it is cleared, part 2's with the final screen; the total (40) is what the two parts always paid together
    partLoss: 7,               // BOSS_PART_LOSS_REWARD: coins for losing part 1 (then part 2 follows)
    resetChain: true,          // part 2 starts with the chain back at its start value (BUILD_07 §A3)
    BANNER_MS: 2600,           // BUILD_34 C, BUILD_35 A: the boss part 1 card stays this long (14 px text takes longer to read)
    NOTE_MS: 4500,             // BUILD_34 B3: the note at the start of part 1 stays this long (or until the first card)
    nextPartMs: 900,           // the pause (the "PART 1 DOWN" label) before the transition starts
    partLabelMs: 500,          // when the part-down label shows
  },

  // Question rooms: the room type is rolled on entering a question stage. Must total 100.
  questionRooms: {
    WEIGHTS: { fight: 33, treasure: 25, pick: 18, exchange: 16, bonus: 8 },
  },

  // Reward cards (treasure, card pick, bonus fight). Weights by rarity; specials are included.
  cardRewards: {
    WEIGHTS: { uncommon: 48, common: 35, rare: 12, special: 5 },
    // The cards each rarity can give. Specials are rolled from specials.KINDS.
    COMMON: ['-2', '-3', '-4', '-5', '+1', '+2', '+3', '+4'],
    UNCOMMON: ['-6', '-7', '-8', '-9', '-10', '+5', '+6', '+7', '+8', 'x2'],
    RARE: ['-11', '-12', '+10', '+12', '+15', '+18', '+20', 'x3', '÷2', '÷3', '÷4', '÷5'],
  },

  treasure: {
    COINS: [15, 30],           // coin option
    HEAL: [15, 25],            // health option
    SLOT: 1,                   // +1 card slot option
    ICON_COLORS: { coin: '#ffd34d', heart: '#ff5c5c', slot: '#56b4e9' }, // the custom tile icons (BUILD_11 §6)
    TILE_GLOW: 'rgba(255, 211, 77, 0.55)', // hover and focus glow
  },

  // Exchange (BUILD_09 §5): pick a card from your deck, press Choose, and the randomizer in the
  // second box spins through cards of the same rarity, slows down and stops on the trade.
  exchange: {
    SKIP_HP_COST: 10,          // EXCHANGE_SKIP_HP_COST: skipping (before Choose) costs this much health
    RANDOMIZER_MS: 2000,       // EXCHANGE_RANDOMIZER_MS: total spin time
    RANDOMIZER_TICK_MS: 60,    // the first step of the spin...
    RANDOMIZER_SLOW: 1.12,     // ...each step this many times longer than the last
    GRID_COLUMNS: 4,           // EXCHANGE_GRID_COLUMNS: the deck popup shows this many cards per row
  },

  // Multiples of 5 and frozen cards (BUILD_09 §8). Restriction levels replace a normal fight slot.
  // "Stay positive" is held back: not in RULES, not built.
  restrict: {
    FIRST_STAGE: 5,            // RESTRICT_FIRST_STAGE: the first restriction level can appear from this stage
    GAP_MIN: 4,                // RESTRICT_GAP_MIN: the next one comes this many stages later...
    GAP_MAX: 6,                // RESTRICT_GAP_MAX: ...up to this many (random)
    RULES: ['multiples5', 'frozen', 'stayPositive', 'cardLimit'], // active rules; one is picked at random per level
    RULE_MIN_STAGE: { multiples5: 1, frozen: 1, stayPositive: 5, cardLimit: 10 }, // BUILD_18 §3: a rule only appears from this stage
    // BUILD_23 A4 (RULE_DAMAGE): the damage ladders. A rule's damage is the entry with the highest "from" at or below the current stage.
    RULE_DAMAGE: {
      multiples5:   [{ from: 1, hp: 5 }, { from: 25, hp: 10 }, { from: 40, hp: 15 }],   // landing on a multiple of 5 (the rule first appears at stage 5)
      stayPositive: [{ from: 1, hp: 15 }, { from: 25, hp: 25 }, { from: 40, hp: 40 }],  // the first play that leaves the number below 0, once per fight
    },
    CARD_LIMIT_LADDER: [{ from: 10, cards: 4 }, { from: 20, cards: 6 }, { from: 30, cards: 8 }, { from: 40, cards: 10 }], // fixed by stage band
    NO_REPEAT_BAGS: true,      // BUILD_23 A7: special levels and room types come out of shuffle bags: never the same one twice in a row
    FREEZE_COUNT: 2,           // frozen cards: this many are frozen after the deal and after every play...
    FREEZE_MIN_PLAYABLE: 1,    // ...but at least this many stay playable (freeze = min(FREEZE_COUNT, hand − this))
    // BUILD_23 A3 (RULE_TEXT): the rule banner's wording, one short line. <b> marks the key words (yellow). {n} = the real damage for the current stage, {limit} = the card limit, {freeze} = how many cards freeze.
    RULE_TEXT: {  // BUILD_33: the banner is one short line (it must fit in one line at the smallest size): the subject is always "the enemy number"; the full sentence with the level's name is RULE_LONG
      multiples5: 'Enemy number on a <b>multiple of 5</b>: lose <b>{n} HP</b>.',
      frozen: '<b>{freeze} cards</b> are <b>frozen</b> each turn: can’t be played.',
      stayPositive: 'Enemy number <b>below 0</b>: lose <b>{n} HP</b> (once per fight).',
      cardLimit: 'Play only <b>{limit} cards</b>. Each counts <b>double</b>.',
    },
    RULE_NAME: { multiples5: 'Multiples of 5', frozen: 'Frozen cards', stayPositive: 'Stay positive', cardLimit: 'Card limit' }, // BUILD_33: the four special levels, always called by these names
    RULE_LONG: {  // BUILD_33: the whole rule in one plain sentence (the banner's tooltip and the text tables); same placeholders as RULE_TEXT
      multiples5: 'Multiples of 5: whenever a card leaves the enemy number on a multiple of 5, you lose {n} HP.',
      frozen: 'Frozen cards: after every card you play, {freeze} cards in your hand freeze. Frozen cards cannot be played that turn.',
      stayPositive: 'Stay positive: the first time the enemy number goes below 0 in a fight, you lose {n} HP. This happens once per fight.',
      cardLimit: 'Card limit: you can play only {limit} cards in this fight, and each card counts double.',
    },
    TEXT: {
      logHit: 'multiple of 5', // moves log: (−5 HP, multiple of 5)
      logBelow: 'below 0',     // moves log: 3 −8 = −5  (−15 HP, below 0)
      cardsPlayed: (played, of) => `${played} / ${of}`,   // BUILD_23 A3: the counter on the right end of the banner (cards played / the limit)
      limitUsed: 'Card limit reached',
      belowRow: 'Enemy number went below 0 (once per fight)', // BUILD_27 A1: the result row for the Stay positive penalty paid when a fight ends below 0
      recycleLog: 'Recycle: new hand',
    },
    // BUILD_18 Part 4: the banner: shows big in the centre, then slides to its place under the number and stays
    RULE_BANNER_MAX_W: 900,    // BUILD_23 A3: the banner is wide and short: up to this wide (units), at most RULE_BANNER_MAX_H tall, 1 line where the text fits, never more than 2
    RULE_BANNER_MAX_H: 60,
    RULE_BANNER_INTRO_MS: 2000,
    RULE_BANNER_SLIDE_MS: 550,
    RULE_BANNER_INTRO_SCALE: 1.15,  // BUILD_21: the 2-second intro is only slightly bigger than the normal banner
    RULE_BANNER_COLOR: '#e0242e',      // the banner's outline: a clear red-orange, apart from the rare card orange (BUILD_24 A8)
    RULE_BANNER_KEY_COLOR: '#ffd34d',  // the key words (yellow)
    RULE_BANNER_BG: 'rgba(14, 15, 22, .78)', // BUILD_21: a dark, slightly see-through strip
    RULE_BANNER_TRIANGLE: '#ffd34d', RULE_BANNER_EXCL: '#14110a', // the yellow warning triangle and its dark exclamation mark
    RULE_BANNER_TEXT: '#ffffff',
    // BUILD_13 §1: the rule line under the number.
    RESTRICT_RULE_FONT_SCALE: 1.25,   // the line is this much larger than before (17px × 1.25 at 1080p and below)
    RESTRICT_RULE_BASE_PX: 17,        // the old size
    RESTRICT_RULE_BASE_VH: 1.55,      // ...growing with a tall window (the old size or this share of the height, whichever is larger)
    RESTRICT_RULE_GAP_PX: 16,         // clear space above and below the line: this, or RESTRICT_RULE_GAP_VH of the height, whichever is larger
    RESTRICT_RULE_GAP_VH: 3,
    RESTRICT_RULE_MAX_WIDTH_PX: 900,  // a longer line wraps to two centred lines inside this width (it is never shrunk)...
    RESTRICT_RULE_MAX_WIDTH_VH: 83,   // ...or this share of the window height on a tall window (so it still wraps to two lines), whichever is larger...
    RESTRICT_RULE_MAX_WIDTH_VW: 78,   // ...but never wider than this share of the window width
    // FROZEN_STYLE (BUILD_11 §3.3): frozen cards look like ice, not grey. All colours and timings here.
    FROZEN_STYLE: {
      tint: 'rgba(110, 190, 255, 0.38)',   // ice-blue tint over the card
      frost: 'rgba(225, 244, 255, 0.60)',  // the frosted-glass wash and the frosted edges
      frostEdge: 'rgba(240, 250, 255, 0.90)',
      crack: 'rgba(255, 255, 255, 0.85)',  // the thin crack lines
      glint: 'rgba(255, 255, 255, 0.55)',  // the slow shimmer
      shimmerMs: 3200,
    },
  },

  // UI scale (BUILD_09 §2): icons, buttons and numbers, as multiples of the base size.
  ui: {
    UI_SCALE_ICON: 1.25,
    UI_SCALE_BUTTON: 1.25,
    UI_SCALE_NUMBER: 1.25,
    END_TITLE_PAD: 14,         // BUILD_29 B2: on a short screen the Game Over title (and the icons row beside it) has this much clear space under the panel's top border (units, at least 12)
    POPUP_SIDE_MARGIN: 24,     // BUILD_29 A3: a popup widened to fit its longest button label never goes closer than this to the stage's side edges (units)
    RESULT_POPUP_MAX_W: 560,   // BUILD_26 A1: on a big screen the result popup fits its content, up to this (units); phones keep the larger touch-friendly size below
    RESULT_POPUP_MAX_H: 560,
    RESULT_POPUP_MIN_W: 420,   // BUILD_24 B1: the ZERO popup keeps about its old size (it must not shrink now that it has less in it)...
    RESULT_POPUP_MIN_H: 520,   // ...in stage units; the space goes to bigger type, bigger reward icons and more room around the items
    RESULT_MARGIN_PX: 84,      // a tall finish screen (the bonus reward card) shrinks to fit, keeping this much clear above and below
  },

  // Card pick (BUILD_11 §5): the intro animation, then the pick.
  pick: {
    COUNT: 8,                  // BUILD_12 §6: eight different cards...
    COLUMNS: 4,                // ...in two rows of four
    HOVER_LIFT_PX: 8,          // a face-down card only lifts and glows on hover: it never turns or shows its face
    INTRO_MS: 3000,            // PICK_INTRO_MS: face-up, flip, gather into a pile, deal back (clicks off until it ends)
    DIM: 0.7,                  // PICK_DIM: the dark overlay behind the chosen card
    OTHERS_OPACITY: 0.55,      // the five cards you did not pick, shown faded
    FLY_MS: 450,               // the chosen card flipping and moving to the centre
  },
  bonus: {
    // BUILD_14 §4: one random reward, rolled when the room opens and shown before the player chooses. Win = the reward.
    BONUS_REWARD_WEIGHTS: { coins: 30, rare: 30, special: 15, health: 15, slot: 10 }, // a card reward is only ever Rare or Special; no card when the deck is full
    BONUS_COINS_BIG: [40, 60], // the big coins reward (Coin Magnet applies)
    BONUS_HEAL: [25, 40],      // the health reward (capped at max HP)
    BONUS_SLOT: 1,             // the extra-slot reward
    FIGHT_SCALE: 2.0,          // BONUS_FIGHT_SCALE: the bonus number = round(that stage's normal number × this)
    BONUS_MIN_GAP: 10,         // BUILD_18 §6: no second bonus fight within this many stages of the last
    MIN_STAGE: 11,             // BONUS_FIGHT_MIN_STAGE: a question room can't roll a bonus fight before this stage
    REWARD_REVEAL_MS: 600,     // BONUS_REWARD_REVEAL_MS: the reward card flips in on the finish screen
  },

  // Special and rare draws (BUILD_08 §0.9): one shared counter. The group roll is a special or
  // a rare; the split between them is SPLIT_RARE : SPLIT_SPECIAL. Resets each fight.
  srDraw: {
    BASE: 0.10,
    STEP: 0.02,
    CAP: 0.20,
    SPLIT_RARE: 12,
    SPLIT_SPECIAL: 5,
  },

  // Division pity (BUILD_07 §E): the chance that a draw pulls a ÷ card. Resets each fight.
  divDraw: {
    BASE: 0.10,                // base chance per draw, all divisions together
    STEP: 0.02,                // +this for each draw with no division drawn...
    CAP: 0.20,                 // ...up to this
  },

  // Icons from outside the game (BUILD_12 §1): the file, its name, where it came from, and its look.
  icons: {
    fight: {
      name: 'swords',                    // Lucide "swords": two long blades crossing in an X, each with a crossguard, a grip and a pommel
      file: 'icons/swords.svg',          // loaded at start; credited in CREDITS.md (ISC licence)
      source: 'Lucide (ISC)',
      stroke: 2.6,                       // the bold stroke, in the icon's own 24-unit grid (the file ships with 2)
      outline: 4.6,                      // the dark outline behind it, so it matches the other icons
    },
  },

  // Relics (BUILD_15): permanent passive items kept for the run. ONE table: id, name, tier, icon, tooltip, short (the shop tile's
  // line) and the relic's own numbers (named as in the spec). What a relic does is a hook table in game.js (RELIC_BEHAVIOUR),
  // reading these numbers; nothing else in the game checks for a relic by name.
  // BUILD_16: the hooks run in a fixed, documented order (see the header of the relic manager in game.js): owned relics in the order gained, once per hook.
  relics: {
    START_NUMBER_FLOOR: 0.40,         // the start number never goes below this share of its normal value
    // BUILD_16 §1: the relic bar. Icons start at RELIC_BAR_ICON and shrink step by step to RELIC_BAR_ICON_MIN before the bar wraps.
    RELIC_BAR_ICON: 64,               // px (BUILD_18 §1.7; the shop's relics beside the title use the same size)
    RELIC_BAR_ICON_MIN: 48,           // px
    RELIC_BAR_ICON_STEP: 2,           // px per shrink step
    RELIC_BAR_MAX_ROWS: 2,            // BUILD_18 §1.7: the HUD bar wraps to this many lines before the icons shrink
    RELIC_BAR_GAP: 10,                // px between icons, sideways and between lines
    RELIC_BAR_PAD: 8,                 // px of free space above and below the bar
    // BUILD_16 §5: the short pulse when a relic's effect fires (quick brighten and a small scale-up, then back to normal)
    RELIC_PULSE_MS: 500,
    RELIC_PULSE_SCALE: 1.28,
    RELIC_PULSE_BRIGHT: 1.6,
    FIRE_LABEL_COLOR: '#ffe9a8',      // the small floating label beside a pulsing relic (+2, +1 coin, Safety Net!)
    // BUILD_16 §6: a spent one-time relic keeps its icon, desaturated grey
    USED_SATURATE: 0,
    USED_BRIGHTNESS: 0.82,
    USED_OPACITY: 0.9,
    RELIC_SHOP_TEXT_MAX_LINES: 2,     // BUILD_18 §2.2: a relic's sentence on its shop tile takes at most this many lines
    SHOP_RELIC_HOLD_SCALE: 1.14,      // BUILD_17 §2: the relic behind a price change stays lit (this big, this bright) for the whole animation
    SHOP_RELIC_HOLD_BRIGHT: 1.45,
    HEAL_COLOR: '#7ee08f',            // the floating +N when a relic heals you
    BANNER_COLOR: '#7fd6ff',          // the Safety Net! banner
    INK_POPUP_MS: 2000,               // the Fresh Ink pop-up closes by itself after this long (or on a tap)
    TIER_TEXT: { common: 'Common', rare: 'Rare', boss: 'Boss' },
    TIER_FALLBACK: { boss: ['rare', 'common'], rare: ['common', 'boss'], common: ['rare', 'boss'] }, // when a tier has no unowned relic left
    BOSS_ALT_COINS: [60, 90],         // the boss offer's alternative: coins (Coin Magnet applies)...
    BOSS_ALT_HEAL: 40,                // ...or this much HP
    BOSS_OFFER_RELICS: 2,
    RELIC_PRICE_COMMON: [55, 75],     // shop relic prices (jittered within the range, rounded)
    RELIC_PRICE_RARE: [100, 140],
    SHOP_RELIC_TIERS: ['common', 'rare'], // the shop's relic row: one of each, never Boss, never one owned
    CARD_VALUE_LIMITS: { '+': [1, 20], '-': [1, 13], '×': [2, 3] }, // Fresh Ink never pushes a card past what the game allows
    PLAY_VALUE_CAP: 200,              // BUILD_33: no card ever counts more than this in one play (Glass Cannon, Steady Hand, Double and Card limit can stack): the run check accepts a play value up to 200
    HEIRLOOM_L2_RARE_CHANCE: 0.35,
    HEIRLOOM_MIX_RARE_CHANCE: 0.50,   // levels 3 and 4: each free slot is Common or Rare, 50 / 50
    MULLIGAN_REPLACE: 'never-thrown', // replacement draws can't be the cards just thrown back
    RELIC_ICONS: {
      'lucky-coin': 'assets/relics/lucky-coin.svg', hoarder: 'assets/relics/hoarder.svg', 'thick-skin': 'assets/relics/thick-skin.svg',
      'bargain-bin': 'assets/relics/bargain-bin.svg', 'warm-hearth': 'assets/relics/warm-hearth.svg', 'tidy-deck': 'assets/relics/tidy-deck.svg',
      'division-dividend': 'assets/relics/division-dividend.svg',
      'breathing-room': 'assets/relics/breathing-room.svg', 'meal-ticket': 'assets/relics/meal-ticket.svg',
      mulligan: 'assets/relics/mulligan.svg', 'growth-ring': 'assets/relics/growth-ring.svg', 'minus-mender': 'assets/relics/minus-mender.svg',
      'rule-breaker': 'assets/relics/rule-breaker.svg', 'ice-breaker': 'assets/relics/ice-breaker.svg', lantern: 'assets/relics/lantern.svg',
      'fresh-ink': 'assets/relics/fresh-ink.svg', 'safety-net': 'assets/relics/safety-net.svg', 'patch-job': 'assets/relics/patch-job.svg',
      'sharpening-stone': 'assets/relics/sharpening-stone.svg', 'yin-yang': 'assets/relics/yin-yang.svg',
      'negative-space': 'assets/relics/negative-space.svg', 'shard-magnet': 'assets/relics/shard-magnet.svg',
      'rubber-band': 'assets/relics/rubber-band.svg', 'light-hand': 'assets/relics/light-hand.svg',
      'loose-change': 'assets/relics/loose-change.svg', 'calm-mind': 'assets/relics/calm-mind.svg', 'express-ticket': 'assets/relics/express-ticket.svg', // BUILD_33
      'glass-cannon': 'assets/relics/glass-cannon.svg', 'coin-collector': 'assets/relics/coin-collector.svg', 'deep-deck': 'assets/relics/deep-deck.svg', 'steady-hand': 'assets/relics/steady-hand.svg',
    },
    // BUILD_24 E2: every relic in one or two plain sentences, no examples in brackets: when it happens, then what it does. The same text is the HUD
    // tooltip, the shop popup, the reward screens and the relic lists (r = the relic's own numbers).
    RELIC_TEXT_LONG: {
      lucky_coin: () => 'The first reroll in every shop is free. It adds to the free rerolls from your Free Rerolls perk.',
      hoarder: (r) => `After you win a fight, you earn ${r.HOARDER_COIN} extra coin for each card you did not play, up to ${r.HOARDER_CAP} extra coins.`,
      thick_skin: (r) => `Whenever you take damage, you take ${r.THICK_SKIN_REDUCE} less, but never less than ${r.THICK_SKIN_MIN}.`,
      warm_hearth: (r) => `At the start of every fight, you heal ${r.WARM_HEARTH_HEAL} HP.`,
      tidy_deck: (r) => `The first ${r.TIDY_DECK_FREE_REMOVALS} times you remove a card in a shop, it is free.`,
      loose_change: (r) => `After every fight you win, you earn ${r.LOOSE_CHANGE_COINS} more coins.`,
      calm_mind: () => 'On a Stay positive level, you lose half as much HP (rounded up) when the enemy number first goes below 0.',
      division_dividend: (r) => `Whenever you play a divide card, you heal ${r.DIVISION_DIVIDEND_HEAL} HP.`,
      breathing_room: (r) => `After you beat a boss fight, the enemy number in your next fight is ${Math.round(r.BREATHING_ROOM * 100)}% lower.`,
      meal_ticket: (r) => `Whenever you enter a shop, you heal ${r.MEAL_TICKET_HEAL} HP.`,
      rubber_band: (r) => `Once per run, when a card takes the enemy number down to ${fmtSigned(r.RUBBER_BAND_TRIGGER)} or lower, the enemy number jumps back up to ${fmtSigned(r.RUBBER_BAND_RESET)}.`,
      light_hand: (r) => `When you win a fight using ${r.LIGHT_HAND_MAX_CARDS} cards or fewer, you earn double the coins from that fight.`,
      bargain_bin: (r) => `Everything in the shop costs ${Math.round(r.BARGAIN_BIN * 100)}% less.`,
      mulligan: () => 'At the start of every fight, you may swap any cards in your hand for new ones.',
      growth_ring: (r) => `After you beat a boss fight, you gain ${r.GROWTH_RING_HP} max HP and heal ${r.GROWTH_RING_HP} HP.`,
      minus_mender: (r) => `After every fight, you earn ${r.MINUS_MENDER_COIN} extra coin for each minus card you played, up to ${r.MINUS_MENDER_CAP} extra coins.`,
      rule_breaker: (r) => `Whenever a special level's rule hurts you, you take ${r.RULE_BREAKER_REDUCE} less damage, but never less than 1.`,
      ice_breaker: (r) => `On a Frozen cards level, only ${r.ICE_BREAKER_FREEZE} of your cards ${r.ICE_BREAKER_FREEZE === 1 ? 'is' : 'are'} frozen each turn, not ${window.CONFIG.restrict.FREEZE_COUNT}.`,
      lantern: (r) => `At the start of every fight, you draw ${r.LANTERN_EXTRA} extra card${r.LANTERN_EXTRA === 1 ? '' : 's'}.`,
      fresh_ink: (r) => `Each plus, minus or times card you buy has a ${Math.round(r.FRESH_INK_CHANCE * 100)}% chance to arrive with a value 1 higher.`,
      safety_net: () => "The first time you lose a fight in a run, you take no damage. Damage from a special level's rule still hurts.",
      patch_job: (r) => `Once per fight, after you play ${r.PATCH_JOB_COUNT} plus cards, the enemy number drops by ${Math.round(r.PATCH_JOB_PERCENT * 100)}% of its starting value. It never drops below 1.`,
      sharpening_stone: (r) => `When you take it, you pick 1 card in your deck. That card's value grows by ${Math.round((r.SHARPEN_FACTOR - 1) * 100)}% for good.`,
      yin_yang: (r) => `Every fight starts with an enemy number ${Math.round(r.YIN_YANG_DISCOUNT * 100)}% lower, but you take ${Math.round(r.YIN_YANG_DAMAGE * 100)}% more damage.`,
      negative_space: (r) => `Shops and rewards never offer plus cards, and every minus card they offer is ${Math.round(r.NEGATIVE_SPACE_MINUS * 100)}% stronger.`,
      shard_magnet: (r) => `You earn ${r.SHARD_MAGNET_SHARDS === 2 ? 'double' : '×' + r.SHARD_MAGNET_SHARDS} shards, but everything in the shop costs ${Math.round(r.SHARD_MAGNET_PRICE * 100)}% more.`,
      // BUILD_33 B: express_ticket (Rare) and the four new Boss relics
      express_ticket: () => 'Once per run, before you play your first card in a fight, you can skip that fight. You earn no score, coins or shards for it. Boss fights cannot be skipped.',
      glass_cannon: (r) => `Your plus and minus cards hit ${Math.round(r.GLASS_CANNON_HIT * 100)}% harder. Your max HP is ${Math.round(r.GLASS_CANNON_HP * 100)}% lower. Times and divide cards don't change.`,
      coin_collector: (r) => `You earn ${r.COIN_COLLECTOR_BONUS}% more coins from rewards. If you also have Coin Magnet, the bonuses add together. You cannot pay to reroll, but free rerolls still work.`,
      deep_deck: (r) => `You get ${r.DEEP_DECK_SLOTS} more deck slots now, and your maximum deck size is ${r.DEEP_DECK_SLOTS} higher. Your hand holds ${r.DEEP_DECK_HAND} fewer card in every fight, but never fewer than ${r.DEEP_DECK_MIN_HAND}.`,
      steady_hand: () => 'In every fight, the first plus or minus card you play counts double. Times cards, divide cards and special cards don\'t count for this.',
    },
    RELICS: [
      // BUILD_17 §7 / BUILD_18 §2.2: tooltip = the one short sentence everywhere (offers, Heirloom pick, hover). The shop tile shows the same sentence without its trailing bracket example (shopText replaces it where given).
      // Same words for the same things: number, HP, coins, plus card, minus card. An example in brackets when a number is involved.
      // ---- Common (12)
      { id: 'lucky_coin', name: 'Lucky Coin', tier: 'common', icon: 'lucky-coin' },
      { id: 'hoarder', name: 'Hoarder', tier: 'common', icon: 'hoarder', HOARDER_CAP: 5, HOARDER_COIN: 1 },
      { id: 'thick_skin', name: 'Thick Skin', tier: 'common', icon: 'thick-skin', THICK_SKIN_REDUCE: 2, THICK_SKIN_MIN: 1 },
      { id: 'warm_hearth', name: 'Warm Hearth', tier: 'common', icon: 'warm-hearth', WARM_HEARTH_HEAL: 2 },
      { id: 'tidy_deck', name: 'Tidy Deck', tier: 'common', icon: 'tidy-deck', TIDY_DECK_FREE_REMOVALS: 3 },
      // BUILD_33 B2: replaces Question Sense. Paid through relicCoins, so Coin Magnet and Coin Collector apply
      { id: 'loose_change', name: 'Loose Change', tier: 'common', icon: 'loose-change', LOOSE_CHANGE_COINS: 4 },
      // BUILD_33 B2: the Stay positive penalty is multiplied by this (then rounded up); the penalty still comes once per fight
      { id: 'calm_mind', name: 'Calm Mind', tier: 'common', icon: 'calm-mind', CALM_MIND_FACTOR: 0.5 },
      { id: 'division_dividend', name: 'Division Dividend', tier: 'common', icon: 'division-dividend', DIVISION_DIVIDEND_HEAL: 1 },
      { id: 'breathing_room', name: 'Breathing Room', tier: 'common', icon: 'breathing-room', BREATHING_ROOM: 0.20 },
      { id: 'meal_ticket', name: 'Meal Ticket', tier: 'common', icon: 'meal-ticket', MEAL_TICKET_HEAL: 5 },
      // BUILD_16 §8: once per run, not per fight. Watches the number after every change (onNumberChanged).
      { id: 'rubber_band', name: 'Rubber Band', tier: 'common', icon: 'rubber-band', RUBBER_BAND_TRIGGER: -30, RUBBER_BAND_RESET: 20 },
      // BUILD_17 §3: counts the cards PLAYED in the fight; a win with this many or fewer doubles that fight's coin reward (never shards)
      { id: 'light_hand', name: 'Light Hand', tier: 'common', icon: 'light-hand', LIGHT_HAND_MAX_CARDS: 5, LIGHT_HAND_COIN_FACTOR: 2 },
      // ---- Rare (12)
      // BUILD_16 §3: moved from Common to Rare; discounts everything in the shop (cards, relics, rerolls, removal, slots, heal)
      { id: 'bargain_bin', name: 'Bargain Bin', tier: 'rare', icon: 'bargain-bin', BARGAIN_BIN: 0.10 },
      { id: 'mulligan', name: 'Mulligan', tier: 'rare', icon: 'mulligan' },
      { id: 'growth_ring', name: 'Growth Ring', tier: 'rare', icon: 'growth-ring', GROWTH_RING_HP: 7 },
      { id: 'minus_mender', name: 'Minus Mender', tier: 'rare', icon: 'minus-mender', MINUS_MENDER_CAP: 5, MINUS_MENDER_COIN: 1 },
      { id: 'rule_breaker', name: 'Rule Breaker', tier: 'rare', icon: 'rule-breaker', RULE_BREAKER_REDUCE: 1 },
      { id: 'ice_breaker', name: 'Ice Breaker', tier: 'rare', icon: 'ice-breaker', ICE_BREAKER_FREEZE: 1 },
      { id: 'lantern', name: 'Lantern', tier: 'rare', icon: 'lantern', LANTERN_EXTRA: 1 },
      { id: 'fresh_ink', name: 'Fresh Ink', tier: 'rare', icon: 'fresh-ink', FRESH_INK_CHANCE: 0.30 },
      { id: 'safety_net', name: 'Safety Net', tier: 'rare', icon: 'safety-net' },
      { id: 'patch_job', name: 'Patch Job', tier: 'rare', icon: 'patch-job', PATCH_JOB_COUNT: 3, PATCH_JOB_PERCENT: 0.10 },
      { id: 'sharpening_stone', name: 'Sharpening Stone', tier: 'rare', icon: 'sharpening-stone', SHARPEN_FACTOR: 1.5 },
      // BUILD_33 B2: once per run, in a normal fight before the first card; no score, coins or shards; boss fights never
      { id: 'express_ticket', name: 'Express Ticket', tier: 'rare', icon: 'express-ticket' },
      // ---- Boss (7): never for sale
      { id: 'yin_yang', name: 'Yin and Yang', tier: 'boss', icon: 'yin-yang', YIN_YANG_DISCOUNT: 0.25, YIN_YANG_DAMAGE: 0.25 },
      { id: 'negative_space', name: 'Negative Space', tier: 'boss', icon: 'negative-space', NEGATIVE_SPACE_MINUS: 0.20 },
      { id: 'shard_magnet', name: 'Shard Magnet', tier: 'boss', icon: 'shard-magnet', SHARD_MAGNET_SHARDS: 2, SHARD_MAGNET_PRICE: 0.25 },
      // BUILD_33 B1. Glass Cannon: plus and minus cards (not Gold) count this much more, rounded up; max HP is this much lower, rounded down (current HP is capped at the new maximum)
      { id: 'glass_cannon', name: 'Glass Cannon', tier: 'boss', icon: 'glass-cannon', GLASS_CANNON_HIT: 0.20, GLASS_CANNON_HP: 0.25 },
      // Coin Collector: percent, added to the Coin Magnet percent (max +50 and +30 = +80), same exclusions; paid rerolls are off, free ones still work
      { id: 'coin_collector', name: 'Coin Collector', tier: 'boss', icon: 'coin-collector', COIN_COLLECTOR_BONUS: 30 },
      // Deep Deck: the slots now AND the cap (player.maxSlots + this); the hand is smaller by DEEP_DECK_HAND for the WHOLE fight (it refills to that size), never below DEEP_DECK_MIN_HAND (a playable hand)
      { id: 'deep_deck', name: 'Deep Deck', tier: 'boss', icon: 'deep-deck', DEEP_DECK_SLOTS: 2, DEEP_DECK_HAND: 1, DEEP_DECK_MIN_HAND: 3 },
      // Steady Hand: the first plus or minus card of each fight counts this many times its value (stacks with Double and Card limit)
      { id: 'steady_hand', name: 'Steady Hand', tier: 'boss', icon: 'steady-hand', STEADY_HAND_FACTOR: 2 },
    ],
  },

  // High score and the local leaderboard (BUILD_15 Part D). The storage sits behind a provider in game.js so an online one can replace it.
  highscore: {
    LEADERBOARD_SIZE: 10,
    NAME_MIN: 3,
    NAME_MAX: 12,
    TROPHY_ICON: 'assets/icons/trophy.svg',
    CROWN_ICON: 'assets/icons/crown.svg',
    GOLD: '#ffd34d',              // the gold treatment of the run summary card on a record run
    GOLD_GLOW: 'rgba(255, 211, 77, 0.55)',
    BANNER_MS: 900,               // the banner's entrance
  },

  // BUILD_21 §4 / BUILD_22 B2: the text on cards. CARD_LABEL is the short label printed on the card (wraps to at most 2 lines inside the text band).
  // If it still does not fit at the text floor, CARD_LABEL_SHORT is used, then CARD_TEXT_MIN. CARD_TEXT_LONG (one entry per line) shows in the large
  // press-and-hold preview, the shop zoom and the Exchange preview. {v} is the value shown on a ×N card.
  cardText: {
    CARD_LABEL: {             // BUILD_22 B2 / BUILD_33 A3: the short label printed on the face of EVERY card type (plus, minus, ÷ too), under the number. {v} = the value on the card.
      plus: 'Raises the enemy',
      minus: 'Lowers the enemy',
      div: 'Divides the enemy',
      mul: 'Enemy and score ×',
      gold: 'Coins at 0',
      flip: 'Flip a sign',
      double: 'Next card ×2',
      add: 'Add 3 cards',
      recycle: 'Redraw hand',   // Recycle puts the whole hand back into the draw pile, reshuffles it and draws a new hand
    },
    CARD_LABEL_SHORT: {       // used when the label does not fit the strip
      plus: 'Raises it',
      minus: 'Lowers it',
      div: 'Divides it',
      mul: 'Enemy + score ×',
      flip: 'Flip sign',
      gold: 'Coins at 0',
      double: 'Next ×2',
      add: 'Add 3',
      recycle: 'Redraw',
    },
    CARD_TEXT_MIN: {          // last resort: a card only about 50 px wide (a phone with the browser bars showing): one word
      plus: 'Raise',
      minus: 'Lower',
      div: 'Split',
      mul: '×',
      flip: 'Flip',
      gold: 'Gold',
      double: 'Next',
      add: '+3',
      recycle: 'Draw',
    },
    CARD_TEXT_LONG: {         // the one plain sentence on the enlarged view (one entry per line)
      plus: ['Raises the enemy number by {v}.'],
      minus: ['Lowers the enemy number by {v}.'],
      div: ['Divides the enemy number by {v}.', 'It only plays if the result is a whole number.'],
      mul: ['Multiplies the enemy number by {v}, and also', 'multiplies your multiplier by {v} for this fight only.', 'The extra score counts only if you win the fight.'],
      flip: ['Pick a plus or minus card in your hand', 'and flip its sign.'],
      gold: ['A minus card. If it brings the enemy number', 'to exactly 0, you also earn its value in extra coins.'],
      double: ['Your next plus, minus,', 'times or divide card counts double.'],
      add: ['Add 3 random cards to your hand', 'for this fight only.'],
      recycle: ['Put your hand back into the draw pile,', 'shuffle it and draw a new hand.'],
    },
    BAND_PAD: 6,        // units of padding on each side of the text inside the band
    BAND_MAX_FRAC: 0.22, // BUILD_27 A3: the label strip never takes more than this share of the card height (a slim strip at the bottom; two lines at most)
    BAND_BOTTOM_PCT: 4,  // BUILD_27 A3: the strip's distance from the card's bottom edge, % of the card height
    BAND_VPAD: 3,        // BUILD_27 A3: units of padding above and below the strip's text
    BAND_FILL: 'rgba(8, 10, 24, .30)', // BUILD_27 A3: the strip's subtle fill
    LONG_TOP_PCT: 57,    // BUILD_27 A3: on an enlarged card (shop zoom, Exchange preview) the label and the full sentence start here, % of the card height
    LONG_FONT_FRAC: 0.075, // BUILD_27 A3: their font size as a share of the card width (never under the text floor)
    HOVER_BUBBLE_MS: 150, // a mouse resting on a card this long shows its full sentence
    MAX_LINES: 2,
  },

  // BUILD_23 E: save and resume. The run is saved at the start of every stage, on this device only.
  // BUILD_29 B1: the menu buttons (Continue, New run, Perks) are all as wide as the Play button, Play-sized in height. Continue shows "Continue · Stage N" on one line: its text shrinks
  // (never under the text floor, and not under CONTINUE_MIN_FONT_FRAC of the normal size unless the text floor is lower) and, only if that is not enough, the group is a little wider than Play.
  home: { PERKS_BG: '#2F7BE0', PERKS_FG: '#FFFFFF', NEW_RUN_BG: '#1B1E2B', NEW_RUN_FG: '#FFFFFF', NEW_RUN_BORDER: '#E9ECF5', CONTINUE_MIN_FONT_FRAC: 0.7, LABEL_PAD_X: 14, BTN_GAP: 12 },
  save: {
    SAVE_VERSION: 2,           // the save's layout: a save with another layout is ignored and deleted (never a crash). BUILD_28 A3: it also stores the game version (leaderboard.GAME_VERSION): another version's save is ignored and deleted too
    SAVE_KEY: 'numrush_run',
  },

  // BUILD_23 D: first-time hints. A full-screen overlay (dim + blur, one big message, a small icon), once per device, the game on hold behind it.
  hints: {
    HINT_AUTO_MS: 4000,        // a hint fades out by itself after this long (a tap anywhere closes it sooner)
    HINT_FADE_MS: 200,
    HINT_DELAY_MS: 400,        // a hint waits this long after its trigger, so the screen it is about is drawn first
    SEEN_KEY: 'numrush_hints_seen',
    HINT_ICON_PX: 56, HINT_TEXT_PX: 30, HINT_MARGIN_PCT: 10, // the icon, the pixel-font size (it scales with the window height) and the side margin
    // Each text says only what the game really does (checked against the code): icon = a key of the map icons
    HINT_TEXT: {
      shop: { icon: 'shop', text: "Spend coins on cards and relics. Leave when you're done." },
      restrict: { icon: 'restrict', text: 'A special level has its own rule. Read the banner before you play a card.' },
      question: { icon: 'question', text: 'Question rooms hide a surprise: a fight, a reward or an exchange.' },
      treasure: { icon: 'treasure', text: 'Pick one of four rewards.' },
      pick: { icon: 'pick', text: 'Eight cards, face down. Pick one and keep it.' },
      exchange: { icon: 'exchange', text: 'Swap a card from your deck for a random one of the same rarity.' },
      bonus: { icon: 'fight', text: 'A harder fight with a bigger reward.' },
      boss: { icon: 'boss', text: 'A boss fight: the enemy number is much bigger. Beat it to move on.' },
      boss2: { icon: 'boss', text: 'Part 1 of 2. Beat both parts to win this boss fight.' },
      special: { icon: 'slot', text: 'Special cards do more than raise or lower the enemy number. Hold one to read it.' },
      relic: { icon: 'treasure', text: 'Relics are bonuses that last the whole run.' },
      perk: { icon: 'heart', text: 'Perks are upgrades you buy with shards. They start every run.' },
      // BUILD_24 E1: after the first run ends (shards are paid when a run ends; perks are bought on the Perks screen and apply at the start of every run)
      shards: { icon: 'shard', text: 'You earned shards. Spend them on perks to start your next run stronger.' },
      perks: { icon: 'shard', text: 'Tap Buy to upgrade a perk. Perks stay between runs.' },
    },
  },

  // BUILD_23 F: the settings that live on this device (music and sound effects are kept by audio.js)
  settings: {
    KEY: 'numrush_settings',
    DEFAULTS: { vibration: true, hints: true },
  },

  // BUILD_24 C: the zero moment and the near-zero pulse. Subtle, in the game's own colours (yellow, white, soft glow), about half a second, never over the number or the
  // cards. All of it is skipped when the player asks the system for reduced motion.
  zeroFx: {
    ZERO_SHAKE_PX: 5,           // landing exactly on 0: the screen shakes this many units...
    ZERO_SHAKE_MS: 320,         // ...for this long
    FX_ZERO_BURST_MS: 500,      // a short soft burst of light on the number (the sparks and ring were already there)
    FX_ZERO_BURST_GLOW_PX: 22,
    FX_ZERO_BURST_BRIGHT: 1.35,
    NEAR_ZERO_PCT: 0.10,        // the target number pulses gently while it is within this share of the fight's starting number...
    NEAR_ZERO_MIN: 3,           // ...never a window smaller than this...
    NEAR_ZERO_MAX: 50,          // ...nor bigger than this (start 20 -> 3, start 100 -> 10, start 500 and above -> 50)
    FX_NEAR_PULSE_MS: 1500,     // one slow swell
    FX_NEAR_PULSE_BRIGHT: 1.25, // how much brighter the number gets at the top of the swell
  },

  // BUILD_35 A: ONE receipt style for every result popup (win, boss win, loss, Surrender) and the boss part 1 card; the end screen (Game Over) takes its text sizes, spacing and colours from the same tokens.
  // Sizes are stage units (design sizes); the floors are real screen pixels and win over the design size, so nothing is ever smaller than TEXT_PX on any screen.
  receipt: {
    TEXT_PX: 14,               // nothing in these popups and on the end screen is smaller than this many screen px...
    SMALL_PX: 12,              // ...except the small explainer lines (under Multiplier, "includes ...", "Next fight starts at", the rule line), which are never smaller than this
    ROW_FS: 24,                // a row's design font size
    SMALL_FS: 19,              // an explainer line's design font size
    LABEL_FS: 22,              // the label of the big line ("Fight score")
    SCORE_FS: 64,              // the big number (Fight score): the largest line
    SCORE_MIN_K: 1.2,          // the big number shrinks to fit a long score but is never smaller than this many times the row text (so it stays the largest line)
    TITLE_FS: 46,              // ZERO! / OUT OF CARDS / SURRENDERED / Boss part 1 cleared
    ROW_GAP: 6,                // between two rows (units); tightened first when a popup is too tall
    ROW_GAP_STEPS: [1, 0.8, 0.6, 0.45, 0.3], // the factors tried on ROW_GAP and SECTION_GAP, in this order, before a popup gives up on one column
    SECTION_GAP: 12,           // between the title, the rows, the big line and the button
    PAD_Y: 18, PAD_X: 28,      // the box's padding
    W_ONE: 480,                // one column: the box's width
    W_TWO: 1200,               // two columns (short screens): the box's width (wide enough for the Next button's label in the pixel font at 14 px)
    COL_GAP: 30,               // between the two columns
    BTN_FS: 28,                // the Next button's design font size (14 px floor too)
    GOOD: '#6ee07a', BAD: '#ff6b6b', ACCENT: '#ffd34d', MUTED: '#a9abb8', LABEL: '#e4e6f0', // colours: the title (win, loss), the numbers, the small lines, the row labels
    DAMAGE: '#ff6b6b',         // "Damage taken" and its number
  },

  // BUILD_24 E3: the balance check (tests/sim24.mjs) plays this many runs per set-up and only reports
  balance: { SIM_RUNS: 30 },

  // BUILD_25 C: the online leaderboard (Supabase). The public (anon) key may live here; the service key, the database password and every token never do.
  // The same name rules and blocklist are in supabase/functions/submit-score/rules.ts (the server is the judge): keep the two in step.
  leaderboard: {
    SUPABASE_URL: '',
    SUPABASE_ANON_KEY: '',
    FUNCTION: 'submit-score',
    LIVE_HOST: 'num-rush.netlify.app',   // on this host scores go to the "live" board; on any other host (dev preview, localhost) to the "test" board
    PIN_BADGE_GAP: 4,                     // BUILD_30 A1: the pinned row ends this far (units) above the host badge's top edge
    PIN_RING_PX: 3,                       // the cyan ring around a row (it is drawn outside the row's box)
    BOARD_VERSION: 1,                     // bump it to start a fresh board without deleting anything
    GAME_VERSION: '0.28.0',               // stored with every score and with every saved run (a save from another game version is not offered)
    NAME_MIN: 3, NAME_MAX: 12,
    NAME_PATTERN: '^[A-Za-z0-9 _-]+$',    // letters, numbers, space, - and _
    NAME_DEBOUNCE_MS: 450,                // the live "is it free" check waits this long after the last key
    BLOCKLIST: ['fuck', 'shit', 'bitch', 'cunt', 'dick', 'cock', 'pussy', 'asshole', 'bastard', 'slut', 'whore', 'nigg', 'fag', 'retard', 'rape', 'nazi', 'hitler', 'porn', 'penis', 'vagina', 'wank', 'twat', 'jizz', 'boob', 'dildo', 'kkk', 'incest', 'molest'],
    NET_TIMEOUT_MS: 8000,
    RENAME_COOLDOWN_S: 60,                // BUILD_29 B4: the server accepts one name change per player per this many seconds (same number in supabase/functions/submit-score/rules.ts)
    SUBMIT_COOLDOWN_S: 10,                // the server accepts one submit per player per this many seconds; the game waits as long before it retries
    // BUILD_33: a score the server refuses is kept (with the reason) and tried again, never dropped
    REFUSED_KEEP: 3,                      // at most this many refused runs are kept on the device
    REFUSED_MAX_TRIES: 3,                 // each is sent again at most this many times in all...
    REFUSED_RETRY_MS: 6 * 3600 * 1000,    // ...and not more often than this
    BEST_RESEND_MAX: 3,                   // the best run kept on the device is re-sent at most this many times when the board shows a lower score for the player
    USER_KEY: 'numrush_user', QUEUE_KEY: 'numrush_score_queue',
    BEST_RUN_KEY: 'numrush_best_run',     // BUILD_28 A5: the player's best run (score and its run record), kept on this device so it can be sent again if the server has no row for the player
    // BUILD_28 A6: dev tools's "Submit test score" builds a made-up run (every fight a one-card win) with this many stages and this many seconds per stage; test board only
    TEST_SCORE: { STAGES_MIN: 8, STAGES_MAX: 14, START_MIN: 6, START_MAX: 30, LEFTOVER_MAX: 3, SECONDS_PER_STAGE: 20, SHOW_RESULT_MS: 4000 },
    TOP_SHOWN: 10, LEADERBOARD_MAX_ROWS: 200, PAGE_SIZE: 50,
    ROW_H_SCALE: 0.7,                     // the rows are about 30% shorter than the old table's
    // BUILD_26 D2: the top three are banners: a solid fill with a lighter edge (no fade to grey or brown), dark text, a soft watermark in a lighter shade
    // BUILD_27 B4: the banners are metal plates. LIGHT is the top of the plate's gradient, BASE the middle, DARK the bottom and the underside of the rim, EDGE the lit top rim.
    MEDAL: { gold: '#F7B900', silver: '#9FADC2', bronze: '#CD7F32' },
    MEDAL_LIGHT: { gold: '#FFD84A', silver: '#C2CCDB', bronze: '#E3A05A' },
    MEDAL_DARK: { gold: '#D79A00', silver: '#7A89A2', bronze: '#B76F2E' },
    MEDAL_EDGE: { gold: '#FFEE99', silver: '#E6EDF7', bronze: '#F6CB98' },
    RANK_NUM_OVERHANG: 0,                 // BUILD_28 D1: the rank number sits fully INSIDE the banner (BUILD_27 had 0.15: hanging over the left edge)
    RANK_NUM_PAD_X: 18, RANK_NUM_PAD_Y: 12, // BUILD_28 D1: clear space from the banner's left edge and top to the number (units)
    BOARD_HEAD_GAP: 20,                   // BUILD_28 D1: clear space between the banners and the NAME / STAGE / CHAIN / SCORE row (units)
    EMPTY_TEXT_ALPHA: 0.76, EMPTY_TEXT_WEIGHT: 500, // BUILD_28 D1: "No score yet" is softer: lighter weight and a little see-through (contrast stays 3:1 or better on every metal)
    RANK_NUM_SCALE: 1.6,                  // ...its font size is this many times the score's (about as tall as the score)
    BANNER_SCORE_SIZE: { 1: 46, 2: 38, 3: 34 }, BANNER_NAME_SIZE: { 1: 30, 2: 24, 3: 22 }, BANNER_META_SIZE: 18, // font sizes in units (rank 1 is the biggest); name and score shrink to fit, never under the text floor
    PODIUM_COLS: [1.14, 1.3, 1.14],       // BUILD_29 B3: the widths of the silver, gold and bronze banners (shares of the row): silver and bronze fill the room the gaps and wings used to take, gold stays the biggest
    BANNER_GAP: 16,                       // BUILD_29 B3: the small, even gap between the banners (units; was 40)
    BANNER_GAP_OLD: 40,                       // the gap between banners (units): wider than the number's overhang so it never touches the next banner
    STARS: { 1: 3, 2: 2, 3: 1 },          // BUILD_27 B3: the small embossed stars under the number
    SHINE_SWEEP_S: 4,                     // BUILD_27 B4: a soft band of light glides across every banner this often (seconds)...
    SHINE_STAGGER_S: 1.33,                // ...gold first, silver this much later, bronze twice as much later
    SHINE_SWEEP_ALPHA: 0.42, GLOSS_ALPHA: 0.30, // the sweep's and the still gloss's strength (the gloss is the only shine with reduced motion)
    BANNER_TEXT: '#241500',               // the text on every banner (checked for contrast)
    BANNER_PATTERN_ALPHA: 0.22,           // the watermark's strength (start soft)
    BANNER_H: 150,                        // banner height in units (rank 1 is a little taller)
    LIST_ROW_H: 40,                       // one slim bar in the list (units); about 7 to 8 are visible
    SELF_ROW_COLOR: '#8FE3FF',            // your own row: the same cyan family as NEG_NUMBER_COLOR
  },

  // BUILD_26 C: the Collection book. Everything in the game, shown from the start (nothing locked); the data comes from the game's own config (cards, specials, relics, perks).
  collection: {
    TABS: ['common', 'uncommon', 'rare', 'special', 'relics', 'perks'],
    TAB_COLORS: { relics: '#D4A017', perks: '#35B7C6' },   // the card tabs use the rarity colours (rarityColors), so a colour changes in one place
    CARD_W: 84,            // the mini cards in the grid (units)
    POPUP_CARD_W: 150,     // the card in the description popup
    PAPER: '#F3E8CC', PAPER_LINE: '#E2D3AA', WOOD: '#6B4A2B', WOOD_DARK: '#4A3320', INK: '#3A2A18',
  },

  // BUILD_26 B: the main menu's icon buttons
  menu: {
    MENU_TROPHY_SCALE: 1.4,    // the trophy (Leaderboard) is the most visible icon: this much larger than the book and the gear
    ICON_PX: 64,               // the icon buttons' size in units (never smaller than the touch floor on screen)
    LABEL_HOLD_MS: 450,        // press and hold shows the short label on a touch screen...
    LABEL_SHOW_MS: 1600,       // ...for this long
  },

  // BUILD_25 D1: the score ceiling the server enforces (supabase/functions/submit-score/ceiling.ts keeps the same points). Set by hand from the scoring rules because the bot
  // simulation (best 38,202 at stage 30 and 39,052 from stage 50 on) plays far below a strong player; see that file.
  fairPlay: {
    CEILING_POINTS: [[0, 0], [30, 207000], [50, 445000], [70, 763000], [100, 1390000]],
    BOT_BEST: [[30, 38202], [50, 39052], [70, 39052], [100, 39052]],
  },

  // BUILD_24 B2: the run-end screen.
  end: {
    BEST_CARD_RULE: 'the single card play that took the most off the target number (before minus after, only plays that moved it toward zero)',
    NAME_INPUT_MIN_PX: 48,     // the name box is at least this tall (physical px), with big text, a clear label and a big Save button
    BUTTON_MIN_PX: 52,         // Play again and Menu
    ICON_PX: 44,               // the relic and perk icons on the end screen (units)
    OWNED_ICON_K: 2,           // BUILD_34 D: the owned-relic icons on Game Over are this many times ICON_PX...
    OWNED_ICON_MIN_PX: 48,     // ...and never under this many screen px (the largest size that fits is used, down to the floor below)
    OWNED_ICON_FLOOR_PX: 40,   // ...and never under this where space is tight
    OWNED_MAX_ROWS: 2,         // at most this many rows of relics; more than fit: a "+N" chip
  },

  // BUILD_23 G (HAPTICS): vibration patterns in milliseconds, for navigator.vibrate. Easy to tune.
  haptics: {
    HAPTICS: {
      play: 30,                  // BUILD_24 D: playing a card: a short, clear tap (was 10; a little above medium, below high)
      win: [50, 40, 50],         // winning a fight, or landing exactly on 0 (was [30, 40, 30])
      damage: [80, 40, 60],      // taking damage: sharp (was [60, 30, 60])
    },
  },

  // BUILD_22: one flat top bar, the perk and relic stack, the center column and its fixed zones, the moves panel, the host badge corner.
  hud: {
    HUD_TOP_GAP: 14,            // units above and below the bar's items (plus the safe-area inset, which the stage already keeps clear)
    HUD_ROW_H: 40,              // height of the row of items inside the bar (the bar is HUD_TOP_GAP + this + HUD_TOP_GAP tall)
    HUD_EDGE_MARGIN: 16,        // the bar's items keep this far from the left and right edge (plus the safe area)
    HUD_COIN_PAUSE_GAP: 16,     // clear gap between the coin box and the pause button
    HEALTH_BAR_W: 280,          // fixed width of the health bar
    SHOW_STAGE_IN_HUD: false,   // the stage number (and "· BOSS 1") is not in the bar: the map and the level intro show it
    SHOW_SCORE_LABEL: true,     // the tiny "SCORE" label above the score
    SCORE_MAX_W: 300,           // the score line (number, gap, multiplier) is never wider than this: the font shrinks to fit
    SCORE_FONT: 24, SCORE_FONT_MIN: 12,
    SCORE_MULT_GAP: 14,         // clear gap between the score number and the multiplier
    MULT_FONT_SCALE: 0.8,       // the multiplier is a little smaller than the score
    SHOW_TIMER_HUD: false,      // the run timer still runs and pauses, it is just not drawn in the bar
    PERK_ICON: 36, PERK_ICON_MIN: 28, PERK_GAP: 8,
    RELIC_ICON: 64, RELIC_ICON_MIN: 48, RELIC_ICON_STEP: 4, RELIC_GAP: 10,
    STACK_GAP: 8,               // gap between the perk row and the relic row, and between the bar and the stack
    CENTER_COLUMN_MIN_PX: 300,  // on a small screen the center column is never narrower than this many screen pixels (the text floor makes its lines wider)
    CENTER_COLUMN_W: 420,       // the middle of the screen is reserved for the target (wide enough for 4 digits): the stack never enters it
    SHOP_PERK_ROWS: 1,          // the shop's top zone: one perk row...
    HUD_ROWS_GAP: 8,            // BUILD_24 A1: the perk and relic rows sit fully below the bar's bottom edge, this far under it (never straddling the line)
    SHOP_RELIC_ICON: 104,       // BUILD_29 A2: the biggest a relic icon gets in the shop (units); it shrinks with a narrow box (shop.RELIC_ICON_FRAC) and never goes under 56. Was 86 in BUILD_28.
    SHOP_RELIC_ICON_OLD: 60,        // BUILD_24 A4: the icon on a shop relic tile (was about 36); the top-row relics in the shop are PERK_ICON size
    SHOP_PILE_SCALE: 1.25,      // BUILD_24 A2: the shop's deck pile is this much bigger than before
    NEG_NUMBER_COLOR: '#8FE3FF',// BUILD_24 A9: the big target number, only while it is below zero (cool ice blue; white at zero or above)
    REWARD_BOX_H_SCALE: 1.4,    // BUILD_24 A10: the "Choose a reward" boxes are this much taller (same width), as far as the screen allows
    REWARD_ICON_MIN: 64, REWARD_ICON_MAX: 150, // ...the relic icon at the top of a box grows with the spare height, between these (units)
    REWARD_BOX_BASE_H: 300,     // ...measured against this height in units (what the boxes were before)
    MAX_RELIC_ROWS: 3,          // more than this many rows: the last slot becomes a "+N" chip that opens the full list
    OWNED_ICON_K: 2,            // BUILD_34 D: the owned-relic icons in the shop are this many times PERK_ICON...
    OWNED_ICON_MIN_PX: 48,      // ...and never under this many screen px: the largest size that fits the free band above the card row, down to the floor
    OWNED_ICON_FLOOR_PX: 40,    // ...and never under this where the band is tight
    OWNED_ICON_GAP: 8,          // gap between them (units)
    MOVES_MAX_H_FRAC: 0.25,     // the moves panel is never taller than this share of the stage height
    MOVES_VISIBLE_ROWS: 6,      // BUILD_26 A3: the "Your moves" panel is tall enough for this many plays (newest at the bottom, it scrolls, no scrollbar drawn)
    LEAVE_SHOP_BOTTOM_MARGIN: 20, // BUILD_26 A5: Leave shop keeps at least this much clear under it (units)
    MOVES_GAP: 8,               // gap between the bar and the moves panel
    DROP_ZONE_BASE_W: 330,      // BUILD_23 A6: the drop zone around the target was about this wide...
    DROP_ZONE_W_FACTOR: 1.4,    // ...and is now this much wider (sideways only; it never grows toward the hand)
    DROP_GLOW_ALPHA: 0.25,      // while a card hovers over it: a plain solid outline and a faint soft glow, no fill
    DROP_OUTLINE_W: 3,
    FLOAT_LABEL_MARGIN: 8,      // BUILD_34: a floating label (a relic's or a perk's +2, Cheaper!, ×2 (Steady Hand)) never goes closer than this to the stage's side edges (units)
    ZONE_GAP: 12,               // gap between the fight's zones: bar, target, banner, Mulligan, hand
    TARGET_NUM_SCALE: 0.9,      // the target number is this share of its old size...
    TARGET_NUM_SCALE_MIN: 0.8,  // ...shrinking down to this before any zone would overlap another
    MULL_SCALE: 0.67,           // the Mulligan row's text and buttons: about a third smaller
    // Where the host (Netlify's free plan) draws its "Powered by Netlify" badge: bottom-right, 197×64 px measured. While the badge exists no
    // tappable control may sit in this screen-pixel zone. Set both to 0 when the badge is gone.
    BADGE_SAFE_ZONE: { w: 200, h: 66 },
  },

  // BUILD_19: one stage, scaled to fit. Everything is laid out in STAGE_H units; the width follows the screen shape between MIN and MAX.
  display: {
    ROTATE_SHOW_DELAY_MS: 500,  // BUILD_23 C1: the "Rotate your device" screen shows only after portrait has lasted this long (a quick tilt never flashes it)
    ROTATE_FADE_MS: 200,        // ...fades in, and out again when the device turns to landscape, this fast
    ROTATE_ANIM_MS: 3200,       // the phone icon tips from upright to sideways and back, one round in this time
    ROTATE_SIDE_MARGIN_PCT: 8,  // the title keeps at least this much room at each side
    ROTATE_TITLE_PX: 16, ROTATE_SUB_PX: 18, ROTATE_HINT_PX: 14, ROTATE_ICON_PX: 88,
    STAGE_H: 720,                // logical height of the stage, in units
    STAGE_MIN_W: 960,            // 4:3 tablets
    STAGE_MAX_W: 1680,           // 21:9 ultrawide
    MAX_DPR: 2,                  // pixel ratio cap for the canvas and particle layers
    WIDTH_CLASS_NARROW_BELOW: 1100,  // stage width classes: narrow < 1100, normal, wide > 1500 (gaps and margins only, never structure)
    WIDTH_CLASS_WIDE_ABOVE: 1500,
    MIN_TEXT_PX: 11,             // no text renders below this many physical pixels (grown in stage units when the scale is small)
    MIN_TOUCH_PX: 40,            // every tappable control is at least this many physical pixels both ways (invisible hit area)
    COMPACT_BELOW_SCALE: 1,      // below this scale the relic tiles put the buy button beside the name (the text floor makes the sentences taller)
    DESIGN_MIN_TEXT_UNITS: 11,   // text is never designed smaller than this many stage units, so the layout is the same at every scale of 1 or more
    NUM_MAX_WIDTH_SHARE: 0.84,   // the big number may use this share of the stage width...
    NUM_MIN_WIDTH_SHARE: 0.3,    // ...but never less than this share, even beside a wide moves log
    END_REFIT_MS: 400,           // the run-end card is fitted once more this long after it opens (late fonts)
    PANEL_MIN_PAD_PX: 8,         // a shrunk panel's top and bottom padding together never go below this
    PANEL_FIT_SLACK_PX: 2,       // a panel that shrinks to fit keeps this much spare height
    KEYBOARD_REFIT_DELAY_MS: 60, // after an input loses focus, wait this long before the stage is fitted again
    TAP_SELECTOR: 'button, .btn, [role="button"], [role="switch"], .card, .relic-ico, .perk-ico, .perk, .relic-tile, .relic-offer, .svc17, .room-opt, .pick-slot, .xpile, .node, .dv-close, .stone-card, .offer, .deck-pile, .pause-btn, .surrender-btn, #enemy, [data-perk-ico], .toggle, .board-row, .perk-card',
    TAP_EXEMPT_SELECTOR: '.card.mini, .xcard, .dv-grid .card, .stone-grid .card',   // cards inside scroll grids and previews keep their own size
    DRAG_START_PX: 8,            // finger or mouse travel before a press counts as a drag (below it, it is a tap)
    HOLD_MS: 300,                // BUILD_22 B2: a finger resting on a card this long shows its full sentence (a bubble)
    DROP_PAD_PX: 30,             // mouse: how far outside the number a drop still counts
    TOUCH_DROP_PAD_PX: 80,       // touch: the drop target on the number is enlarged
    NUM_LOG_GAP_PX: 20,          // the big number never gets closer than this to the moves log
    LOG_BANNER_GAP_PX: 10,       // the moves log stops this far above the rule banner when they share a column
    RULE_BANNER_MIN_W: 260,      // the rule banner is never narrower than this when it steps aside for the log
    LOG_MIN_H: 110,              // ...but is never shorter than this (it scrolls)
    END_PANEL_MARGIN_PX: 8,      // the run-end card keeps this much clear above and below when it shrinks to fit
    TOUCH_TAP_PAD_PX: 36,        // touch: the number accepts a tap this far outside its box (tap-select, then tap the number)
    TOUCH_DRAG_LIFT_PX: 44,      // touch: the dragged card rides this far above the fingertip
    KEYBOARD_INPUT_TOP: 90,      // name entry with the keyboard open: the input panel sits this far from the top of the stage
    SAFE_AREA_DEBUG: { left: 0, right: 0, top: 0, bottom: 0 },   // CSS pixels; set by the stage-info tool or tests to emulate a notch
    MOBILE_FX: {
      SPARK_SHARE: 0.4,          // touch devices: share of the desktop spark count
      NO_BLUR: true,             // touch devices: no blur or backdrop-filter on animated layers
      NO_HEAVY_SHADOW: true,     // touch devices: large box-shadow layers on animated elements are dropped
    },
    TARGET_PASS_MIN_MS: 120,     // the touch-floor pass runs at most this often
    PERF_IDLE_GAP_MS: 250,       // the frame sampler counts a gap longer than this as the page being idle, not a slow frame
    FRAME_BUDGET_MS: 16.7,       // the performance report counts frames above 2× this as stutter
    LOADING_MIN_MS: 0,           // minimum time the loading state shows (0 = hide as soon as the game is ready)
    GAP_BY_CLASS: {              // gaps and margins per width class (CSS pixels in stage units)
      narrow: { hand: 0.80, pad: 10, gap: 8 },
      normal: { hand: 1.00, pad: 16, gap: 12 },
      wide:   { hand: 1.10, pad: 24, gap: 18 },
    },
  },

  // Testing tools. dev tools is OFF for players (BUILD_20): none of its code or markup is loaded until it is unlocked.
  // Unlock: tap the logo on the main menu GOD_TAPS times within GOD_TAP_WINDOW_MS, then type GOD_PASSCODE.
  // BUILD_36: the passcode is NOT in the repo. scripts/build.mjs writes it here for non-production builds only (from the GOD_PASSCODE environment variable, or a gitignored local file, see README); the production build
  // ships no god.js and an empty passcode. Empty means dev tools is locked: nothing can unlock it, the logo taps do nothing and no panel is ever fetched.
  debug: {
    GOD_PASSCODE: '',
    GOD_TAPS: 5,             // logo taps...
    GOD_TAP_WINDOW_MS: 3000, // ...within this time open the passcode box
    GOD_MAX_TRIES: 3,        // wrong codes before the box locks
    GOD_LOCK_MS: 30000,      // how long it stays locked
    GOD_STORAGE_KEY: 'numrush_god', // remembered on this device (localStorage)
    GOD_SCRIPT: 'god.js',    // the dev tools panel markup; only fetched after an unlock
    GOD_SHARDS: 100,         // BUILD_13 §5: "Add 100 shards"
    GOD_BEST_DEFAULT: 5000,  // BUILD_15 Part E: what the "Set personal best" box starts with
    devMode: false,          // BUILD_16 §7: the per-play number log panel and the number-check warning (always on while dev tools is unlocked)
    PLAY_LOG_LINES: 20,      // lines the debug panel shows (the full log is kept for the run)
    PLAY_LOG_PANEL_ON: false, // the panel starts open
  },

  // Meta progression (BUILD_13): shards are earned every run and spent on perks between runs.
  meta: {
    SAVE_KEY: 'numrush_meta',  // one localStorage key (JSON)
    SAVE_VERSION: 1,
    // Shards (§2)
    PERKS_BADGE_GAP: 8,        // BUILD_31 B1: the Perks grid ends this far (units) above the host badge's top edge
    SHARD_PER_STAGE_WIN: 1,    // a fight that shows WIN on the map (normal, restriction level, bonus)
    SHARD_BOSS_TOTAL: 8,       // a single-part boss pays this when beaten...
    SHARD_BOSS_PARTS: [4, 4],  // ...a two-part boss pays [part 1, part 2] shards, each when its part is beaten (part 1's are paid at once; the total, 8, equals a single-part boss)
    SHARD_ICON: 'assets/perks/shard.svg',
    SHARD_COLOR: '#b48cff',    // BUILD_14 §7.1: purple, a little lighter and pinker than the special-card purple (#7A4CC2); the colour of shard text
    COIN_ICON: 'assets/icons/coin.svg', // BUILD_14 §7.2: the gold dollar coin, used everywhere coins show
    PERKS_GLOW_COLOR: '#b48cff', // BUILD_14 §8.1: the Perks button's glow and dot when an upgrade is affordable
    // BUILD_14 §3: what is saved in the save's "flags": the tutorial and each one-time tip show once, ever.
    FLAGS: { tutorial: 'tutorialSeen', surrenderTip: 'tipSurrender', shopTour: 'tipShop', runEnded: 'firstRunEnded', perksTapped: 'perksTapped' }, // BUILD_24 E1: a first run has ended / the Perks button was tapped
    // The perk icon files (swap these for hand-made art later). Colours are the icon fill; the dark outline is shared.
    PERK_ICONS: {
      toughStart: 'assets/perks/tough-start.svg',
      pocketChange: 'assets/perks/pocket-change.svg',
      extraSlot: 'assets/perks/extra-slot.svg',
      secondWind: 'assets/perks/second-wind.svg',
      freeRerolls: 'assets/perks/free-rerolls.svg',
      coinMagnet: 'assets/perks/coin-magnet.svg',
      haggler: 'assets/perks/haggler.svg',           // BUILD_33 C
      bossBounty: 'assets/perks/boss-bounty.svg',
      pocketCard: 'assets/perks/pocket-card.svg',
      heirloom: 'assets/relics/heirloom-chest.svg',
    },
    PERK_ICON_COLORS: {
      toughStart: '#ff5c5c', pocketChange: '#ffd34d', extraSlot: '#56b4e9', secondWind: '#ff8fb8',
      freeRerolls: '#f3f1e8', coinMagnet: '#ff7a59', pocketCard: '#9670d2', heirloom: '#ffd34d', haggler: '#4fd1c5', bossBounty: '#b8e04a',
    },
    PERK_MAX_LEVEL: 5,
    // The ten perks, in screen order. values[i] is what level i+1 gives; costs[i] is the shards that level costs.
    // Levels replace each other (they do not stack). The Perks screen shows "label current → next": fmt(value) is a
    // level's text, `none` the text with the perk not bought yet, desc a line saying what the perk does.
    PERKS: [
      { id: 'toughStart', name: 'Tough Start', desc: 'More max HP every run.', label: 'Max HP',
        values: [20, 40, 60, 80, 100], costs: [25, 45, 75, 110, 160],
        none: '100', fmt: (v) => String(window.CONFIG.player.maxHealth + v),
        tip: (v) => `You start every run with ${v} more max HP.` },
      { id: 'pocketChange', name: 'Pocket Change', desc: 'Extra coins every run.', label: 'Start coins',
        values: [10, 20, 30, 40, 50], costs: [25, 45, 70, 100, 140],
        none: '0', fmt: (v) => String(window.CONFIG.player.startCoins + v),
        tip: (v) => `You start every run with ${v} extra coins.` },
      { id: 'extraSlot', name: 'Extra Slot', desc: 'More deck slots from the start.', label: 'Deck slots',
        values: [1, 2, 3, 4, 5], costs: [35, 65, 105, 160, 230],
        none: '10', fmt: (v) => String(window.CONFIG.player.startSlots + v),
        tip: (v) => `You start every run with ${v} extra deck slot${v === 1 ? '' : 's'}.` },
      { id: 'secondWind', name: 'Second Wind', desc: 'Revives you once per run.', label: 'Revive',
        values: [20, 40, 60, 80, 100], costs: [40, 80, 130, 200, 300],
        none: 'off', fmt: (v) => v + '% HP',
        tip: (v) => `Once per run, when your HP reaches 0, you come back with ${v}% of your max HP.` },
      { id: 'freeRerolls', name: 'Free Rerolls', desc: 'Free shop rerolls during the run.', label: 'Free rerolls',
        values: [1, 2, 3, 4, 5], costs: [30, 55, 90, 135, 190],
        none: '0', fmt: (v) => String(v),
        tip: (v) => `You get ${v} free shop reroll${v === 1 ? '' : 's'} to use in any shops during the run. They add to Lucky Coin's free reroll.` },
      { id: 'coinMagnet', name: 'Coin Magnet', desc: 'More coins from rewards.', label: 'Coin bonus',
        values: [10, 20, 30, 40, 50], costs: [30, 55, 85, 125, 180],
        none: '+0%', fmt: (v) => '+' + v + '%',
        tip: (v) => `You earn ${v}% more coins from fights and rewards, on top of the normal amount. Shop trades and refunds are not boosted.` },
      // BUILD_33 C: Haggler. Price changes ADD together (Haggler, Bargain Bin, Shard Magnet): the total change is never below shop.PRICE_FLOOR. Priced next to Coin Magnet.
      { id: 'haggler', name: 'Haggler', desc: 'Lower prices in every shop.', label: 'Shop prices',
        values: [5, 10, 15, 20, 25], costs: [30, 55, 85, 125, 180],
        none: '0%', fmt: (v) => '−' + v + '%',
        tip: (v) => `Everything in the shop costs ${v}% less. It adds to Bargain Bin and Shard Magnet, and the total never goes below −${Math.round(-window.CONFIG.shop.PRICE_FLOOR * 100)}%.` },
      // Boss Bounty: the boss offer's coins and HP (the choice instead of a relic) are bigger by this percent, rounded. The relics offered do not change. Priced next to Pocket Change.
      { id: 'bossBounty', name: 'Boss Bounty', desc: 'When you take coins or HP instead of a boss relic, you get more.', label: 'Boss rewards',
        values: [10, 20, 30, 40, 50], costs: [25, 45, 70, 100, 140],
        none: '+0%', fmt: (v) => '+' + v + '%',
        tip: (v) => `When you take coins or HP instead of a boss relic, you get ${v}% more.` },
      // Pocket Card: the rarity ladder. `rarities` are the possible rarities, picked at random with equal chance.
      { id: 'pocketCard', name: 'Pocket Card', desc: 'A bonus card with its own slot.', label: 'Bonus card:',
        costs: [30, 55, 90, 140, 200],
        values: [{ rarities: ['common'], label: 'Common', words: 'Common' }, { rarities: ['uncommon'], label: 'Uncommon', words: 'Uncommon' }, { rarities: ['rare'], label: 'Rare', words: 'Rare' },
                 { rarities: ['rare', 'special'], label: 'Rare/Special', words: 'Rare or Special' }, { rarities: ['special'], label: 'Special', words: 'Special' }],
        none: 'none', fmt: (v) => v.label,
        tip: (v) => `You start every run with 1 bonus card in its own deck slot. Its rarity is ${v.words}.` },
      // Heirloom (BUILD_15 Part C): a starting relic. Each level's three offers: a slot is a tier name ('common', 'rare', 'boss')
      // or { chance: <name of a number in CONFIG.relics> } = Rare with that chance, otherwise Common.
      { id: 'heirloom', name: 'Heirloom', desc: 'Pick 1 of 3 starting relics. Higher levels offer rarer relics.', label: 'Start relic:',
        costs: [40, 80, 140, 220, 330],
        values: [
          { label: '3 Common', text: () => 'Pick 1 of 3 starting relics. All 3 are Common.', slots: ['common', 'common', 'common'] },
          { label: 'Some Rare', text: (R) => `Pick 1 of 3 starting relics. Each one is Rare with a ${Math.round(R.HEIRLOOM_L2_RARE_CHANCE * 100)}% chance, otherwise Common.`, slots: [{ chance: 'HEIRLOOM_L2_RARE_CHANCE' }, { chance: 'HEIRLOOM_L2_RARE_CHANCE' }, { chance: 'HEIRLOOM_L2_RARE_CHANCE' }] },
          { label: '1+ Rare', text: (R) => `Pick 1 of 3 starting relics. One is always Rare. Each of the other 2 is Rare with a ${Math.round(R.HEIRLOOM_MIX_RARE_CHANCE * 100)}% chance, otherwise Common.`, slots: ['rare', { chance: 'HEIRLOOM_MIX_RARE_CHANCE' }, { chance: 'HEIRLOOM_MIX_RARE_CHANCE' }] },
          { label: '1+ Boss', text: (R) => `Pick 1 of 3 starting relics. One is always a Boss relic. Each of the other 2 is Rare with a ${Math.round(R.HEIRLOOM_MIX_RARE_CHANCE * 100)}% chance, otherwise Common.`, slots: ['boss', { chance: 'HEIRLOOM_MIX_RARE_CHANCE' }, { chance: 'HEIRLOOM_MIX_RARE_CHANCE' }] },
          { label: '2 Boss + Rare', text: () => 'Pick 1 of 3 starting relics: 2 Boss relics and 1 Rare relic.', slots: ['boss', 'boss', 'rare'] },
        ],
        none: 'none', fmt: (v) => v.label,
        tip: (v) => v.text(window.CONFIG.relics) },
    ],
    // A coin reward is multiplied by 1 + (the Coin Magnet value / 100), rounded to a whole coin. Shop trades and refunds are not.
    COIN_MAGNET_ON_GOLD: true,     // Gold cards' coins count as a reward too
    POCKET_CARD_SLOT: 1,           // the Pocket Card brings this many deck slots with it (the free slots stay the same)
    // Timings (ms)
    PIP_FILL_MS: 420,              // a bought level's pip fills with this animation
    SECOND_WIND_DELAY_MS: 650,     // the bar shows the killing hit this long before Second Wind brings it back
    SECOND_WIND_BANNER_MS: 2200,   // the "Second Wind!" banner
    POCKET_REVEAL_FLIP_MS: 700,    // the Pocket Card flips in at the start of a run
    RUN_END_SHARD_LINE_MS: 200,    // end screen: the shards block counts up
    // The Perks screen (BUILD_32 A1): one vertical list of wide bars. The list ends above the host badge (PERKS_BADGE_GAP above its top edge, hud.BADGE_SAFE_ZONE).
    PERKS_BARS_SHORT: 3,           // bars shown at a time on a short screen, plus a half-cut one at the bottom edge that says "scroll"
    PERKS_BARS_TALL: 4,            // ...and on a taller one
    PERKS_TALL_MIN_H: 560,         // the list area (units) counts as taller from this height
    PERKS_BAR_GAP: 12,             // between two bars (units)
    PERKS_BAR_MIN_H: 96,           // a bar is never shorter than this (units); the count shown then drops a little
    PERKS_BAR_MAX_H: 150,          // ...nor taller (a big desktop shows more bars instead)
    PERKS_EDGE: 10,                // room around the list inside its scroll area for the bars' shadow (units)
    PERKS_FONT_K: 0.17,            // text size = bar height x this (never under the text floor), up to PERKS_FONT_MAX units
    PERKS_FONT_MAX: 26,
    PERKS_BUY_INSET: 216,          // price and Buy end at least this many screen px from the window's right edge (the badge is 200 px wide, plus a margin)
    PERKS_CUT_MIN: 0.2,            // the bar cut by the bottom edge shows between this share of itself...
    PERKS_CUT_MAX: 0.9,            // ...and this share (otherwise the bar height is nudged)
    PERKS_PAD_Y: 6,                // inside a bar (units)
    PERKS_PAD_X: 14,
    PERKS_COL_GAP: 14,             // between the icon, the text and the price/Buy
    PERKS_ICON_MAX: 140,           // the icon is as tall as the bar allows, up to this
    PERKS_PIP_MIN: 15,             // the level pips: text size x PERKS_PIP_K, never under PERKS_PIP_MIN units
    PERKS_PIP_K: 0.6,
    PERKS_FADE_H: 70,             // the fade at the bottom of the list while more bars remain (units)
    PERKS_SCROLL_W: 14,            // the slim scroll marker beside the list (units)
  },

  player: {
    startHealth: 100,
    maxHealth: 100,
    startSlots: 10,          // cards you can own at the start of a run
    maxSlots: 30,            // slot purchases stop here
    HAND_START: 5,           // BUILD_08 §0.2: a new run starts with 5 cards in hand           // cards in hand at once (refills from the draw pile after each play)
    HAND_FULL_MS: 1400,      // BUILD_08 §0.3: the "Hand full" pill, when a draw is blocked
    HAND_MAX: 10,            // hard cap: a draw past this leaves the card in the deck
    HAND_MAX_SPECIAL_OPEN: 1,  // BUILD_09 §7: the opening hand of a fight has at most this many specials...
    HAND_MAX_DIVISION_OPEN: 1, // ...and at most this many ÷ cards (extras are swapped for plain cards)
    startCoins: 0,
  },

  // Starting deck: a different 8 cards every run, built from these rules.
  // Each rule adds "count" cards with random values from min..max. No ÷: division is shop-only.
  starter: {
    STARTER_RULES: [
      { name: 'Multiply',    op: 'x', min: 2,  max: 2,  count: 1 }, // never more than one ×
      { name: 'Plus',        op: '+', min: 2,  max: 4,  count: 1 }, // common plus
      { name: 'Big plus',    op: '+', min: 6,  max: 8,  count: 1 }, // BUILD_12 §3: and an uncommon plus (9 cards in all)
      { name: 'Big minus',   op: '-', min: 11, max: 13, count: 1 },
      { name: 'Mid minus',   op: '-', min: 6,  max: 9,  count: 2 },
      { name: 'Small minus', op: '-', min: 2,  max: 5,  count: 3 },
    ],
    STARTER_GUARANTEE_PLUS_STAGE1: true, // the stage 1 opening hand always holds both plus cards (the rest is random)
    STARTER_MINUS_TOTAL: [34, 42], // the minus cards must add up to this (inclusive), or the deck is rerolled
    STARTER_MAX_SAME_VALUE: 2,     // no number may appear on more than this many starter cards
    STARTER_AVOID_RECENT: 10,      // a new deck never repeats any of the last this-many runs' decks
  },

  // Target for stage s: round(start + growth*(s-1) + accel*(s-1)^2) + random 0..jitter
  // Defaults give roughly 14-16 at stage 1, ~60 at stage 10, ~150 at stage 20.
  targets: {
    // Opening stages roll a random number from these ranges (inclusive); later stages use the curve below.
    EARLY_NUMBER_RANGES: [
      { from: 1, to: 3, min: 8, max: 15 },
      { from: 4, to: 6, min: 12, max: 24 },
      { from: 7, to: 9, min: 18, max: 35 },
    ],
    FIGHT_MIN_STEP: 1,         // BUILD_12 §2: inside a climb each normal fight or restriction level is at least this much above the last one
    POST_BOSS_DIP: [0.10, 0.15], // BUILD_14 §6: the first normal fight after a boss is this share below the last normal fight before it
    start: 14,
    growth: 3.5,
    accel: 0.2,
    jitter: 2,
  },

  // Fight score = (B + n x c) x M, where M = fight multiplier = chain x every xN played this fight.
  scoring: {
    fightBase: 50,           // B at stage 1
    fightBasePerStage: 10,   // added to B for each stage after the first
    perLeftoverCard: 15,     // c, per card still in hand when the number hits 0
    leftoverCounts: 'hand',  // 'hand' = cards in hand (BUILD_01); 'hand+deck' = every unplayed card
    CHAIN_START: 1.0,        // chain multiplier at the start of a run
    CHAIN_STEP: 0.25,        // clean zero: chain + this for the next fight
    SLIP_FACTOR: 0.5,        // slip: chain x this...
    CHAIN_FLOOR: 1.0,        // ...but never below this
    CHAIN_MAX: 5.0,          // cap on the chain (null for no cap)
  },

  damage: {
    scale: 1,                // damage = |leftover number| * scale
    cap: null,               // max damage from one fight (null = no cap)
  },

  economy: {
    COINS_WIN: 12,           // win a normal fight
    COINS_LOSS: 4,           // lose a fight (slip): keeps the shop in reach after a bad stretch
  },

  // Losing a fight: the leftover counts down to 0 while orbs fly into the health bar.
  damageFx: {
    ORB_TIERS: [             // one orb per "per" points, chosen by |leftover|; the last orb carries any remainder
      { upTo: 10, per: 1 },
      { upTo: 50, per: 5 },
      { upTo: null, per: 10 }, // null = everything above
    ],
    MIN_MS: 800,             // whole sequence length: MIN_MS + |leftover| * PER_POINT_MS, capped at MAX_MS
    MAX_MS: 1500,
    PER_POINT_MS: 5,
    ORB_FLIGHT_MS: 420,      // one orb's flight from the number to the health bar
    SPARKS_PER_POINT: 8,     // spark trail density: total sparks = |leftover| x this...
    SPARKS_MIN: 24,          // ...at least this many...
    SPARKS_MAX: 900,         // ...and at most this many
    SPARKS_LIVE_CAP: 600,    // never more than this many on screen at once
    REDUCED_MS: 600,         // reduced motion: plain count-down and drain
  },

  // Surrender plays the remaining cards as a fast cascade.
  surrender: {
    PLAN_BUDGET: 150000,     // BUILD_33: the most states the surrender planner explores (a hand of 25+ different cards would otherwise crash it); normal hands never get near it
    CASCADE_MS: 1000,        // whole cascade, however many cards
    CASCADE_MIN_STEP_MS: 80, // but never faster than this per card
    CHAIN_BUDGET: 400000,   // winning-chain search: give up after this many steps (shows Surrender)
    CHAIN_TIME_MS: 8,       // ...or after this many milliseconds, whichever comes first (BUILD_10 §5: under 10 ms)
  },

  // Hand layout (Slay the Spire style): more cards = slightly smaller, more overlap, gentle fan.
  handLayout: {
    SHRINK_FROM: 6,          // fewer cards than this sit looser (more gap between them)
    CORNER_SLACK: 3,         // BUILD_23 A2: units kept clear after each card's top-left corner number box
    FAN_DEG_PER_CARD: 4,     // even tilt between neighbouring cards...
    FAN_TOTAL_DEG: 20,       // ...but the whole fan spans at most this (±10° at the ends)
                             // Cards sit evenly along one circular arc that follows the tilt.
    LABEL_VIS_MARGIN: 0.04,  // BUILD_33: a card's label is kept inside the part of the card the next card in the fan does not cover, less this share of the card's width (the fan's tilt moves the edge)
    OVERLAP_START: 0.10,     // 6 cards overlap by this share of a card width...
    OVERLAP_PER_CARD: 0.07,  // ...plus this much more per extra card (more if the screen needs it)
    CARD_HOVER_SCALE: 1.25,   // BUILD_22 B2: a hovered or pressed card lifts and grows this much, on top of its neighbours
    HOVER_LIFT_PX: 24,
    NEIGHBOUR_SHIFT_PX: 36,  // cards next to a hovered card ease aside this far
    RESPACE_MS: 200,         // the fan re-spaces smoothly after a play
    DRAW_FLIP_MS: 250,       // a drawn card flips from back to front as it slides in
    SURRENDER_ZONE_PX: 220,  // wide screens: the fan keeps this much clear on each side (Surrender sits bottom-right)
  },

  // Draw pile: how many card backs to stack for the cards left (from = at least this many).
  deckPile: {
    PILE_SCALE: 0.62,        // BUILD_22: the pile is this share of the card width (was 0.55); the count is a round yellow badge on its corner
    BACKS: [
      { from: 5, backs: 4 },
      { from: 2, backs: 2 },
      { from: 1, backs: 1 },
    ],                       // 0 cards = an empty dashed outline
  },

  // Card size: CARD_W x CARD_H at a 1080px-tall window, scaled with the window.
  cardSize: {
    CARD_SCALE_MIN: 1.0,     // BUILD_23 A2: a big hand shrinks its cards (slowly) down to this scale before any corner number is hidden
    CARD_SCALE: 1.15,        // BUILD_22: cards in the hand are this much bigger than CARD_W at REF_HEIGHT
    CARD_W: 192,
    CARD_H: 268,
    REF_HEIGHT: 1080,
    MIN_W: 84,               // never smaller than this...
    MAX_W: 230,              // ...or bigger than this
    PATTERN_TILE_PX: 24,     // panel pattern tile at the base card size (scales with the card)
    MAX_VW: 0.22,            // and never wider than this share of the window width
  },

  // BUILD_24 A8: the glow around a Rare card is this share of what it was (RARE_GLOW_SCALE) 
  RARE_GLOW_SCALE: 0.33,

  // Rarity colours (BUILD_11 §9): the one place a card's colour is defined. A card's colour is always
  // rarityColor(card.rarity). base = the panel, dark/light = its pattern.
  rarityColors: {
    common:   { base: '#5AAE36', dark: '#4A962B', light: '#7CC25C' },  // BUILD_18 §1.5: common green...
    uncommon: { base: '#1F8FE0', dark: '#1878C2', light: '#4AA6EA' },  // ...uncommon blue...
    rare:     { base: '#F2711C', dark: '#D65F12', light: '#F69250' },  // BUILD_24 A8: the original rare orange (BUILD_03b), the one rare token; the BUILD_22 gold looked yellow. No red rarity colour
    special:  { base: '#7A4CC2', dark: '#663CA8', light: '#9670D2' },
  },

  // Card rarity (the panel colour) by operation and value. Cards not listed are common.
  cards: [
    { name: 'Small minus',  op: '-', values: [1, 2, 3, 4, 5],        rarity: 'common' },
    { name: 'Big minus',    op: '-', values: [6, 7, 8, 9, 10],       rarity: 'uncommon' },
    { name: 'Huge minus',   op: '-', values: [11, 12, 13],           rarity: 'rare' },
    { name: 'Small plus',   op: '+', values: [1, 2, 3, 4],           rarity: 'common' },
    { name: 'Big plus',     op: '+', values: [5, 6, 7, 8],           rarity: 'uncommon' },
    { name: 'Rare plus',    op: '+', values: [10, 12, 15, 18, 20],   rarity: 'rare' },
    { name: 'Times',        op: '×', values: [2],                    rarity: 'uncommon' },
    { name: 'Large times',  op: '×', values: [3],                    rarity: 'rare' },
    { name: 'Divide',       op: '÷', values: [2, 3, 4, 5],           rarity: 'rare' },
  ],                         // Rare = ÷2–÷5 and ×3 only. Special cards are their own rarity (purple).

  // Card prices: by how much work the card does, then ± PRICE_JITTER, rounded.
  prices: {
    MINUS: { base: 4, perValue: 1.5 },   // −v costs 4 + 1.5v  (−2 → 7, −5 → 12, −9 → 18, −12 → 22)
    PLUS:  { base: 3, perValue: 1 },     // +v costs 3 + v     (+2 → 5, +4 → 7, +6 → 9)
    FIXED: { '×2': 22, '×3': 34, '÷2': 38, '÷3': 41, '÷4': 43, '÷5': 45, '-11': 20, '-12': 22, '+10': 25, '+12': 28, '+15': 32, '+18': 36, '+20': 39 },
    PRICE_JITTER: 0.10,
    SALE_DISCOUNT: 0.5,
    SALE_SPECIAL_WEIGHT: 0.10,           // BUILD_08 §0.8: a special is this likely to be the sale card, vs 1.0 for the rest                  // one card per visit; the sale price rounds down
    SALE_RARE_WEIGHT: 0.25,              // BUILD_09 §6: a rare is this likely to be the sale card, vs 1.0 for a normal card
  },

  shop: {
    // Five card slots, each locked to a job (it only ever rolls its own type).
    // A "roll" picks rarity first, then a value from that rarity's list.
    CARD_SLOTS: [
      { name: 'Small minus', type: 'minus' },     // always a common minus
      { name: 'Big minus',   type: 'bigMinus' },   // uncommon, or a rare −11/−12 (pity)
      { name: 'Power',       type: 'power' },      // ×2, or a rare ÷2–÷5 / ×3 (pity)
      { name: 'Plus',        type: 'plus' },       // uncommon +5…+8, or a rare +10…+20 (pity)
      { name: 'Wildcard',    type: 'wild' },       // a special (see specials), else a rare power card
    ],
    TYPES: {
      minus:    { common: ['-2', '-3', '-4', '-5'] },
      bigMinus: { uncommon: ['-6', '-7', '-8', '-9', '-10'], rare: ['-11', '-12'] },
      power:    { uncommon: ['x2'], rare: ['x3', '÷2', '÷3', '÷4', '÷5'] },
      plus:     { uncommon: ['+5', '+6', '+7', '+8'], rare: ['+10', '+12', '+15', '+18', '+20'] },
      wild:     { rare: ['x3', '÷2', '÷3', '÷4', '÷5'] },
    },
    // Rare chances. A slot's chance = base + its pity. A visit that shows no rare adds step
    // (up to cap); a rare resets it. Rerolls never add. Pity counts visits.
    PITY: {
      bigMinus: { base: 0.05, step: 0.06, cap: 0.20 },
      power:    { base: 0.08, step: 0.03, cap: 0.20 },
      plus:     { base: 0.05, step: 0.06, cap: 0.20 },
    },

    // Services. Steps add to the price each time it's used.
    MAX_RARE_MIDDLE: 1,                       // BUILD_12 §4.1: at most this many rares among slots 2, 3 and 4 per visit
    MAX_RARE_OR_SPECIAL: 2,                   // ...and at most this many rare-or-special cards in the visit, slot 5 included
    SLOT_BASE: 10, SLOT_STEP: 3,              // BUILD_08 §0.10: 10, 13, 16, 19… across the run
    REROLL_PRICE: 5, REROLL_PRICE_STEP: 3,    // 5, 8, 11… within a visit; resets each shop
    SHOP_HEAL_ENABLED: false,   // BUILD_21 §7: the Heal tile is off; one switch brings it back (price and amount below stay)
    HEAL_PRICE: 40, HEAL_AMOUNT: 40,
    REMOVE_PRICE: 25, REMOVE_PRICE_STEP: 10,  // 25, 35, 45… across the run
    MIN_DECK_SIZE: 5,                         // can't remove cards below this many

    ZOOM_MIN_H_FRAC: 0.6,    // BUILD_27 A3: the enlarged card is at least this share of the stage height (so its text is readable on a small screen)
    ZOOM_MAX_H_FRAC: 0.68,   // ...and at most this share (the rarity pill and the buy button sit under it)
    ZOOM_GROW_MAX_H_FRAC: 0.8, // BUILD_35: when the sentence still does not fit at the text floor, the enlarged card grows up to this share
    ZOOM_SCALE: 1.8,         // clicking a shop card shows it this big to read

    // BUILD_17 §2: prices wait, then tick smoothly (ease-out) to their new value; the relic behind the change stays lit throughout
    SHOP_PRICE_ANIM_DELAY: 0.4,   // seconds after the shop opens (or the relic is bought)
    SHOP_PRICE_ANIM_TIME: 1.4,    // seconds the numbers take
    // BUILD_17 §6: how many relics the shop sells (2 = one Common + one Rare; 3 adds a random Common or Rare) and how they sit
    SHOP_RELIC_COUNT: 2,
    // BUILD_17 §5: the full-screen shop's sizes (the cards scale with the window; these keep the rows inside it)
    SHOP_CARD_SCALE: 1.17,        // BUILD_26 A5: was 1.3, now 10% smaller (x 0.9) to make room; and BUILD_22 C: the five cards are this much bigger than a normal card, when the space allows...
    SVC_COL_SCALE: 0.67,          // BUILD_26 A5: Buy a slot and Reroll are this share of their old width (the freed room goes to the tall Remove tile)
    PILE_SCALE_26: 0.85,          // BUILD_26 A5: the shop's deck pile is a bit smaller again         // BUILD_22 C: the five cards are this much bigger than a normal card, when the space allows...
    SHOP_CARD_SCALE_MIN: 1.15,    // ...and never smaller than this unless nothing bigger fits (then the biggest that fits is used)
    PRICE_FLOOR: -0.50,           // BUILD_33 C: the changes to every shop price (Haggler, Bargain Bin, Shard Magnet) add up; the total is never lower than this (−50% = at most half off)
    SHOP_PRICE_MULT: 1.1,         // BUILD_24 A11: every shop price (cards, relics, Buy a slot, Reroll, Remove a card) is multiplied by this FIRST, rounded; Sales and Bargain Bin work on top
    RARITY_TAG_SCALE: 0.85,       // BUILD_24 A5: the rarity tag under a shop card, 15% smaller (and less padding)
    PRICE_PILL_SCALE: 0.9,        // BUILD_24 A5: the price pill under a shop card, 10% smaller
    PHONE_ICON_K: 1.18,           // BUILD_30 B2: on phone sizes only (html.compact) the shop relic icon (its cap and its share of the box) is this much bigger; the text stays the same size
    RELIC_ICON_FRAC: 0.3,         // BUILD_29 A2: a relic icon is at most this share of its box's width
    EDGE_MARGIN: 8,               // BUILD_29 A1 audit: the SALE badge (wider than a small card) is kept at least this far (units) inside the stage's side edges
    SHOP_ROW_GAP: 14,             // BUILD_29 A2: the gap (units) between Buy a slot / Reroll, the two relic boxes and Remove a card: small and equal; the relic boxes take the spare width
    ROW_AVOIDS_BADGE: false,      // BUILD_29 A1: the shop's bottom row spans the same edges as the card row. The old behaviour (stop short of the host badge corner, hud.BADGE_SAFE_ZONE) is true here
    PRICE_SHORT_BG: '#2D3040', PRICE_SHORT_FG: '#F2A3A3', // BUILD_28 B3: an unaffordable price: a dim pill, but the text stays readable (contrast 4.5:1 or better)
    SVC_COL_FRAC: 0.22,           // BUILD_28 B3: Buy a slot and Reroll get this share of the row on the left (a little more than 0.20)
    REMOVE_TILE_FRAC: 0.20,       // BUILD_28 B3: the Remove tile is up to this share of the row on the right, but always narrower than tall
    BOTTOM_ROW_H: 190,            // BUILD_28 B3: the shop's bottom row is at least this tall (units, was 160): the Remove tile is as tall as the row and narrower than tall, so a taller row is a wider tile too
    REMOVE_TILE_W_RATIO: 0.95,     // ...its width is this share of the row height
  },

  // Special cards (purple). Shop only, through the wildcard slot. Never in the starter deck.
  specials: {
    SPECIAL_SHOP_BASE: 0.20, // BUILD_18 §1.6: slot 5 first rolls for a special: base chance (was 0.12)...
    CHANCE_STEP: 0.04,       // ...+this per visit that shows no special...
    CHANCE_CAP: 0.30,        // ...up to this in total. Rerolls never add.
    SPECIAL_SHOP_FORCE_AFTER: 3, // after this many shop visits without a special, the next visit's slot 5 is one
    KINDS: ['flip', 'gold', 'double', 'add', 'recycle'],   // BUILD_18 Part 5: five specials, equal chance
    GOLD_VALUES: [8, 15],    // Gold is −8 … −15
    PRICES: { flip: 22, double: 32, add: 28, goldLow: 25, goldHigh: 30, recycle: 30 }, RECYCLE_PRICE_JITTER: 0.10, // Gold: 25 at −8 rising to 30 at −15 (± jitter)
    // Add 3 random cards (this fight only). Each group is equally likely, then a value from it.
    ADD: {
      COUNT: 3,
      POOL: [
        ['-2', '-3', '-4', '-5'],          // common minus
        ['-6', '-7', '-8', '-9', '-10'],   // uncommon minus
        ['-11', '-12'],                    // rare minus
        ['+1', '+2', '+3', '+4'],          // common plus
        ['+5', '+6', '+7', '+8'],          // uncommon plus
        ['x2'],                            // ×2
        ['÷2', '÷3', '÷4', '÷5'],          // ÷
      ],
    },
    FLIP_SPIN_MS: 250,
  },

  // Shared motion timing: one feel across the whole game.
  timing: {
    FAST: 120,
    BASE: 200,
    SLOW: 400,
    EASE_BACK: 'cubic-bezier(.34, 1.56, .64, 1)', // ease-out-back: the "punch"
    EASE_OUT: 'cubic-bezier(.22, .61, .36, 1)',   // plain ease-out: movement
    resultDelayMs: 900,      // pause on the final number before the result panel / damage
    resultLineMs: 120,       // result screen: each line appears this long after the last
    pathMs: 1800,            // how long the stage-path slide shows between stops (tap to skip)
  },

  // BUILD_28 D2: small moments. A chain of CHAIN_FX_MIN or more fights gets a short punchy sound and a subtle pulse on the chain tag (the multiplier badge and the popup's pill);
  // the first time a run's score passes the player's own best, "New best!" bursts near the score, once per run.
  moments: {
    CHAIN_FX_MIN: 5, CHAIN_FX_MS: 700, CHAIN_FX_SCALE: 1.14, CHAIN_FX_GLOW: 'rgba(255, 211, 77, .85)',
    NEW_BEST_MS: 900, NEW_BEST_RISE: 14, NEW_BEST_SCALE: 1.25, NEW_BEST_GAP: 6, // the burst's life, how far it rises, how big it pops, the gap under the score tab (units)
  },

  // BUILD_28 C3: the ZERO popup's main view is lively but done in under a second (TOTAL_MAX_MS is what the check allows). Reduced motion shows the final values at once.
  zeroFx: {
    LINE_STAGGER_MS: 8,     // the lines of the popup come in this far apart (the Next button is there from the start)
    COUNT_MS: 480,           // the fight score counts up from 0 over this long
    POP_DELAY_MS: 160, POP_MS: 260, POP_SCALE: 1.35, // the chain pill pops (a quick scale up and back) this long after the score starts
    FLY_START_MS: 40, FLY_MS: 340, FLY_STAGGER_MS: 28, FLY_ICONS: 5, // coin and shard icons fly to the top bar: start, flight time, gap between icons, how many
    SPARKLE_COUNT: 14, SPARKLE_MS: 600, SPARKLE_DELAY_MAX_MS: 100, // the sparkle burst behind "ZERO!"
    SPARKLE_DIST_MIN: 70, SPARKLE_DIST_MAX: 170, SPARKLE_SIZE_MIN: 16, SPARKLE_SIZE_MAX: 32,
    TOTAL_MAX_MS: 1000,
  },

  // Player-facing wording kept in one place.
  text: {
    notDivisible: 'Not divisible',
    god: {
      tab: 'GOD', title: 'dev tools · TESTING', lock: 'Lock dev tools', codeOk: 'OK',
      stage: 'Stage', playStage: 'Play stage', coins: '+100 coins', heal: 'Full health',
      rows: { hand: 'Hand', rooms: 'Rooms', relics: 'Relics', score: 'Score', shards: 'Shards', debug: 'Debug', rules: 'Rules' },
      hands: [6, 8, 10], handLabel: (n) => n + ' cards',
      rooms: [['treasure', 'Treasure'], ['exchange', 'Exchange'], ['bonus', 'Bonus fight'], ['pick', 'Card pick']],
      rules: [['multiples5', 'Multiples of 5'], ['frozen', 'Frozen cards'], ['stayPositive', 'Stay positive'], ['cardLimit', 'Card limit']],
      meta: ['add', 'max', 'resetPerks', 'reset', 'tutorial'],
      resetLocal: 'Reset local data', resetLocalAsk: { title: 'RESET?', text: 'Clear everything on this device?', cancel: 'Cancel', ok: 'Clear' }, // BUILD_29 C1
      submitTest: 'Submit test score', submitTestOk: (score, rank) => `Sent ${score.toLocaleString()} (rank ${rank})`, submitTestFail: (why) => `Not sent: ${why}`,
    },
    save: {
      continue: (stage) => `Continue · Stage ${stage}`,
      newRun: 'New run',
      askTitle: 'NEW RUN?',
      askText: 'Start a new run? Your saved run will be lost.',
      askKeep: 'Cancel',
      askStart: 'Start new run',
    },
    pause: {
      music: 'Music', sfx: 'Sound effects', vibration: 'Vibration', fullscreen: 'Fullscreen', hints: 'Hints', on: 'ON', off: 'OFF',
      saveExit: 'Save and exit', giveUp: 'Give up',                                             // BUILD_28 A2: Save and exit keeps the run (Continue); Give up ends it
      giveUpTitle: 'GIVE UP?', giveUpText: 'End this run? Your score will be saved.', giveUpKeep: 'Keep playing', giveUpEnd: 'End run',
    },
    hud: { score: 'Score', moreRelics: 'Show all relics', morePerks: 'Show all perks', close: 'Close' },
    display: {
      rotateTitle: 'Rotate your device',
      rotateSub: 'Turn your phone sideways',
      rotateHint: "Turn auto-rotate on if it's off", // BUILD_28 B2: one small, softer line under the sub line
      fullscreen: 'Fullscreen',
      exitFullscreen: 'Exit fullscreen',
      loading: 'Loading…',
      closeLabel: 'Close',
      godStageInfo: 'Show stage info',
      godForceTouch: 'Force touch mode',
      stageInfo: (i) => `viewport ${i.vw}×${i.vh}
stage ${i.sw}×${i.sh}  scale ${i.scale}
safe L${i.l} R${i.r} T${i.t} B${i.b}
pointer ${i.pointer}  class ${i.wc}`,
    },
    outOfCards: 'OUT OF CARDS',
    noMoves: 'NO MOVES LEFT',
    surrendered: 'SURRENDERED',
    chainHalved: 'Multiplier halved',
    boss: {
      part1Note: 'Part 1 scores no points. Win part 2 to score. Your multiplier restarts at ×1.00 in part 2.', // BUILD_34 B3
      // BUILD_34 C: the banner when part 1 is cleared, and the same line on Game Over if part 2 is lost (shards only when shards are being earned)
      part1Cleared: (coins, shards) => `Boss part 1 cleared: +${coins} ${coins === 1 ? 'coin' : 'coins'}${shards ? `, +${shards} ${shards === 1 ? 'shard' : 'shards'}` : ''}`,
    },
    // Surrender: the first-time tip, and the button's hover text (one entry per line).
    surrenderTutorial: [
      "Can't reach 0?",
      'Surrender plays the best combination of your cards.',
      'So you take the least damage possible.',
      'Times cards and special cards are never played.',
    ],
    surrenderHover: ['Play out my cards', 'Take the least damage'],
    // BUILD_33 D: the first tutorial (stage 1). It is forced the first time on a device (no skip, no close, no pause) and can be replayed from Settings, where Skip works. One action per step.
    // Words follow STYLE.md. The guided part walks the player to 0 one card at a time (as many steps as the opening hand needs, usually 2 or 3).
    tutorial: {
      tour: [
        { target: 'enemy', title: 'THE ENEMY NUMBER', text: 'Bring the enemy number down to exactly <b>0</b> to win the fight.' },
        { target: 'hand', title: 'YOUR CARDS', text: 'Each card changes the enemy number. A <b>−5</b> card lowers it by 5. A <b>×2</b> times card multiplies the enemy number by 2, and also multiplies your multiplier by 2 for this fight only. The extra score counts only if you win the fight.' },
        { target: 'deckPile', title: 'CARDS LEFT', text: 'When you play a card, you draw a new one from here. If you run out of cards before 0, you lose HP equal to the enemy number that is left. When you win: <b>Subtotal</b> = the stage points + <b>Cards left</b> × {n}, and your <b>Fight score</b> = Subtotal × <b>Multiplier</b>.', btn: 'Let’s play' },
      ],
      next: 'Next', skipTutorial: 'Skip tutorial',
      stepTitle: (i, n) => `STEP ${i} OF ${n}`,
      drag: (label) => `Drag <b>${label}</b> onto the enemy number:`,
      alt: 'Or tap the card, then tap the enemy number.',
      movesNote: 'Your moves so far are listed under YOUR MOVES.',
      winNote: ' That brings the enemy number to 0 and wins the fight!',
      stuckTitle: 'KEEP GOING', stuckText: 'These cards can’t reach 0 from here. Play one to draw a new card.',
      STEP_LOCK_MS: 600,   // forced tutorial: a step's Next button works only this long after the step appears, so quick double taps cannot rush through
    },
    flipPrompt: 'Pick a card in your hand to flip',
    noFlipTarget: 'No + or − card to flip',
    doubleWaiting: 'Play a plus, minus, times or divide card first',
    handFull: 'Your hand is full',
    doubleTag: 'Next card ×2',
    // × cards: the text band (one entry per line; {v} is the value shown, doubled while Double waits).
    doubledNote: '×2 doubled',  // moves log: 5 ×4 (×2 doubled) = 20
    // Map title words (BUILD_09: one list, so restriction levels have their own).
    pickTitle: 'Pick a card. You keep it.',
    continue: 'Continue',
    treasureTitle: 'Pick one',
    // The bonus reward block on the finish screen (BUILD_12 §5.3).
    // BUILD_14 §4: the reward tile (in the bonus room and on the finish screen)
    bonusReward: { won: 'Bonus fight won', room: 'Reward', coins: (n) => `+${n}`, coinsWon: (n) => `+${n} coins`, health: (n) => `+${n} HP`, slot: '+1 slot' },
    cardNames: { flip: 'Flip', double: 'Double', add: 'Add 3', recycle: 'Recycle' },
    rarityNames: { common: 'Common', uncommon: 'Uncommon', rare: 'Rare', special: 'Special' },
    treasure: { card: 'CARD', coins: 'COINS', health: 'HEALTH', slot: '+1 CARD SLOT', full: 'Slots full', max: 'Max' },
    bonus: {
      label: 'TARGET', fight: 'Fight for bonus reward', skip: 'Skip',
      won: (coins, card) => `Bonus fight won  +${coins} coins  ${card ? '+1 card' : 'card skipped (deck full)'}`,
      lost: 'Bonus fight lost  No reward',
    },
    win: 'WIN', loss: 'LOSS',
    // The small type tag beside "Stage N" on the map (BUILD_11 §2.4). Normal fights have none.
    mapTag: { fight: '', boss: 'Boss', shop: 'Shop', question: 'Room', restrict: 'Special level', bonus: 'Bonus', treasure: 'Treasure', exchange: 'Exchange', pick: 'Card pick' },
    mapStage: 'Stage',
    // Exchange room text (BUILD_11 §4).
    exchange: {
      heading: 'Pick a card from your deck to swap it for a random card.',
      skip: 'Skip',
      choose: 'Choose',
      next: 'Continue',
      close: 'Close',
      popupTitle: 'Your deck',
      became: (a, b) => `${a} became ${b}`,
    },
    deckFull: ['Your deck is full.', 'Buy a +1 card slot to add more cards.'],
    // BUILD_17 §5: the full-screen shop
    shopUI: {
      title: 'Shop',
      relicsTitle: 'Relics for sale',
      slot: { name: 'Buy a slot', max: 'Max' },
      reroll: { name: 'Reroll', desc: 'New cards', blocked: 'Free only' },   // blocked: Coin Collector (paid rerolls are off)
      heal: { name: (n) => `Heal +${n} HP`, full: 'Full' },
      remove: { name: 'Remove a card', nameShort: 'Remove', desc: (n) => `${n} cards`, tooFew: 'Too few' },   // (the short name is used only when "Remove a card" does not fit on one line)
      deckFull: 'Deck full: buy a slot',
      deckFullNote: 'Deck full',            // BUILD_24 A3: a small note under a card (the price pill stays normal)
      pileTip: (n, slots) => `${n} of ${slots} cards`,   // BUILD_24 A2: the tooltip when the pile is tapped
      pileFull: 'Full',
      leave: 'Leave shop →',
      notEnough: 'Not enough coins',
    },
    // BUILD_15: relics, offers, the Mulligan screen, high score and the leaderboard
    relic: {
      barLabel: 'Relics',
      used: 'Used',
      usedSuffix: ' Used.', // BUILD_17 §7: a spent one-time relic adds this to its text
      owned: 'Owned',
      buy: 'Buy',
      shopRow: 'Relics',
      offerTitle: 'Choose a reward',
      heirloomTitle: 'Choose your starting relic',
      altCoins: (n) => `+${n} coins`,
      altHeal: (n) => `Heal ${n} HP`,
      altLabel: 'Or take',
      safetyBanner: 'Safety Net!',
      // BUILD_33 B2: Express Ticket: the Skip button and its one confirm
      skip: { button: 'Skip', title: 'SKIP?', text: 'Skip this fight? You get no rewards for it.', cancel: 'Cancel', ok: 'Skip' },
      mulligan: { hint: 'Mulligan: pick cards to swap', throwBack: (n) => `Swap ${n}`, keep: 'Keep', none: 'Keep all' },
      stone: { title: 'Sharpening Stone', sub: 'Choose one card. Its value grows for good.', choose: 'Choose', pick: 'Pick a card', noTarget: 'No card can be sharpened', close: 'Close' },
      freshInk: (a, b) => `Fresh Ink: ${a} became ${b}`,
      relicCoinLine: (name) => name,
      // BUILD_16 §7: a relic's own change to the number is its own line in the moves log, after the card's line
      adjustLog: {
        patch_job: (from, to) => `−${from - to}`,
        rubber_band: (from, to) => `${fmtSigned(from)} → ${fmtSigned(to)}`,
      },
      // BUILD_16 §5: the small floating labels when a relic fires
      fire: {
        free: 'Free!',
        doubleCoins: '×2 coins',
        hp: (n) => `+${n} HP`,
        coins: (n) => `+${n} coin${n === 1 ? '' : 's'}`,
        less: (n) => `−${n}`,
        counter: (n, cap) => `${n}/${cap}`,
        more: (pct) => `+${pct}%`,
        number: (pct) => `−${pct}%`,
        cards: (n) => `+${n} card${n === 1 ? '' : 's'}`,
        shards: (n) => `+${n} shard${n === 1 ? '' : 's'}`,
        safety: 'Safety Net!',
        ink: 'Stronger!',
        stone: 'Sharpened!',
        thrown: (n) => `Swapped ${n}`,
        maxHp: (n) => `+${n} max HP`,
        thaw: 'Fewer frozen',
        cheaper: 'Cheaper!',
        pricier: 'Prices up',
        fewer: (n) => `−${n} card${n === 1 ? '' : 's'}`,
        steady: '×2 (Steady Hand)',
        skipped: 'Fight skipped',
        used: 'Used',
      },
      // BUILD_16 §7: the dev-mode number check
      check: { failed: 'Number check failed', title: 'PLAY LOG', empty: 'No plays yet', toggle: 'Play log' },
      godTitle: 'Add a relic',
      godClose: 'Close',
      godAdd: 'Add relic',
      godBoss: 'Offer boss relics',
      godHeirloom: 'Open Heirloom pick',
      godSetBest: 'Set personal best',
      godResetBoard: 'Reset leaderboard',
      godResetUser: 'Reset username',
    },
    // BUILD_24 B1: the ZERO popup, short by default; the full maths sits behind Details
    resultUI: {
      zero: 'ZERO!',
      ruleCost: (n) => `The special level's rule cost ${n} HP`, // BUILD_31 A2: one small line under the rewards when a rule hit cost health in a fight that was still won
      goldCard: 'Gold card',
      // BUILD_35 A: ONE receipt for every result popup. A win: Stage N / Boss stage, Cards left, Subtotal, Multiplier (with one small line only when a times card was played), Fight score, Coins, Shards, "Next fight starts at".
      stageRow: (stage) => `Stage ${stage}`, bossRow: 'Boss stage',
      cardsLeft: 'Cards left', cardsLeftValue: (n, c) => `${n} × ${c} = ${n * c}`,
      subtotal: 'Subtotal', multLabel: 'Multiplier',
      streakPart: 'win streak', timesOne: 'times card', timesMany: 'times cards', // under Multiplier, only when a times card was played: "win streak ×1.00 · times card ×2" (several: "times cards ×2 ×2")
      scoreLabel: 'Fight score',
      coinsLabel: 'Coins', shardsLabel: 'Shards',
      includes: (n, name) => `includes +${n} from ${name}`, // one small line per source, only when it applies
      goldSrc: 'Gold card', bossPart1Src: 'boss part 1',
      nextStarts: (m, max) => `Next fight starts at ${m}${max ? ' (max)' : ''}`,
      // a loss, Surrender or a lost boss part 2 (the title is the reason): Enemy number (the real signed number), Damage taken (no minus), HP left, Multiplier halved (only when it changes), Coins, Shards, one rule line
      enemyNumber: 'Enemy number', damageTaken: 'Damage taken', hpValue: (n) => `${n} HP`, hpLeft: 'HP left', hpLeftValue: (h, max) => `${h} / ${max}`,
      multHalved: 'Multiplier halved', multHalvedValue: (a, b) => `${a} → ${b}`,
      noShards: 'None',
      belowInc: (n) => `includes ${n} HP because the enemy number went below 0`, // the Stay positive penalty, folded into Damage taken
      ruleLine: 'You take damage equal to how far the enemy number is from 0.',
      nextFight: 'Next fight', // the map button after a fight
      // the boss part 1 card (part 1 scores nothing)
      part1Title: 'Boss part 1 cleared', part1Line: 'Part 1 scores no points. Win part 2 to score.',
      // BUILD_33: the loss row and the map button, in the one vocabulary
    },
    // BUILD_24 B2: the run-end screen. "Best card" is the single card play that took the most off the target number (documented in config.end.BEST_CARD_RULE).
    end: {
      gameOver: 'GAME OVER', runEnded: 'RUN ENDED',
      finalScore: 'Final score',
      // BUILD_28 C1: the recap is Stage reached, Highest chain, Cards played (no best card, no run time on screen: the run time is still stored with the score)
      newBest: 'New best!', // BUILD_28 D2: the mid-run burst
      stageReached: 'Stage reached', cardsPlayed: 'Cards played',
      highestChain: 'Highest win streak', shardsEarned: 'Shards earned',
      playAgain: 'Play again', menu: 'Menu',
    },
    // BUILD_25 C: the username step, the upload note and the leaderboard screen
    collection: {
      title: 'Collection', close: 'Close',
      tabs: { common: 'Common', uncommon: 'Uncommon', rare: 'Rare', special: 'Special', relics: 'Relics', perks: 'Perks' },
      relicTiers: { common: 'Common', rare: 'Rare', boss: 'Boss' },
      // plain sentences for the description popup (the specials use the same words as the card text; relics and perks use their own text)
      plus: (v) => `Raises the enemy number by ${v}.`, minus: (v) => `Lowers the enemy number by ${v}.`,
      div: (v) => `Divides the enemy number by ${v}. It only plays if the result is a whole number.`,
      mul: (v) => `Multiplies the enemy number by ${v}, and also multiplies your multiplier by ${v} for this fight only. The extra score counts only if you win the fight.`,
      shortPlus: () => 'Raises the enemy', shortMinus: () => 'Lowers the enemy', shortDiv: () => 'Divides the enemy', shortMul: 'Enemy and score ×',
      special: {
        flip: 'Pick a plus or minus card in your hand and flip its sign: a plus card becomes a minus card, and a minus card becomes a plus card.',
        gold: 'A minus card from −8 to −15. If it brings the enemy number to exactly 0, you also earn its value in extra coins.',
        double: 'Your next plus, minus, times or divide card counts double.',
        add: 'Add 3 random cards to your hand for this fight only. They are not added to your deck.',
        recycle: 'Put your hand back into the draw pile, shuffle it and draw a new hand. The enemy number does not change.',
      },
      goldRange: (a, b) => `−${a} to −${b}`,
      perkLevels: (label, list) => `${label}: ${list}`,
      perkMax: 'Five levels, bought with shards on the Perks screen. They apply at the start of every run.',
      count: (n) => `(${n})`,
    },
    menuUI: {
      leaderboard: 'Leaderboard', collection: 'Collection', settings: 'Settings',
      rankBadge: (n) => `#${n}`,
    },
    settingsUI: { title: 'Settings', back: 'Back', changeName: 'Change name' }, // BUILD_29 B4
    lb: {
      // BUILD_29 B4: Change name (Settings): the same input as the username step
      renameTitle: 'Change your name', renameOffline: "Couldn't reach the server. Try again later.", renameRate: 'You can change your name once a minute. Try again soon.', renameAuth: "Your login is not valid any more. Choose a name when you next play.", cancel: 'Cancel',
      nameTitle: 'Choose your name', confirm: 'Confirm', nameHint: "3 to 12 characters. You can't change it later.", placeholder: 'Your name',
      checking: 'Checking...', lenProblem: '3 to 12 characters', free: 'Name is free', taken: 'Name taken', bad: 'Choose another name', offline: "Couldn't reach the server. You can play now and pick a name next time.", playNow: 'Play now', saving: 'Saving...',
      rank: (n) => `Rank #${n}`, noReach: "Couldn't reach the leaderboard", queued: "Couldn't reach the leaderboard. Score saved, will retry.",
      // BUILD_28 A5: the one small line under the score on the Game Over screen, only when something needs attention
      note: { setup: "Score saved. It will upload once you're set up.", net: "Couldn't reach the leaderboard. Score saved, will retry.", rejected: "This score couldn't be verified. It's saved and will be tried again." }, noteReason: (code) => `(${({ chain_mismatch: 'win streak', chain_break: 'card order' })[code] || code})`, chooseName: 'Choose name',
      loading: 'Loading...', empty: 'No scores yet', noScoreYet: 'No score yet', beFirst: 'Be the first on the board', retry: 'Try again', you: 'You',
      colRank: '#', colName: 'Name', colStage: 'Stage', colChain: 'Streak', colScore: 'Score', stage: (n) => `Stage ${n}`, chain: (n) => `Streak ${n}`,
      noChain: '-',
    },
    score: {
      best: 'Best',
      leaderboard: 'Leaderboard',
      boardTitle: 'Leaderboard',
      newHigh: 'New High Score!',
      oldBest: (n) => `Old best ${n.toLocaleString()}`,
      colRank: '#', colName: 'Name', colScore: 'Score', colStage: 'Stage', colDate: 'Date',
      empty: 'No scores yet. Play a run!',
      namePrompt: 'Top 10!',
      nameLabel: 'Your name',   // BUILD_24 B2: the clear label over the big name box
      save: 'Save', skip: 'Skip',
      saved: (name, rank) => `Saved: ${name}, rank ${rank}`,
      updated: (name, rank) => `New record! ${name} moves to rank ${rank}`, // BUILD_16 §10: a player already on the board is updated in place
      nameHint: (a, b) => `${a} to ${b} characters`,
      nameTaken: 'That name is taken, try another', // BUILD_16 §10
      viewBoard: 'Leaderboard',
    },
    // BUILD_13: shards, perks and their screens.
    meta: {
      perksButton: 'Perks',
      perksTitle: 'Perks',
      back: 'Back',
      buy: 'Buy',
      max: 'MAX',
      level: (n, max) => `Level ${n} / ${max}`,
      next: 'Next',
      shardsEarned: 'Shards earned',
      stagesWon: 'Fights won',
      bosses: 'Bosses',
      shardBalance: 'Shard balance',
      secondWindBanner: 'Second Wind!',
      secondWindRevive: (hp) => `Revived with ${hp} HP`,
      secondWindReady: 'Second Wind: ready',
      secondWindUsed: 'Second Wind: used',
      freeReroll: (n) => `Free ×${n}`,
      pocketReveal: 'Bonus card from Pocket Card',
      pocketContinue: 'Continue',
      godAddShards: 'Add 100 shards',
      godMaxPerks: 'Max all perks',
      godResetTutorial: 'Reset tutorial',
      replayTutorial: 'Replay tutorial',
      // BUILD_14 §1.2: the shard line on the finish screens
      shardLine: (n) => `+${n} shard${n === 1 ? '' : 's'}`,
      shardsRow: 'Shards',
      bossBeaten: (k) => `Boss ${k} beaten`,
      runTotal: 'Run total',
      // BUILD_14 §8.2: the run summary card
      summaryTitle: 'Run summary',
      stageReached: 'Stage reached',
      stagesWonRow: 'Fights won',
      bossesBeaten: 'Bosses beaten',
      finalScore: 'Final score',
      godResetMeta: 'Reset perks and shards',
      godResetPerks: 'Reset all perks',
      // BUILD_17 §4: the perk tooltip (name, level, what it does at that level) and the HUD perk icons
      perkLevelLine: (n, max) => `Level ${n} of ${max}`,
      perkUsed: ' Used.',
      perkFire: { secondWind: 'Revived!', freeRerolls: 'Free!', coinMagnet: '+coins', haggler: 'Cheaper!', bossBounty: 'Bigger!' },
      lightHandCoins: 'Coins ×2 (Light Hand)', // the finish screen's coin line when Light Hand doubled it // BUILD_16 §11: every perk back to level 0, no refund
    },
  },
};

// BUILD_22: a relic's tooltip IS its long text (one wording in the HUD tooltip, the shop popup and the reward screens).
window.CONFIG.relics.RELICS.forEach((r) => { r.tooltip = window.CONFIG.relics.RELIC_TEXT_LONG[r.id]; });

