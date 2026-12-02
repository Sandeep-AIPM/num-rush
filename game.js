(() => {
  'use strict';

  const C = window.CONFIG;
  const $ = (id) => document.getElementById(id);

  // ---------- Cards ----------
  const OP_ALIASES = { x: '×', X: '×', '*': '×', '/': '÷', '−': '-' };
  const OP_CLASS = { '+': 'op-add', '-': 'op-sub', '×': 'op-mul', '÷': 'op-div', flip: 'op-special', double: 'op-special', add: 'op-special', recycle: 'op-special' };
  const OP_FN = {
    '+': (a, b) => a + b,
    '-': (a, b) => a - b,
    '×': (a, b) => a * b,
    '÷': (a, b) => a / b,
  };

  let nextId = 0;
  // Special cards carry `special`: 'flip', 'double' or 'gold' (Gold is a minus card).
  // Rarity is decided here, once, from the config table (BUILD_11 §9). Every card in the game is made by
  // this function (starter deck, shop, rewards, Card pick, Exchange, Add, dev tools), so none can differ.
  // A value in the table has its rarity. A value past the top of a range (Fresh Ink, Sharpening Stone, Negative Space) has
  // the rarity of the nearest value below it, so above the top of the rare range it stays Rare (BUILD_15 §3.2).
  function rarityFromTable(op, v, special) {
    if (special) return 'special';
    const rows = C.cards.filter((t) => t.op === op);
    const hit = rows.find((t) => t.values.includes(v));
    if (hit) return hit.rarity;
    let best = null;
    for (const t of rows) for (const x of t.values) if (x <= v && (!best || x > best.x)) best = { x, r: t.rarity };
    return best ? best.r : 'common';
  }
  function makeCard(op, v, special) {
    const c = { id: ++nextId, op, v, rarity: rarityFromTable(op, v, special) };
    if (special) c.special = special;
    return c;
  }
  // A card's colour is always derived from its rarity field.
  const rarityColor = (rarity) => C.rarityColors[rarity].base;
  function parseCard(str) {
    const s = String(str).trim();
    if (/^flip$/i.test(s)) return makeCard('flip', 0, 'flip');
    if (/^double$/i.test(s)) return makeCard('double', 2, 'double');
    if (/^recycle$/i.test(s)) return makeCard('recycle', 0, 'recycle');
    if (/^add$/i.test(s)) return makeCard('add', 3, 'add');
    const g = s.match(/^gold\s*[-−]?\s*(\d+)$/i);
    if (g) return makeCard('-', Number(g[1]), 'gold');
    const m = s.match(/^([+\-−xX×*÷/])\s*(\d+)$/);
    if (!m) throw new Error(`Bad card in CONFIG: "${str}"`);
    return makeCard(OP_ALIASES[m[1]] || m[1], Number(m[2]));
  }
  const opGlyph = (op) => (op === '-' ? '−' : op);
  const cardLabel = (c) => (c.special === 'flip' ? '±' : c.special === 'double' ? '2×' : c.special === 'add' ? 'Add 3' : c.special === 'recycle' ? '⟲' : opGlyph(c.op) + c.v);
  // Number cards change the number (Gold included); Flip and Double act on other cards.
  const isNumberCard = (c) => !c.special || c.special === 'gold'; // Flip, Double and Add aren't numbers
  const fmt = (n) => (n < 0 ? '−' + Math.abs(n) : String(n));

  // Returns { ok, value } or { ok: false, reason }.
  function tryApply(n, card) {
    if (card.op === '÷' && n % card.v !== 0) return { ok: false, reason: C.text.notDivisible };
    return { ok: true, value: OP_FN[card.op](n, card.v) };
  }

  // The rarity stored on the card when it was made. (A flipped card keeps it: same value, same colour.)
  const rarityOf = (card) => card.rarity;
  const fmtMult = (m) => '×' + m.toFixed(2);
  const fmtBoost = (b) => (Number.isInteger(b) ? String(b) : b.toFixed(2));

  // Shared motion timing from config, also exposed to CSS as --fast / --base / --slow.
  const T = C.timing;
  {
    const root = document.documentElement.style;
    root.setProperty('--fast', T.FAST + 'ms');
    root.setProperty('--base', T.BASE + 'ms');
    root.setProperty('--slow', T.SLOW + 'ms');
    root.setProperty('--ease-back', T.EASE_BACK);
    root.setProperty('--ease-out', T.EASE_OUT);
    const L = C.handLayout;
    root.setProperty('--hover-scale', L.CARD_HOVER_SCALE);
    root.setProperty('--hover-lift', L.HOVER_LIFT_PX + 'px');
    root.setProperty('--shift', L.NEIGHBOUR_SHIFT_PX + 'px');
    root.setProperty('--respace', L.RESPACE_MS + 'ms');
    // Rarity colours from config (BUILD_11 §9).
    for (const [r, col] of Object.entries(C.rarityColors)) {
      root.setProperty('--rar-' + r, col.base);
      root.setProperty('--rar-' + r + '-dark', col.dark);
      root.setProperty('--rar-' + r + '-light', col.light);
    }
    root.setProperty('--rare-glow-a', (60 * C.RARE_GLOW_SCALE).toFixed(1) + '%'); // BUILD_24 A8: the quieter rare glow (was 60% / 70%)
    root.setProperty('--rare-glow-b', (70 * C.RARE_GLOW_SCALE).toFixed(1) + '%');
    root.setProperty('--neg-color', C.hud.NEG_NUMBER_COLOR); // BUILD_24 A9
    // UI scale (BUILD_09 §2): read by style.css as a multiplier on icons, buttons and numbers.
    root.setProperty('--ui-icon', C.ui.UI_SCALE_ICON);
    root.setProperty('--ui-button', C.ui.UI_SCALE_BUTTON);
    root.setProperty('--ui-number', C.ui.UI_SCALE_NUMBER);
    // BUILD_11: ice look, boss preview, bonus line, pick dim, treasure glow: all from config.
    const FS = C.restrict.FROZEN_STYLE;
    root.setProperty('--ice-tint', FS.tint);
    root.setProperty('--ice-frost', FS.frost);
    root.setProperty('--ice-edge', FS.frostEdge);
    root.setProperty('--ice-crack', FS.crack);
    root.setProperty('--ice-glint', FS.glint);
    root.setProperty('--ice-shimmer', FS.shimmerMs + 'ms');
    root.setProperty('--boss-preview-color', C.boss.PREVIEW_COLOR);
    root.setProperty('--boss-preview-opacity', C.boss.PREVIEW_OPACITY);
    root.setProperty('--pick-dim', C.pick.DIM);
    root.setProperty('--pick-lift', C.pick.HOVER_LIFT_PX + 'px');
    root.setProperty('--pick-others', C.pick.OTHERS_OPACITY);
    root.setProperty('--tile-glow', C.treasure.TILE_GLOW);
    // BUILD_13: the restriction rule line (size, breathing space, wrap width) and the shard colour.
    const RR = C.restrict;
    const vhU = Stage.H / 100; // one percent of the stage height, in units (BUILD_19: no viewport units)
    root.setProperty('--rule-size', `calc(max(${RR.RESTRICT_RULE_BASE_PX}px, ${RR.RESTRICT_RULE_BASE_VH * vhU}px) * ${RR.RESTRICT_RULE_FONT_SCALE})`);
    root.setProperty('--rule-gap', `max(${RR.RESTRICT_RULE_GAP_PX}px, ${RR.RESTRICT_RULE_GAP_VH * vhU}px)`);
    root.setProperty('--rule-max', `min(max(${RR.RESTRICT_RULE_MAX_WIDTH_PX}px, ${RR.RESTRICT_RULE_MAX_WIDTH_VH * vhU}px), calc(${RR.RESTRICT_RULE_MAX_WIDTH_VW} * var(--sw)))`);
    root.setProperty('--shard', C.meta.SHARD_COLOR);
    root.setProperty('--perks-glow', C.meta.PERKS_GLOW_COLOR);
    root.setProperty('--pip-ms', C.meta.PIP_FILL_MS + 'ms');
    root.setProperty('--wind-ms', C.meta.SECOND_WIND_BANNER_MS + 'ms');
    root.setProperty('--win-color', C.map.MAP_WIN_COLOR);
    root.setProperty('--loss-color', C.map.MAP_LOSS_COLOR);
    root.setProperty('--map-font', C.map.MAP_FONT);
    root.setProperty('--map-font-weight', C.map.MAP_FONT_WEIGHT);
    // Map (BUILD_10 §2): node sizes, number size, the type colours and the current-stage ring, all from config.
    const MP = C.map;
    for (const [k, v] of Object.entries(MP.MAP_TYPE_COLORS)) root.setProperty('--tc-' + k, v);
    // BUILD_16: the relic bar's icon size, gap and padding, the fired pulse, and the grey of a used relic
    const RB = C.relics;
    root.setProperty('--relic-size', RB.RELIC_BAR_ICON + 'px');
    root.setProperty('--relic-gap', RB.RELIC_BAR_GAP + 'px');
    root.setProperty('--relic-pad', RB.RELIC_BAR_PAD + 'px');
    root.setProperty('--relic-pulse-ms', RB.RELIC_PULSE_MS + 'ms');
    root.setProperty('--relic-pulse-scale', RB.RELIC_PULSE_SCALE);
    root.setProperty('--relic-pulse-bright', RB.RELIC_PULSE_BRIGHT);
    root.setProperty('--relic-used-sat', RB.USED_SATURATE);
    root.setProperty('--relic-used-bright', RB.USED_BRIGHTNESS);
    root.setProperty('--relic-used-opacity', RB.USED_OPACITY);
    root.setProperty('--rb-color', C.restrict.RULE_BANNER_COLOR);
    root.setProperty('--rb-key', C.restrict.RULE_BANNER_KEY_COLOR);
    root.setProperty('--rb-bg', C.restrict.RULE_BANNER_BG);
    root.setProperty('--rb-tri', C.restrict.RULE_BANNER_TRIANGLE);
    root.setProperty('--rb-excl', C.restrict.RULE_BANNER_EXCL);
    root.setProperty('--rb-text', C.restrict.RULE_BANNER_TEXT);
    root.setProperty('--relic-hold-scale', RB.SHOP_RELIC_HOLD_SCALE);
    root.setProperty('--relic-hold-bright', RB.SHOP_RELIC_HOLD_BRIGHT);
  }
  // Card size from config.cardSize: CARD_W × CARD_H at a REF_HEIGHT-tall window, scaled with
  // the window (and capped by its width). Exposed to CSS as --cw / --ch.
  function sizeCards() {
    const z = C.cardSize;
    document.documentElement.style.setProperty('--ch-ratio', z.CARD_H / z.CARD_W);
    const w = Math.round(Math.max(z.MIN_W, Math.min(z.MAX_W, (z.CARD_W * Stage.H) / z.REF_HEIGHT, Stage.W * z.MAX_VW)));
    const wh = Math.round(w * z.CARD_SCALE); // BUILD_22: the hand's cards are CARD_SCALE bigger
    document.documentElement.style.setProperty('--cw-hand', wh + 'px');
    document.documentElement.style.setProperty('--ch-hand', Math.round((wh * z.CARD_H) / z.CARD_W) + 'px');
    const root = document.documentElement.style;
    root.setProperty('--cw', w + 'px');
    root.setProperty('--ch', Math.round((w * z.CARD_H) / z.CARD_W) + 'px');
  }
  sizeCards();

  // ---------- BUILD_22: the flat top bar ----------
  // The config numbers go to CSS vars. The perk and relic rows hang under the bar, left of the reserved center column, and wrap downward.
  const centerW = () => Math.max(C.hud.CENTER_COLUMN_W, C.hud.CENTER_COLUMN_MIN_PX / (Stage.scale || 1));
  const hudLeftW = () => Math.max(120, Stage.W / 2 - centerW() / 2 - C.hud.HUD_EDGE_MARGIN - 8);
  function layoutHud() {
    const H = C.hud;
    const r = document.documentElement.style;
    r.setProperty('--hud-row-h', H.HUD_ROW_H + 'px');
    r.setProperty('--perks-bg', C.home.PERKS_BG); r.setProperty('--perks-fg', C.home.PERKS_FG); r.setProperty('--price-short-bg', C.shop.PRICE_SHORT_BG); r.setProperty('--price-short-fg', C.shop.PRICE_SHORT_FG); // BUILD_28 B1, B3
    r.setProperty('--shop-row-gap', C.shop.SHOP_ROW_GAP + 'px'); // BUILD_29 A2
    r.setProperty('--end-title-pad', C.ui.END_TITLE_PAD + 'px'); // BUILD_29 B2
    r.setProperty('--nr-bg', C.home.NEW_RUN_BG); r.setProperty('--nr-fg', C.home.NEW_RUN_FG); r.setProperty('--nr-border', C.home.NEW_RUN_BORDER); r.setProperty('--menu-gap', C.home.BTN_GAP + 'px'); // BUILD_29 B1
    r.setProperty('--hud-top-gap', H.HUD_TOP_GAP + 'px');
    r.setProperty('--hud-edge', H.HUD_EDGE_MARGIN + 'px');
    r.setProperty('--hud-coin-gap', H.HUD_COIN_PAUSE_GAP + 'px');
    r.setProperty('--hud-health-w', H.HEALTH_BAR_W + 'px');
    r.setProperty('--perk-gap', H.PERK_GAP + 'px');
    r.setProperty('--relic-gap-px', H.RELIC_GAP + 'px');
    r.setProperty('--stack-gap', H.STACK_GAP + 'px');
    r.setProperty('--perk-size', H.PERK_ICON + 'px');
    r.setProperty('--hud-left-w', hudLeftW() + 'px');
    r.setProperty('--score-max-w', H.SCORE_MAX_W + 'px');
    r.setProperty('--score-mult-gap', H.SCORE_MULT_GAP + 'px');
    r.setProperty('--mult-scale', H.MULT_FONT_SCALE);
    r.setProperty('--center-col-w', centerW().toFixed(1) + 'px');
    r.setProperty('--zone-gap', H.ZONE_GAP + 'px');
    r.setProperty('--mull-scale', H.MULL_SCALE);
    r.setProperty('--pile-scale', C.deckPile.PILE_SCALE);
    r.setProperty('--medal-gold', C.leaderboard.MEDAL.gold); r.setProperty('--medal-silver', C.leaderboard.MEDAL.silver); r.setProperty('--medal-bronze', C.leaderboard.MEDAL.bronze); // BUILD_25 C3
    ['gold', 'silver', 'bronze'].forEach((k, i) => { const L = C.leaderboard; r.setProperty('--medal-' + k + '-light', L.MEDAL_LIGHT[k]); r.setProperty('--medal-' + k + '-dark', L.MEDAL_DARK[k]); r.setProperty('--sh-delay-' + (i + 1), (i * L.SHINE_STAGGER_S).toFixed(2) + 's'); }); // BUILD_27 B4
    const LB27 = C.leaderboard;
    r.setProperty('--bn-ov', LB27.RANK_NUM_OVERHANG); r.setProperty('--bn-num-k', LB27.RANK_NUM_SCALE); r.setProperty('--bn-gap', LB27.BANNER_GAP + 'px');
    r.setProperty('--bn-cols', LB27.PODIUM_COLS.map((x) => x + 'fr').join(' ')); // BUILD_29 B3: silver, gold, bronze
    r.setProperty('--bn-padx', LB27.RANK_NUM_PAD_X + 'px'); r.setProperty('--bn-pady', LB27.RANK_NUM_PAD_Y + 'px'); r.setProperty('--bn-head-gap', LB27.BOARD_HEAD_GAP + 'px'); r.setProperty('--empty-a', LB27.EMPTY_TEXT_ALPHA); r.setProperty('--empty-w', LB27.EMPTY_TEXT_WEIGHT); // BUILD_28 D1
    r.setProperty('--sh-cycle', LB27.SHINE_SWEEP_S + 's'); r.setProperty('--sh-a', LB27.SHINE_SWEEP_ALPHA); r.setProperty('--gloss-a', LB27.GLOSS_ALPHA); r.setProperty('--bn-meta-size', LB27.BANNER_META_SIZE + 'px'); // (BUILD_28 left these commented out by mistake)
    [1, 2, 3].forEach((k) => { r.setProperty('--bn-score-' + k, LB27.BANNER_SCORE_SIZE[k] + 'px'); r.setProperty('--bn-name-' + k, LB27.BANNER_NAME_SIZE[k] + 'px'); });
    r.setProperty('--medal-gold-edge', C.leaderboard.MEDAL_EDGE.gold); r.setProperty('--medal-silver-edge', C.leaderboard.MEDAL_EDGE.silver); r.setProperty('--medal-bronze-edge', C.leaderboard.MEDAL_EDGE.bronze);
    r.setProperty('--bn-ink', C.leaderboard.BANNER_TEXT); r.setProperty('--bn-alpha', C.leaderboard.BANNER_PATTERN_ALPHA); r.setProperty('--bn-h', C.leaderboard.BANNER_H + 'px'); r.setProperty('--list-row-h', C.leaderboard.LIST_ROW_H + 'px');
    r.setProperty('--self-row', C.leaderboard.SELF_ROW_COLOR); r.setProperty('--bd-row-k', C.leaderboard.ROW_H_SCALE);
    r.setProperty('--menu-trophy', C.menu.MENU_TROPHY_SCALE); r.setProperty('--menu-ico', C.menu.ICON_PX + 'px'); // BUILD_26 B1
    r.setProperty('--result-max-w', C.ui.RESULT_POPUP_MAX_W + 'px'); r.setProperty('--result-max-h', C.ui.RESULT_POPUP_MAX_H + 'px'); // BUILD_26 A1
    r.setProperty('--leave-bottom', H.LEAVE_SHOP_BOTTOM_MARGIN + 'px'); // A5
    r.setProperty('--svc-scale', C.shop.SVC_COL_SCALE); r.setProperty('--shop-pile-scale', H.SHOP_PILE_SCALE * C.shop.PILE_SCALE_26);
    r.setProperty('--result-min-w', C.ui.RESULT_POPUP_MIN_W + 'px');   // BUILD_24 B1
    { const RC = C.receipt; // BUILD_35 A: the receipt's tokens (result popups, boss part 1 card, end screen): design sizes in stage units, colours, widths
      [['text-px', RC.TEXT_PX + 'px'], ['row-fs', RC.ROW_FS + 'px'], ['small-fs', RC.SMALL_FS + 'px'], ['label-fs', RC.LABEL_FS + 'px'], ['score-fs', RC.SCORE_FS + 'px'], ['title-fs', RC.TITLE_FS + 'px'], ['btn-fs', RC.BTN_FS + 'px'], ['row-gap', RC.ROW_GAP + 'px'], ['sec-gap', RC.SECTION_GAP + 'px'], ['pad-y', RC.PAD_Y + 'px'], ['pad-x', RC.PAD_X + 'px'],
        ['w-one', RC.W_ONE + 'px'], ['w-two', RC.W_TWO + 'px'], ['col-gap', RC.COL_GAP + 'px'], ['good', RC.GOOD], ['bad', RC.BAD], ['accent', RC.ACCENT], ['muted', RC.MUTED], ['label', RC.LABEL], ['damage', RC.DAMAGE]].forEach(([k, v]) => r.setProperty('--rc-' + k, v)); }
    r.setProperty('--result-min-h', C.ui.RESULT_POPUP_MIN_H + 'px');
    r.setProperty('--name-k', C.end.NAME_INPUT_MIN_PX / C.display.MIN_TOUCH_PX);   // BUILD_24 B2
    r.setProperty('--end-btn-k', C.end.BUTTON_MIN_PX / C.display.MIN_TOUCH_PX);
    r.setProperty('--end-icon-base', C.end.ICON_PX + 'px');
    r.setProperty('--shop-relic-icon', H.SHOP_RELIC_ICON + 'px');    // BUILD_24 A4
    r.setProperty('--rt-scale', C.shop.RARITY_TAG_SCALE);            // BUILD_24 A5
    r.setProperty('--pp-scale', C.shop.PRICE_PILL_SCALE);
    r.setProperty('--bottom-h', C.shop.BOTTOM_ROW_H + 'px');         // BUILD_24 A6
    r.setProperty('--rm-w', Math.round(C.shop.BOTTOM_ROW_H * C.shop.REMOVE_TILE_W_RATIO) + 'px');
    r.setProperty('--drop-min-w', Math.round(H.DROP_ZONE_BASE_W * H.DROP_ZONE_W_FACTOR) + 'px');
    r.setProperty('--drop-glow-alpha', H.DROP_GLOW_ALPHA);
    r.setProperty('--drop-outline-w', H.DROP_OUTLINE_W + 'px');
    r.setProperty('--moves-max-h', Math.round(Stage.H * H.MOVES_MAX_H_FRAC) + 'px');
    r.setProperty('--moves-gap', H.MOVES_GAP + 'px');
    // the host's badge corner, in stage units (0 when the zone is switched off)
    const Z = H.BADGE_SAFE_ZONE;
    const sc = Stage.scale || 1;
    const zx = Z.w ? Math.max(0, Stage.W - (Stage.vw - Z.w - Stage.ox) / sc) : 0;
    const zy = Z.h ? Math.max(0, Stage.H - (Stage.vh - Z.h - Stage.oy) / sc) : 0;
    r.setProperty('--bz-w', zx.toFixed(1) + 'px');
    r.setProperty('--bz-h', zy.toFixed(1) + 'px');
    r.setProperty('--band-top', ((1 - 0.065 - C.cardText.BAND_MAX_FRAC) * 100).toFixed(1) + '%');
    r.setProperty('--band-pad', C.cardText.BAND_PAD + 'px');
    r.setProperty('--band-bottom', C.cardText.BAND_BOTTOM_PCT + '%');
    r.setProperty('--band-vpad', C.cardText.BAND_VPAD + 'px');
    r.setProperty('--band-fill', C.cardText.BAND_FILL);
    r.setProperty('--long-top', C.cardText.LONG_TOP_PCT + '%');
    r.setProperty('--long-font', C.cardText.LONG_FONT_FRAC);
    const bar = document.querySelector('.topbar');
    bar.classList.toggle('show-timer', !!H.SHOW_TIMER_HUD);
    $('stage').classList.toggle('off', !H.SHOW_STAGE_IN_HUD);
    $('scoreLabel').classList.toggle('off', !H.SHOW_SCORE_LABEL);
    $('scoreLabel').textContent = C.text.hud.score;
    $('shopWord').textContent = C.text.shopUI.title;
    syncHudH();
  }
  // The real height of the bar (it grows when the text floor makes its items taller), for the moves panel and the zones.
  function syncHudH() {
    const tb = document.querySelector('.topbar');
    document.documentElement.style.setProperty('--hud-bar-h', tb.offsetHeight + 'px');
    // BUILD_24 A1: the perk and relic rows sit fully below the bar's bottom edge, HUD_ROWS_GAP under it (never on the line)
    const tr = tb.stageRect();
    if (tr.height) document.documentElement.style.setProperty('--stack-top', (tr.height + C.hud.HUD_ROWS_GAP).toFixed(1) + 'px');
  }
  // The score line never wraps and is never wider than SCORE_MAX_W: its font shrinks (never under the text floor).
  function fitScore() {
    const H = C.hud;
    const el = $('score');
    const line = el.parentElement;
    const floor = Stage.tf;
    let fs = Math.max(H.SCORE_FONT, floor);
    const set = (v) => { el.style.setProperty('--score-fs', v + 'px'); };
    set(fs);
    while (fs > Math.max(H.SCORE_FONT_MIN, floor) && line.scrollWidth > H.SCORE_MAX_W) { fs -= 1; set(fs); }
    syncHudH();
  }
  layoutHud();
  window.addEventListener('nr:fit', () => { layoutHud(); fitScore(); });

  // BUILD_19: a tall panel shrinks to fit the stage. The text floor is raised by the same factor, so nothing drops below MIN_TEXT_PX on screen.
  // BUILD_29 A3: every button label in a popup sits on ONE line. The whole popup is widened (within the safe side margin) until the longest label fits; only if the screen
  // is not wide enough does the label's text shrink, and never under the text floor. `reset` clears an earlier widening (new content).
  function oneLineButtons(panel, reset = false, floor = Stage.tf) { // BUILD_35 A: the popups on the 14 px text floor pass it, so a button label never shrinks below it
    if (!panel) return;
    if (reset) { panel.style.minWidth = ''; panel.querySelectorAll('.btn').forEach((b) => { b.style.fontSize = ''; }); }
    const z = parseFloat(panel.style.zoom) || 1;
    const limit = (Stage.W - 2 * C.ui.POPUP_SIDE_MARGIN) / z;
    const btns = () => [...panel.querySelectorAll('.btn')].filter((b) => b.getClientRects().length);
    // how much wider the label's own text is than the button's inner width (the invisible .hit touch area is not part of the label)
    const over = (b) => {
      const cs = getComputedStyle(b), br = b.getBoundingClientRect();
      const s = b.clientWidth ? br.width / b.clientWidth : 1;
      let tw = 0;
      b.childNodes.forEach((n) => {
        if (n.nodeType === 3 && n.nodeValue.trim()) { const r = document.createRange(); r.selectNodeContents(n); tw += r.getBoundingClientRect().width; }
        else if (n.nodeType === 1 && !n.classList.contains('hit') && n.getClientRects().length) tw += n.getBoundingClientRect().width;
      });
      return tw / s - (b.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0));
    };
    // how far a button runs past the popup's inner right edge (a row of buttons that is wider than the popup)
    const past = (b) => {
      const cs = getComputedStyle(panel), pr = panel.getBoundingClientRect(), br = b.getBoundingClientRect();
      const s = panel.clientWidth ? pr.width / panel.offsetWidth : 1;
      const inner = pr.right - ((parseFloat(cs.borderRightWidth) || 0) + (parseFloat(cs.paddingRight) || 0)) * s;
      return (br.right - inner) / s;
    };
    const need = (b) => {
      const top = b.getBoundingClientRect().top;
      const sharing = btns().filter((x) => Math.abs(x.getBoundingClientRect().top - top) < 4).length;
      return Math.max(over(b) * sharing, past(b));
    };
    const worst = () => btns().reduce((m, b) => (!m || need(b) > need(m) ? b : m), null);
    for (let i = 0; i < 10; i++) {
      const w = worst();
      if (!w || need(w) <= 1) return;
      const cur = panel.offsetWidth;
      if (cur >= limit - 1) break;
      panel.style.minWidth = Math.min(limit, cur + need(w) + 2) + 'px';
    }
    for (const b of btns()) {
      let fs = parseFloat(getComputedStyle(b).fontSize);
      for (let i = 0; i < 60 && over(b) > 1 && fs > floor; i++) { fs = Math.max(floor, fs - 0.5); b.style.fontSize = fs + 'px'; }
    }
  }
  function fitPanel(p, margin) {
    const room = Stage.H - 2 * margin;
    p.style.zoom = '';
    p.style.width = '';
    p.style.maxWidth = '';
    p.style.paddingTop = '';
    p.style.paddingBottom = '';
    p.style.maxHeight = '';
    p.style.overflowY = '';
    p.style.removeProperty('--tf'); p.style.removeProperty('--tfr'); p.style.removeProperty('--tfs');
    p.style.removeProperty('--tt');
    const raise = (z) => { p.style.setProperty('--tf', (Stage.tf / z) * 1.04 + 'px'); p.style.setProperty('--tfr', (Stage.tfr / z) * 1.04 + 'px'); p.style.setProperty('--tfs', (Stage.tfs / z) * 1.04 + 'px'); }; // BUILD_35: the 14 px and 12 px floors rise with the zoom too
    const tt0 = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--tt')) || 0;
    const w0 = p.offsetWidth;
    let z = 1;
    for (let i = 0; i < 6; i++) {
      const nz = Math.min(1, (room - C.display.PANEL_FIT_SLACK_PX) / Math.max(1, p.scrollHeight));
      if (i > 0 && Math.abs(nz - z) < 0.004) { z = nz; break; }
      z = nz;
      if (z >= 1) break;
      // everything is zoomed by z, so the panel is made wider by 1/z (its on-screen width stays), and the text floor is raised by 1/z
      p.style.maxWidth = 'none';
      p.style.width = Math.min(w0 / z, (Stage.W - 2 * margin) / z) + 'px';
      raise(z);
      if (tt0) p.style.setProperty('--tt', tt0 / z + 'px'); // the touch floor is raised with the zoom too, so buttons stay as big as they should be on screen
    }
    if (z < 1) p.style.zoom = z.toFixed(3);
    // a last check on the real, zoomed panel: if it still scrolls, shrink a little more
    for (let i = 0; i < 6 && z < 1 && p.scrollHeight > p.clientHeight + 1; i++) {
      z *= Math.max(0.85, (p.clientHeight / p.scrollHeight) * 0.98);
      p.style.width = Math.min(w0 / z, (Stage.W - 2 * margin) / z) + 'px';
      raise(z);
      if (tt0) p.style.setProperty('--tt', tt0 / z + 'px');
      p.style.zoom = z.toFixed(3);
    }
    // Text can't shrink below the floor, so what is left over comes out of the panel's own padding (gaps give way first).
    const ov = p.scrollHeight - p.clientHeight;
    if (z < 1 && ov > 1) {
      const cs = getComputedStyle(p);
      const pt = parseFloat(cs.paddingTop) || 0;
      const pb = parseFloat(cs.paddingBottom) || 0;
      const cut = Math.min(ov + 1, Math.max(0, pt + pb - C.display.PANEL_MIN_PAD_PX));
      if (cut > 0 && pt + pb > 0) { p.style.paddingTop = pt - (cut * pt) / (pt + pb) + 'px'; p.style.paddingBottom = pb - (cut * pb) / (pt + pb) + 'px'; }
    }
    if (z < 1 && p.scrollHeight > p.clientHeight + 1) p.style.maxHeight = 'none'; // whatever is still left: the panel grows to its content instead of scrolling
    if (z < 1) p.style.overflowY = 'hidden'; // a fitted panel never scrolls (what is left over is a few units of padding)
    return z;
  }
  const refitEnd = () => { const e = $('end'); if (e && !e.classList.contains('hidden')) fitEndRelics(); };
  // BUILD_34 D: the owned relics on Game Over are about twice as big (at least OWNED_ICON_MIN_PX on screen). The biggest size, with at most OWNED_MAX_ROWS rows and a "+N" chip for the rest, that lets the panel stay at full size is used; the floor is OWNED_ICON_FLOOR_PX.
  function fitEndRelics() {
    const p = $('endPanel'), box = $('endIcons');
    const floorNow = () => parseFloat(p.style.getPropertyValue('--tfr')) || Stage.tfr; // the 14 px floor in the panel's own (zoomed) units
    const base = () => { oneLineButtons(p, true, Stage.tfr); fitPanel(p, C.display.END_PANEL_MARGIN_PX); oneLineButtons(p, false, floorNow()); };
    const relics = box ? [...box.querySelectorAll('.relic-ico')] : [];
    if (!relics.length) return base();
    const E = C.end, k = Stage.scale || 1, n = relics.length;
    let chip = box.querySelector('.relic-more');
    if (!chip) { chip = document.createElement('button'); chip.className = 'relic-more'; chip.id = 'endRelicMore'; chip.setAttribute('aria-label', C.text.hud.moreRelics); chip.addEventListener('click', openRelicList); relics[n - 1].after(chip); }
    const desired = Math.max(E.OWNED_ICON_K * E.ICON_PX, E.OWNED_ICON_MIN_PX / k), floor = Math.min(desired, E.OWNED_ICON_FLOOR_PX / k);
    const place = (size, shown) => {
      box.style.setProperty('--end-relic', size + 'px');
      relics.forEach((e, i) => e.classList.toggle('hidden', i >= shown));
      chip.classList.toggle('hidden', shown >= n);
      chip.textContent = '+' + (n - shown);
      base();
    };
    const trial = (size, shown) => { place(size, shown); return !p.style.zoom && !zoneHit(); };
    const zoneHit = () => { const Z = C.hud.BADGE_SAFE_ZONE; return [...p.querySelectorAll('.btn')].some((b) => { const r = b.stageRect(); return r.width && r.right > Stage.W - Z.w && r.bottom > Stage.H - Z.h; }); }; // no button in the badge corner
    const widthNow = () => { p.style.zoom = ''; p.style.width = ''; p.style.maxWidth = ''; box.style.width = '100%'; const w = box.getBoundingClientRect().width / k; box.style.width = ''; return w; };
    const gap = (parseFloat(getComputedStyle(box).columnGap) || 6);
    let done = false, size = desired;
    for (; size >= floor - 0.01 && !done; size -= 4) {
      const w = widthNow();
      const per = Math.max(1, Math.floor((w + gap) / (size + gap))), cap = per * E.OWNED_MAX_ROWS;
      done = trial(Math.max(size, floor), n <= cap ? n : cap - 1);
    }
    if (!done) { // BUILD_35 B: the 14 px text leaves no room for the floor size without a zoom, and the zoom shrinks the icons too: make them bigger in units until they are the floor size ON SCREEN
      const onScreen = (sz) => sz * k * (parseFloat(p.style.zoom) || 1);
      for (let f = 1; f <= 2.6 && !done; f += 0.1) {
        const sz = floor * f, w = widthNow(), per = Math.max(1, Math.floor((w + gap) / (sz + gap))), cap = per * E.OWNED_MAX_ROWS;
        place(sz, n <= cap ? n : cap - 1);
        done = !zoneHit() && onScreen(sz) >= E.OWNED_ICON_FLOOR_PX - 0.5;
      }
    }
    if (!done) { // the floor size: show fewer until the panel fits
      const w = widthNow(), per = Math.max(1, Math.floor((w + gap) / (floor + gap)));
      for (let shown = Math.min(n, per * E.OWNED_MAX_ROWS) - 1; shown >= 1 && !done; shown--) done = trial(floor, shown);
    }
    box.dataset.size = String(Math.round(parseFloat(box.style.getPropertyValue('--end-relic')) * k));
  }
  window.addEventListener('nr:fit', refitEnd);
  { // the run-end card grows late (name row, fonts, count-up): when it starts to scroll, it is fitted again
    const p = $('endPanel');
    let q = false;
    const ro = new ResizeObserver(() => { if (q || $('end').classList.contains('hidden') || p.scrollHeight <= p.clientHeight + 1) return; q = true; requestAnimationFrame(() => { q = false; refitEnd(); }); });
    ro.observe(p);
    new MutationObserver(() => { if (!$('end').classList.contains('hidden') && p.scrollHeight > p.clientHeight + 1) refitEnd(); }).observe(p, { childList: true, subtree: true, characterData: true });
  }

  // BUILD_19: the big number stays clear of the moves log (--num-w), and the log stops above the rule banner when they would meet.
  let flBusy = false;
  // BUILD_22 zones: the target number is TARGET_NUM_SCALE of its old size, shrinking down to TARGET_NUM_SCALE_MIN, and past that only as far
  // as it must so that the target, the banner, the Mulligan row and the hand never overlap.
  function fitNumberZone() {
    const H = C.hud;
    const root = document.documentElement.style;
    const arena = document.querySelector('.arena');
    const enemy = $('enemy');
    if (!arena || !enemy || arena.classList.contains('hidden')) return;
    const num = $('enemyNum');
    const label = $('enemyLabel');
    const ban = $('ruleLine');
    const ar = arena.stageRect();
    const cs = getComputedStyle(arena);
    const room = ar.height - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    const gap = H.ZONE_GAP;
    const used = label.stageRect().height + gap + (ban && !ban.classList.contains('hidden') ? ban.stageRect().height + gap : 0) + 8;
    const lh = parseFloat(getComputedStyle(num).lineHeight) / parseFloat(getComputedStyle(num).fontSize) || 1.05;
    const cap = Math.max(40, (room - used) / lh);
    const scale = Math.min(H.TARGET_NUM_SCALE, Math.max(H.TARGET_NUM_SCALE_MIN, cap / 150));
    root.setProperty('--tnum', scale.toFixed(3));
    root.setProperty('--num-cap', cap.toFixed(1) + 'px');
  }
  function fitFightPass() {
    fitNumberZone();
    const D = C.display;
    const root = document.documentElement.style;
    const log = $('mathLog');
    const ban = $('ruleLine');
    if (ban) ban.style.maxWidth = '';
    if (log) log.style.maxHeight = '';
    // BUILD_23 A3: the banner is as wide as the space allows (up to RULE_BANNER_MAX_W) so its text takes one line where it fits: it stops short of
    // any perk or relic icon that sits beside its rows, and of the screen edge.
    if (ban && !ban.classList.contains('hidden')) {
      const bn0 = ban.stageRect();
      // The rule is the same every time (so the layout cannot flip between two states): when the icon stack reaches below the TARGET label, the banner
      // stops short of the stack's right edge; otherwise it may use the full width.
      let leftEdge = 0;
      const labelBottom = $('enemyLabel').stageRect().bottom;
      document.querySelectorAll('#hudIcons .perk-ico, #hudIcons .relic-ico, #hudIcons .relic-more').forEach((e) => {
        const r = e.stageRect();
        if (r.width && r.bottom > labelBottom) leftEdge = Math.max(leftEdge, r.right);
      });
      const half = Math.min(leftEdge ? Stage.W / 2 - leftEdge - C.hud.ZONE_GAP : Infinity, Stage.W / 2 - C.hud.HUD_EDGE_MARGIN);
      ban.style.maxWidth = Math.max(D.RULE_BANNER_MIN_W, Math.min(C.restrict.RULE_BANNER_MAX_W, 2 * half)) + 'px';
    }
    const lr = log && log.stageRect();
    let numW = centerW(); // BUILD_22: the target gets the reserved center column
    if (lr && lr.width) numW = Math.min(numW, Math.max(Stage.W * D.NUM_MIN_WIDTH_SHARE, 2 * (lr.left - D.NUM_LOG_GAP_PX - Stage.W / 2)));
    const cur = parseFloat(root.getPropertyValue('--num-w'));
    if (!(Math.abs(cur - numW) < 0.5)) root.setProperty('--num-w', numW.toFixed(1) + 'px');
    let extra = 0;
    if (lr && lr.width && ban && !ban.classList.contains('hidden')) {
      const l0 = log.stageRect();
      const bn = ban.stageRect();
      if (bn.width && l0.right > bn.left && l0.left < bn.right && l0.bottom + D.LOG_BANNER_GAP_PX > bn.top && l0.top < bn.bottom) {
        // 1) the log gets shorter (it scrolls); 2) if even its minimum height meets the banner, the banner stops left of the log
        log.style.maxHeight = Math.max(D.LOG_MIN_H, bn.top - l0.top - D.LOG_BANNER_GAP_PX) + 'px';
        const l1 = log.stageRect();
        const bn1 = ban.stageRect();
        if (l1.bottom + D.LOG_BANNER_GAP_PX > bn1.top) {
          ban.style.maxWidth = Math.max(D.RULE_BANNER_MIN_W, 2 * (l1.left - D.NUM_LOG_GAP_PX - Stage.W / 2)) + 'px';
          extra = Math.max(0, ban.stageRect().height - bn1.height); // a narrower banner is taller: the number gives that height back
        }
      }
    }
    if (parseFloat(root.getPropertyValue('--banner-extra')) !== extra) root.setProperty('--banner-extra', extra.toFixed(1) + 'px');
    return [numW.toFixed(1), log ? log.style.maxHeight : '', ban ? ban.style.maxWidth : '', ban ? Math.round(ban.stageRect().top) : 0, extra.toFixed(0)].join('|');
  }
  // The number's size, the banner's position and the log's height depend on each other, so the pass repeats until nothing moves.
  function fitFightLayout() {
    if (flBusy) return;
    flBusy = true;
    try {
      let sig = '';
      for (let i = 0; i < 5; i++) { const s = fitFightPass(); if (s === sig) break; sig = s; }
    } finally { flBusy = false; }
  }
  window.addEventListener('nr:fit', fitFightLayout);
  { // size changes, and content or class changes (a banner appearing, a log line added, the number redrawn), refit on the next frame
    let queued = false;
    const queue = () => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; fitFightLayout(); }); };
    const ro = new ResizeObserver(queue);
    ['mathLog', 'ruleLine', 'enemyNum', 'relicBar', 'mullBar', 'hand'].forEach((id) => $(id) && ro.observe($(id)));
    ro.observe(document.querySelector('.arena'));
    const mo = new MutationObserver(queue);
    mo.observe($('enemy'), { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['class'] });
    mo.observe($('mathLog'), { childList: true, subtree: true, characterData: true });
  }

  // ---------- Random helpers ----------
  const randInt = (lo, hi) => lo + Math.floor(Math.random() * (hi - lo + 1));
  function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }
  const round2 = (x) => Math.round(x * 100) / 100;

  // ---------- Stage plan (BUILD_07 §B6) ----------
  // A stage's type is decided when the run first reaches it, from the stages before it: boss
  // (every 10–12 stages), shop (every 5–8, a chance that grows, then forced), question room
  // (random, with a cooldown after each), otherwise a fight. Planning is lazy and in order, so
  // the plan is the same whichever stage is asked for first.
  function planAt(stage) {
    while (S.planned < stage) planNext();
    return S.plan[stage];
  }
  // BUILD_18 Part 6: shops, question rooms (and their outcomes) and special levels are EVENT stages; normal fights are the filler.
  //  - never two events next to each other (EVENT_MIN_NORMAL_BETWEEN normal stages between; a boss counts as a stage in between);
  //  - never more than EVENT_MAX_NORMAL_RUN normal fights in a row: then an event is forced (the most overdue type);
  //  - each type keeps its own timing; a due event that would clash simply waits for the next free stage. Priority: boss, shop, special level, question.
  const isEventType = (t) => t === 'shop' || t === 'restrict' || t === 'question';
  // BUILD_23 A7: special levels come out of a shuffle bag of the open types. The same type never comes twice in a row, also when the bag
  // refills (the first draw of a new bag cannot equal the last one drawn). Only the types open at this stage go in.
  function drawSpecialRule(stage, openList) {
    const open = openList || C.restrict.RULES.filter((r) => stage >= (C.restrict.RULE_MIN_STAGE[r] || 1));
    if (!C.restrict.NO_REPEAT_BAGS) return open[randInt(0, open.length - 1)];
    const B = (S.bags = S.bags || { rule: [], lastRule: null, lastRoom: null });
    B.rule = B.rule.filter((r) => open.includes(r));
    if (!B.rule.length) B.rule = open.slice();                       // refill
    let pool = B.rule.filter((r) => r !== B.lastRule);
    if (!pool.length) { B.rule = open.slice(); pool = B.rule.filter((r) => r !== B.lastRule); } // the bag held only the last type: refill, still no repeat
    const pick = pool.length ? pool[randInt(0, pool.length - 1)] : open[0]; // a single open type can only repeat
    B.rule.splice(B.rule.indexOf(pick), 1);
    B.lastRule = pick;
    return pick;
  }
  // BUILD_23 E: each stage is planned from its own seed (the run's plan seed and the stage number), so a stage's type, rule and room never depend on
  // when or from where it was first asked for: a resumed run plans the same stages.
  const mixSeed = (a, b) => { let h = (a ^ Math.imul(b + 1, 0x9E3779B1)) >>> 0; h = Math.imul(h ^ (h >>> 16), 0x85EBCA6B) >>> 0; h = Math.imul(h ^ (h >>> 13), 0xC2B2AE35) >>> 0; return (h ^ (h >>> 16)) >>> 0; };
  function planNext() { return withSeed(mixSeed(S.planSeed || 0, S.planned + 1), planNextRaw); }
  function planNextRaw() {
    const sc = C.schedule;
    const R = C.restrict;
    const L = S.lastPlanned;
    const s = ++S.planned;
    const sinceShop = s - L.shop;
    const shopOk = s >= sc.SHOP_START && sinceShop >= sc.SHOP_MIN_GAP;
    const shopDue = shopOk && (sinceShop >= sc.SHOP_FORCE_AFTER || (s + 1 === L.nextBoss && sinceShop >= sc.SHOP_FORCE_AFTER - 1)
      || Math.random() < Math.min(sc.SHOP_CHANCE_CAP, sc.SHOP_CHANCE_BASE + sc.SHOP_CHANCE_STEP * (sinceShop - sc.SHOP_MIN_GAP)));
    const restrictDue = s >= R.FIRST_STAGE && s - L.lastRestrict >= L.nextGap;
    const questionDue = s >= sc.QUESTION_FIRST && s - L.question > L.cooldown && Math.random() < sc.QUESTION_CHANCE;
    let type = 'fight';
    if (s === L.nextBoss) type = 'boss';
    else if (L.sinceEvent >= sc.EVENT_MIN_NORMAL_BETWEEN) {
      if (shopDue) type = 'shop';
      else if (restrictDue) type = 'restrict';
      else if (questionDue) type = 'question';
      else if (L.normalRun >= sc.EVENT_MAX_NORMAL_RUN) { // forced: the type that is the most overdue for its own timing
        const score = {
          shop: s >= sc.SHOP_START ? sinceShop / ((sc.SHOP_MIN_GAP + sc.SHOP_FORCE_AFTER) / 2) : -1,
          restrict: s >= R.FIRST_STAGE ? (s - L.lastRestrict) / ((R.GAP_MIN + R.GAP_MAX) / 2) : -1,
          question: s >= sc.QUESTION_FIRST ? (s - L.question) / ((sc.QUESTION_COOLDOWN_MIN + sc.QUESTION_COOLDOWN_MAX) / 2) : -1,
        };
        const best = Object.entries(score).sort((x, y) => y[1] - x[1])[0];
        if (best[1] >= 0) type = best[0];
      }
    }
    let rule = null;
    let boss = 0;
    if (type === 'boss') {
      L.bossCount++;
      boss = L.bossCount; // 1 = the run's first boss
      S.bossStage[boss] = s;
      L.nextBoss = s + randInt(sc.BOSS_EVERY_MIN, sc.BOSS_EVERY_MAX);
    } else if (type === 'shop') {
      L.shop = s;
    } else if (type === 'restrict') {
      const open = R.RULES.filter((r) => s >= (R.RULE_MIN_STAGE[r] || 1)); // Stay positive from stage 5, Card limit from stage 10
      rule = drawSpecialRule(s, open);
      L.lastRestrict = s;
      L.nextGap = randInt(R.GAP_MIN, R.GAP_MAX);
    } else if (type === 'question') {
      L.question = s;
      L.cooldown = randInt(sc.QUESTION_COOLDOWN_MIN, sc.QUESTION_COOLDOWN_MAX);
    }
    if (isEventType(type)) { L.sinceEvent = 0; L.normalRun = 0; } else if (type === 'boss') { L.sinceEvent++; L.normalRun = 0; } else { L.sinceEvent++; L.normalRun++; }
    S.plan[s] = { type, boss, rule, room: type === 'question' ? rollRoom(s) : null }; // a question room's type is rolled now, so the map and the room agree (BUILD_15 Part B)
  }
  const typeOf = (stage) => planAt(stage).type;
  const isBoss = (stage) => typeOf(stage) === 'boss';
  const bossNumber = (stage) => planAt(stage).boss;
  // Every boss is C.boss.parts fights back to back; every other stage is one fight.
  // The first boss of a run is one fight; every boss after it is C.boss.parts fights (BUILD_11 §8.1).
  const phasesFor = (stage) => (isBoss(stage) ? (bossNumber(stage) < C.boss.BOSS_TWO_PART_FROM ? 1 : C.boss.parts) : 1); // bosses 1 and 2 are one fight (BUILD_14 §5)

  // ---------- Draws: division pity (BUILD_07 §E) ----------
  // Each draw has a chance to pull a ÷ card from the pile. The chance is the base plus a
  // pity that grows with every draw that brings no division, up to the cap. A division resets
  // it. Add's draws follow the same rule.
  function divChance(f) {
    return Math.min(C.divDraw.CAP, C.divDraw.BASE + f.divPity);
  }
  // Special and rare draws (BUILD_08 §0.9): one shared counter, reset each fight.
  const isSR = (c) => !!c.special || (c.op !== '÷' && rarityOf(c) === 'rare');
  function srChance(f) {
    return Math.min(C.srDraw.CAP, C.srDraw.BASE + f.srPity);
  }
  // A draw rolls for a ÷ card, then for a special or rare card; otherwise it takes the top card.
  // A group with no card left in the pile is skipped, so the draw falls through to a normal card.
  function drawCard(f) {
    let card = null;
    if (Math.random() < divChance(f)) {
      const at = [];
      f.draw.forEach((c, i) => { if (c.op === '÷') at.push(i); });
      if (at.length) card = f.draw.splice(at[randInt(0, at.length - 1)], 1)[0];
    }
    if (!card && Math.random() < srChance(f)) {
      const rares = [];
      const specials = [];
      f.draw.forEach((c, i) => {
        if (c.special) specials.push(i);
        else if (c.op !== '÷' && rarityOf(c) === 'rare') rares.push(i);
      });
      const pickRare = Math.random() * (C.srDraw.SPLIT_RARE + C.srDraw.SPLIT_SPECIAL) < C.srDraw.SPLIT_RARE;
      const group = (pickRare ? [rares, specials] : [specials, rares]).find((g) => g.length);
      if (group) card = f.draw.splice(group[randInt(0, group.length - 1)], 1)[0];
    }
    if (!card) card = f.draw.pop();
    divPityAfter(f, card);
    srPityAfter(f, card);
    return card;
  }
  function divPityAfter(f, card) {
    const D = C.divDraw;
    f.divPity = card.op === '÷' ? 0 : Math.min(D.CAP - D.BASE, round2(f.divPity + D.STEP));
  }
  function srPityAfter(f, card) {
    const D = C.srDraw;
    f.srPity = isSR(card) ? 0 : Math.min(D.CAP - D.BASE, round2(f.srPity + D.STEP));
  }
  // Add's draw: the ÷ roll, then the special/rare roll (from the Add pool's rare cards), otherwise a
  // random card from the pool. Both pities move the same way as for pile draws.
  function addDraw(f) {
    const add = C.specials.ADD;
    let s = null;
    if (Math.random() < divChance(f)) {
      const divs = add.POOL.find((g) => g.every((x) => x[0] === '÷')) || ['÷2'];
      s = divs[randInt(0, divs.length - 1)];
    } else if (Math.random() < srChance(f)) {
      const rareGroup = add.POOL.find((g) => g.every((x) => x[0] !== '÷' && rarityOf(parseCard(x)) === 'rare'));
      if (rareGroup) s = rareGroup[randInt(0, rareGroup.length - 1)];
    }
    if (s === null) {
      const g = add.POOL[randInt(0, add.POOL.length - 1)];
      s = g[randInt(0, g.length - 1)];
    }
    const card = parseCard(s);
    divPityAfter(f, card);
    srPityAfter(f, card);
    return card;
  }

  // ---------- Reward cards (BUILD_07 §C5) ----------
  function rollRarity(weights) {
    let r = Math.random() * Object.values(weights).reduce((a, b) => a + b, 0);
    for (const [k, v] of Object.entries(weights)) {
      if ((r -= v) < 0) return k;
    }
    return 'common';
  }
  // A card string of the given rarity ('common', 'uncommon', 'rare' or 'special').
  function rewardCardString(rarity) {
    const R = C.cardRewards;
    const pick = (l) => l[randInt(0, l.length - 1)];
    if (rarity === 'special') {
      const kind = pick(C.specials.KINDS);
      return kind === 'gold' ? 'gold' + randInt(C.specials.GOLD_VALUES[0], C.specials.GOLD_VALUES[1]) : kind;
    }
    const list = rarity === 'uncommon' ? R.UNCOMMON : rarity === 'rare' ? R.RARE : R.COMMON;
    return pick(list.filter((x) => offerAllowed(opOfString(x))));
  }
  function rollRewardCard() {
    return offerParse(rewardCardString(rollRarity(C.cardRewards.WEIGHTS)));
  }

  // ---------- Winning chains (BUILD_07 §D2) ----------
  // Is there any order of the cards in hand that ends exactly on 0? Add is left
  // out (its draw is random); × cards multiply the number (×4 with Double waiting). Double doubles the next card (and must be followed by a number card). Flip changes the
  // sign of one unplayed plus or minus card (one target per Flip). Depth-first search, with a
  // memo of dead ends and a step budget (C.surrender.CHAIN_BUDGET) so it always returns quickly.
  function hasWinningChain(f) {
    if (f.double || f.flipping) return false; // a special is pending: judged once it resolves
    if (f.steady && owns('steady_hand')) return true; // BUILD_33: Steady Hand's bonus is still armed: the first card changes the values, so it is judged after that
    const lim = limited(f);
    const hand = (lim ? f.hand.filter((c) => !c.special || c.special === 'gold') : f.hand).map((c) => (c.special && c.special !== 'gold' ? c : effective(f, c))).filter((c) => c.special !== 'add' && c.special !== 'recycle'); // Card limit: doubled values; Glass Cannon: harder plus and minus cards; Recycle is a random draw, left out
    const playsLeft = lim ? f.limit - f.played : Infinity;
    const flips = lim ? 0 : hand.filter((c) => c.special === 'flip').length; // each Flip can turn one + or − card, before it is played
    const cards = hand.filter((c) => c.special !== 'flip');
    const n = cards.length;
    if (!n || n > 16) return false;
    // Identical cards are interchangeable: sort them so repeats can be skipped in the search.
    const sig = (c) => (c.special || '') + c.op + c.v;
    cards.sort((a, b) => (sig(a) < sig(b) ? -1 : sig(a) > sig(b) ? 1 : 0));
    const keys = cards.map(sig);
    const flippable = cards.map((c) => !c.special && (c.op === '+' || c.op === '-'));
    const dead = new Set();
    let budget = C.surrender.CHAIN_BUDGET;
    const deadline = performance.now() + C.surrender.CHAIN_TIME_MS; // a hard stop, so the check always returns quickly
    // Bound: 0 can only be reached by a + or − (or Gold) card, since × and ÷ never turn a number into 0. So
    // working back from 0, the number can be at most (the sum of the + and − moves left) × (the product of
    // the ÷ values left): × cards only make it smaller. Anything further from 0 than that is dead.
    const divs = cards.map((c) => (!c.special && c.op === '÷' ? c.v : 1));
    const hasDouble = cards.some((c) => c.special === 'double');
    const moveOf = cards.map((c) => (!c.special || c.special === 'gold') && c.op !== '÷' && c.op !== '×' ? c.v : 0);
    // Per card-mask tables (filled as the search meets each mask): the + and − moves left, and the ÷ product left,
    // each without and with a Double (which can double one card; counting it on every card keeps the bound safe).
    const size = 1 << n;
    const reach1 = new Float64Array(size).fill(-1);
    const reach2 = new Float64Array(size);
    const div1 = new Float64Array(size);
    const div2 = new Float64Array(size);
    const tables = (used) => {
      let r = 0;
      let d = 1;
      for (let i = 0; i < n; i++) if (!(used & (1 << i))) { r += moveOf[i]; if (divs[i] > 1) d *= divs[i]; }
      reach1[used] = r;
      reach2[used] = r * 2;
      div1[used] = d;
      let d2 = 1;
      for (let i = 0; i < n; i++) if (!(used & (1 << i)) && divs[i] > 1) d2 *= divs[i] * 2;
      div2[used] = d2;
    };
    const within = (num, used, dbl) => {
      if (reach1[used] < 0) tables(used);
      const two = dbl || hasDouble;
      return Math.abs(num) <= (two ? reach2[used] * div2[used] : reach1[used] * div1[used]);
    };
    const bits = (m) => { let k = 0; while (m) { k += m & 1; m >>= 1; } return k; };
    const dfs = (num, used, dbl, fl) => {
      if (--budget < 0) return false;
      if (bits(used) >= playsLeft) return false; // Card limit: no more plays than are left
      if ((budget & 127) === 0 && performance.now() > deadline) { budget = -1; return false; }
      if (!within(num, used, dbl)) return false;
      const key = Math.abs(num) < 500000 && n <= 16 ? ((num + 500000) * 65536 + used) * 64 + (dbl ? 32 : 0) + fl : num + ':' + used + ':' + (dbl ? 1 : 0) + ':' + fl;
      if (dead.has(key)) return false;
      for (let i = 0; i < n; i++) {
        const bit = 1 << i;
        if (used & bit) continue;
        // Skip a card identical to an earlier unused card: same result.
        if (i > 0 && keys[i] === keys[i - 1] && !(used & (1 << (i - 1)))) continue;
        const c = cards[i];
        if (c.special === 'double') {
          if (!dbl && dfs(num, used | bit, true, fl)) return true;
          continue;
        }
        // A number card: plus, minus, ÷, × or Gold. A + or − card can be played flipped, using one Flip.
        for (const turned of flippable[i] && fl > 0 ? [false, true] : [false]) {
          const op = turned ? (c.op === '+' ? '-' : '+') : c.op;
          const v = dbl && !c.special ? c.v * 2 : c.v; // Double doubles it (not Gold)
          let r;
          if (op === '+') r = num + v;
          else if (op === '-') r = num - v;
          else if (op === '÷') {
            if (num % v !== 0) continue; // no remainder, as in play
            r = num / v;
          } else r = num * v; // × multiplies the number (×4 while Double waits)
          if (r === 0) return true;
          if (dfs(r, used | bit, false, turned ? fl - 1 : fl)) return true;
        }
      }
      dead.add(key);
      return false;
    };
    return dfs(f.number, 0, false, flips);
  }

  function genTarget(stage) {
    const t = C.targets;
    // Opening stages: a random number from a fixed range, so the starter deck can win them.
    const early = (t.EARLY_NUMBER_RANGES || []).find((r) => stage >= r.from && stage <= r.to);
    if (early) return randInt(early.min, early.max);
    const s = stage - 1;
    const n = Math.round(t.start + t.growth * s + t.accel * s * s) + randInt(0, t.jitter);
    if (isBoss(stage) && bossNumber(stage) === 1) return Math.min(C.boss.FIRST_BOSS_VALUE_MAX, Math.max(C.boss.FIRST_BOSS_VALUE_MIN, randInt(C.boss.FIRST_BOSS_VALUE_MIN, C.boss.FIRST_BOSS_VALUE_MAX))); // BUILD_12 §5.1
    return isBoss(stage) ? Math.round(n * C.boss.targetScale) : n;
  }

  // A different 8-card deck every run, built from STARTER_RULES. Rerolled until the minus
  // cards add up to STARTER_MINUS_TOTAL, no number appears too often, and it isn't the same
  // deck as any of the last STARTER_AVOID_RECENT runs.
  const recentStarters = [];
  function makeStarterDeck() {
    const st = C.starter;
    const [lo, hi] = st.STARTER_MINUS_TOTAL;
    for (let tries = 0; tries < 5000; tries++) {
      const picks = [];
      for (const r of st.STARTER_RULES) {
        for (let i = 0; i < r.count; i++) picks.push(r.op + randInt(r.min, r.max));
      }
      const minus = picks.filter((k) => k[0] === '-').reduce((sum, k) => sum + Number(k.slice(1)), 0);
      if (minus < lo || minus > hi) continue;
      const seen = {};
      if (picks.some((k) => (seen[k.slice(1)] = (seen[k.slice(1)] || 0) + 1) > st.STARTER_MAX_SAME_VALUE)) continue;
      const key = picks.slice().sort().join(',');
      if (recentStarters.includes(key) && tries < 4999) continue;
      recentStarters.push(key);
      if (recentStarters.length > (st.STARTER_AVOID_RECENT || 1)) recentStarters.shift();
      return picks.map(parseCard);
    }
    throw new Error('STARTER_RULES can never meet STARTER_MINUS_TOTAL');
  }

  // ---------- Meta progression (BUILD_13): shards and perks, kept between runs ----------
  // One JSON object under one localStorage key. If storage can't be used the game still plays, with no perks.
  const MT = C.meta;
  const PERK = Object.fromEntries(MT.PERKS.map((p) => [p.id, p]));
  let meta = { v: MT.SAVE_VERSION, shards: 0, perks: {}, lastRunId: null, flags: {}, best: 0, board: [], lastName: '' };
  let metaOk = true;
  function loadMeta() {
    meta = { v: MT.SAVE_VERSION, shards: 0, perks: {}, lastRunId: null, flags: {}, best: 0, board: [], lastName: '' };
    MT.PERKS.forEach((p) => { meta.perks[p.id] = 0; });
    try {
      const raw = localStorage.getItem(MT.SAVE_KEY);
      const d = raw ? JSON.parse(raw) : null;
      if (d && d.v === MT.SAVE_VERSION) {
        meta.shards = Math.max(0, Math.floor(Number(d.shards) || 0));
        meta.lastRunId = d.lastRunId || null;
        meta.flags = d.flags && typeof d.flags === 'object' ? { ...d.flags } : {};
        meta.best = Math.max(0, Math.floor(Number(d.best) || 0));
        meta.lastName = String(d.lastName || '').slice(0, C.highscore.NAME_MAX);
        // BUILD_16 §10: names are unique (capitals and spaces at the ends don't count). An older save may hold duplicates: keep the best score per name.
        const nameKey = (n) => String(n || '').trim().replace(/\s+/g, ' ').toLowerCase();
        const best = new Map();
        (Array.isArray(d.board) ? d.board : []).filter((e) => e && Number.isFinite(Number(e.score)) && nameKey(e.name))
          .map((e) => ({ id: String(e.id || ''), name: String(e.name).trim().replace(/\s+/g, ' ').slice(0, C.highscore.NAME_MAX), score: Math.floor(Number(e.score)), stage: Math.floor(Number(e.stage) || 0), date: Number(e.date) || 0 }))
          .forEach((e) => { const k = nameKey(e.name); const old = best.get(k); if (!old || e.score > old.score) best.set(k, e); });
        meta.board = [...best.values()].sort((a, b) => b.score - a.score || a.date - b.date).slice(0, C.highscore.LEADERBOARD_SIZE);
        MT.PERKS.forEach((p) => { meta.perks[p.id] = Math.max(0, Math.min(MT.PERK_MAX_LEVEL, Math.floor(Number(d.perks && d.perks[p.id]) || 0))); });
      }
      localStorage.setItem(MT.SAVE_KEY + '_probe', '1'); // can it be written at all?
      localStorage.removeItem(MT.SAVE_KEY + '_probe');
      metaOk = true;
    } catch (e) {
      metaOk = false;
    }
  }
  function saveMeta() {
    try { localStorage.setItem(MT.SAVE_KEY, JSON.stringify(meta)); } catch (e) { /* the game goes on without saving */ }
  }
  loadMeta();
  // One-time things (BUILD_14 §3): the tutorial and each tip show once, ever, tracked in the save by their own flag.
  const flagSeen = (name) => !!meta.flags[name];
  function setFlag(name) {
    if (meta.flags[name]) return;
    meta.flags[name] = true;
    saveMeta();
  }
  // ---------- Settings that live on this device (BUILD_23 F) ----------
  const settings = Object.assign({}, C.settings.DEFAULTS);
  try { Object.assign(settings, JSON.parse(localStorage.getItem(C.settings.KEY) || '{}')); } catch (e) { /* no storage, or a bad value: the defaults stand */ }
  function saveSettings() { try { localStorage.setItem(C.settings.KEY, JSON.stringify(settings)); } catch (e) { /* the game goes on */ } }

  // ---------- Haptics (BUILD_23 G) ----------
  // navigator.vibrate where the browser has it (Android); nothing happens, and nothing fails, on iPhone or desktop. The patterns are in config
  // (HAPTICS). It follows the Vibration switch and only fires once the player has touched the screen.
  let userTouched = false;
  ['pointerdown', 'touchstart'].forEach((ev) => document.addEventListener(ev, () => { userTouched = true; }, { capture: true, passive: true }));
  function buzz(kind) {
    if (!settings.vibration || !userTouched) return;
    const pattern = C.haptics.HAPTICS[kind];
    if (pattern == null) return;
    try { if (typeof navigator.vibrate === 'function') navigator.vibrate(pattern); } catch (e) { /* not supported or refused: no effect */ }
  }

  // ---------- First-time hints (BUILD_23 D) ----------
  // A full-screen overlay: the game behind is dimmed and blurred, one big message in the middle. A tap anywhere closes it, it fades by itself after
  // HINT_AUTO_MS, the game is on hold behind it (no timer, no input), each hint shows once per device, one at a time (a second waits for the first).
  const HN = C.hints;
  let hintsSeen = {};
  try { hintsSeen = JSON.parse(localStorage.getItem(HN.SEEN_KEY) || '{}') || {}; } catch (e) { /* once per page load then */ }
  const hintQueue = [];
  let hintOpen = null;
  function hint(id) {
    if (!settings.hints || !HN.HINT_TEXT[id] || hintsSeen[id] || hintQueue.includes(id) || (hintOpen && hintOpen.id === id)) return;
    hintQueue.push(id);
    setTimeout(pumpHints, HN.HINT_DELAY_MS);
  }
  function pumpHints() {
    if (hintOpen || !hintQueue.length) return;
    const id = hintQueue.shift();
    if (!settings.hints || hintsSeen[id] || tut) { if (hintQueue.length) pumpHints(); return; } // the tutorial's own steps cover the first fight
    hintsSeen[id] = true;
    try { localStorage.setItem(HN.SEEN_KEY, JSON.stringify(hintsSeen)); } catch (e) { /* ignore */ }
    const H = HN.HINT_TEXT[id];
    const el = document.createElement('div');
    el.id = 'hintOverlay';
    el.setAttribute('role', 'alertdialog');
    el.setAttribute('aria-live', 'polite');
    el.style.setProperty('--hint-icon', HN.HINT_ICON_PX + 'px');
    el.style.setProperty('--hint-text', HN.HINT_TEXT_PX + 'px');
    el.style.setProperty('--hint-margin', HN.HINT_MARGIN_PCT + '%');
    el.style.setProperty('--hint-fade', HN.HINT_FADE_MS + 'ms');
    el.innerHTML = `<div class="hint-icon">${ICON[H.icon] || ''}</div><div class="hint-text">${H.text}</div>`;
    document.body.appendChild(el);
    hintOpen = { id, el, timer: setTimeout(closeHint, HN.HINT_AUTO_MS) };
    Stage.hold('hint');
    void el.offsetWidth;
    el.classList.add('show');
    // the tap that closes it never reaches the game: it is taken here, and the overlay goes away after the click
    el.addEventListener('pointerdown', (e) => { e.stopPropagation(); }, true);
    el.addEventListener('click', (e) => { e.stopPropagation(); e.preventDefault(); closeHint(); });
  }
  function closeHint() {
    if (!hintOpen) return;
    const { el, timer } = hintOpen;
    clearTimeout(timer);
    hintOpen = null;
    el.classList.remove('show');
    Stage.release('hint');
    setTimeout(() => { el.remove(); pumpHints(); }, HN.HINT_FADE_MS + 30);
  }
  // What each screen triggers (each text is checked against what the game really does)
  function hintsForFight(f) {
    if (f.bonus) hint('bonus');
    else if (f.restrict) hint('restrict');
    if (isBoss(S.stage)) { hint('boss'); if (f.phases > 1 && f.phase === 1) hint('boss2'); }
    if (S.deck.some((c) => c.special) || f.hand.some((c) => c.special)) hint('special');
    if (S.relics.length) hint('relic');
    if (Object.values(S.perks).some((v) => v > 0)) hint('perk');
  }

  const perkLevel = (id) => (metaOk ? meta.perks[id] || 0 : 0);
  const perkValue = (id) => { const l = perkLevel(id); return l ? PERK[id].values[l - 1] : null; };
  const perkNum = (id) => perkValue(id) || 0;
  const perkCost = (id) => { const l = perkLevel(id); return l >= MT.PERK_MAX_LEVEL ? null : PERK[id].costs[l]; };
  function buyPerk(id) {
    const cost = perkCost(id);
    if (cost == null || meta.shards < cost) return false;
    meta.shards -= cost;
    meta.perks[id]++;
    saveMeta();
    return true;
  }
  // The coin reward Coin Magnet adds to (BUILD_13 §3.2): value is a percentage, the result a whole number of coins.
  // BUILD_33: Coin Collector's percent is added to Coin Magnet's (never multiplied), on the same coins
  const magnet = (n) => {
    const perk = (S && S.magnet) || 0, cc = owns('coin_collector') ? RELIC.coin_collector.COIN_COLLECTOR_BONUS : 0;
    if (!perk && !cc) return n;
    const out = Math.round(n * (1 + (perk + cc) / 100));
    if (out > n) { if (perk) perkFired('coinMagnet'); if (cc) relicFired('coin_collector', FX.more(cc)); }
    return out;
  };

  // BUILD_35 A: the sources inside a fight's one Coins number, for the small "includes +N from ..." lines (display only): boss part 1's coins banked for part 2, Light Hand's doubling, then the Coin Magnet perk and the Coin Collector relic
  function coinSources(base, factor, paid, bank = 0) {
    const R = C.text.resultUI, L = [];
    if (bank) L.push({ name: R.bossPart1Src, n: bank });
    const lh = Math.round(base * (factor - 1));
    if (lh > 0) L.push({ name: RELIC.light_hand.name, n: lh });
    const boost = paid - base * factor;
    if (boost > 0) {
      const perk = (S && S.magnet) || 0, cc = owns('coin_collector') ? RELIC.coin_collector.COIN_COLLECTOR_BONUS : 0;
      const pShare = perk + cc ? Math.round((boost * perk) / (perk + cc)) : 0;
      if (pShare > 0) L.push({ name: C.meta.PERKS.find((x) => x.id === 'coinMagnet').name, n: pShare });
      if (boost - pShare > 0) L.push({ name: RELIC.coin_collector.name, n: boost - pShare });
    }
    return L;
  }

  // ---------- Relics (BUILD_15, BUILD_16): one RELICS table in config, one manager with event hooks ----------
  // Relics are data (CONFIG.relics.RELICS: id, name, tier, icon, tooltip and their own numbers). What a relic DOES is the
  // RELIC_BEHAVIOUR table below: hook name -> function. The game raises a hook (emit) or passes a value through the owned
  // relics (pipe); nothing else in the game asks whether a particular relic is owned.
  //
  // HOOK ORDER (BUILD_16 §7). Every hook runs the owned relics in the order they were gained, each relic's handler once per call.
  // Playing a number card runs, in this order:
  //   1. applyCard        the card's own effect, from the ONE function the card face also uses (effective / shownCard)
  //   2. onCardPlayed     Minus Mender, Division Dividend, Patch Job (the hook gets a FROZEN copy of the card: no relic can change it)
  //   3. onNumberChanged  Rubber Band
  //   4. a restriction hit: modifyRestrictionDamage, then the damage rules; then refill: modifyFreezeCount
  // The only thing a relic may do to the number during a play is adjustNumber(): it is logged (the play log, the moves log) and the
  // number check lists it. Anything else that moves the number is a bug, and the check says so.
  //
  // relicFired(id, text) is the ONE event for "this relic's effect really happened". The manager raises it, never a relic:
  //  - an event handler (emit) returns true (or its label text) when it acted;
  //  - a value hook (pipe) acted when the value it returns differs from the one it was given (unless the call is quiet:
  //    previews and price displays are quiet).
  // The bar icon pulses (pulseRelic), a small label may rise, and the play log lists the relic.
  const CR = C.relics;
  const FX = C.text.relic.fire;
  const RELIC = Object.fromEntries(CR.RELICS.map((r) => [r.id, r]));
  const owns = (id) => !!S && S.relics.includes(id);
  // BUILD_33 B1: the most deck slots a run can have: player.maxSlots, plus Deep Deck's extra slots
  const slotCap = () => C.player.maxSlots + (owns('deep_deck') ? RELIC.deep_deck.DEEP_DECK_SLOTS : 0);
  // ctx.skip: relic ids to leave out (the "normal" shop prices); ctx.only: just this relic (it was gained a moment ago)
  const ownedWith = (hook, ctx) => S.relics.filter((id) => RELIC_BEHAVIOUR[id] && RELIC_BEHAVIOUR[id][hook]
    && !(ctx && ctx.skip && ctx.skip.has(id)) && !(ctx && ctx.only && ctx.only !== id));
  let curPlay = null;   // the card play in progress: the number check and the play log list every relic that touched it
  let noteText = '';    // the label a handler asks for (note), read by the manager right after the handler returns
  const note = (text) => { noteText = text; };
  const takeNote = () => { const t = noteText; noteText = ''; return t; };
  function emit(hook, ctx = {}) {
    if (!S) return;
    for (const id of ownedWith(hook, ctx)) {
      if (curPlay) curPlay.hooks.push(id + '.' + hook);
      noteText = '';
      const r = RELIC_BEHAVIOUR[id][hook](ctx, RELIC[id], S.relicState[id]);
      const t = takeNote();
      if (r) relicFired(id, typeof r === 'string' ? r : t);
    }
  }
  function pipe(hook, value, ctx = {}) {
    if (!S) return value;
    for (const id of ownedWith(hook, ctx)) {
      if (curPlay) curPlay.hooks.push(id + '.' + hook);
      noteText = '';
      const out = RELIC_BEHAVIOUR[id][hook](value, ctx, RELIC[id], S.relicState[id]);
      const t = takeNote();
      if (out !== value && !ctx.quiet) relicFired(id, t);
      value = out;
    }
    return value;
  }
  function relicFired(id, text = '') {
    if (!S || !RELIC[id]) return;
    const rec = { id, text, n: ++S.firedCount };
    S.firedLog.push(rec);
    if (S.firedLog.length > 400) S.firedLog.shift();
    if (curPlay) curPlay.touched.push({ id, text });
    document.dispatchEvent(new CustomEvent('relicFired', { detail: rec }));
    pulseRelic(id, text);
  }
  function gainRelic(id, next = () => {}) {
    if (!RELIC[id] || owns(id)) return next();
    S.relics.push(id);
    S.relicState[id] = {};
    renderRelicBar();
    const b = RELIC_BEHAVIOUR[id];
    if (b && b.onGain) b.onGain({ next }, RELIC[id], S.relicState[id]);
    else next();
  }
  // The start number (BUILD_15 §3.2): each discount multiplies by (1 − d), the floor is START_NUMBER_FLOOR of the normal value,
  // rounded, at least 1. commit = a fight really starts with it (Breathing Room spends itself, the relics pulse).
  function startNumber(normal, ctx = {}) {
    const factor = Math.max(CR.START_NUMBER_FLOOR, pipe('modifyStartNumber', 1, { ...ctx, quiet: !ctx.commit }));
    return Math.max(1, Math.round(normal * factor));
  }
  // Damage (BUILD_15 §3.2): cancels first (Safety Net), then reductions (Thick Skin), then increases (Yin and Yang); at least 1 if
  // there was damage and it was not cancelled.
  function relicDamage(dmg, ctx) {
    if (dmg <= 0 || !S) return Math.max(0, dmg);
    let d = dmg;
    for (const phase of ['cancel', 'reduce', 'increase']) {
      for (const id of ownedWith('modifyDamage')) {
        const b = RELIC_BEHAVIOUR[id];
        if (b.damagePhase !== phase) continue;
        noteText = '';
        const out = b.modifyDamage(d, ctx, RELIC[id], S.relicState[id]);
        const t = takeNote();
        if (out !== d) relicFired(id, t);
        d = out;
      }
      if (phase === 'cancel' && d <= 0) return 0;
    }
    return Math.max(1, d);
  }
  // Shop prices (BUILD_16 §3): base, then Bargain Bin (everything), then the Shard Magnet increase, then ONE rounding.
  // BUILD_33 C: the changes ADD together: Haggler (the perk), Bargain Bin and Shard Magnet (each relic's priceDelta). Haggler −25% + Bargain Bin −10% + Shard Magnet +25% = −10%.
  // The total is never below shop.PRICE_FLOOR (−50%). Then the one-off price rules (Tidy Deck's free removal) and ONE rounding. Always quiet: a price is only a display.
  // priceSkip leaves relics out ("what it cost before").
  let priceSkip = null;
  const priceChange = () => {
    let d = -(((S && S.haggler) || 0) / 100);
    for (const id of ownedWith('priceDelta', { skip: priceSkip })) d += RELIC_BEHAVIOUR[id].priceDelta(RELIC[id]);
    return Math.max(C.shop.PRICE_FLOOR, d);
  };
  const shopPrice = (base, kind) => Math.max(0, Math.round(pipe('modifyShopPrice', base * (1 + priceChange()), { kind, quiet: true, skip: priceSkip })));
  const relicUsed = (id) => { const b = RELIC_BEHAVIOUR[id]; return !!(b && b.isUsed && S && b.isUsed(S.relicState[id] || {}, S)); };
  // Heals up to the max; returns how much it really healed (0 at full health, so nothing fires).
  const healBy = (n) => {
    if (!S || n <= 0) return 0;
    const before = S.health;
    S.health = Math.min(S.maxHealth, S.health + n);
    renderHud();
    const got = S.health - before;
    if (got > 0 && S.fight) {
      const c = centerOf($('healthFill').parentElement);
      floatText('+' + got, c.x, c.r.bottom + 14, CR.HEAL_COLOR, 'float-label');
      restartAnim($('healthFill').parentElement, 'healed');
    }
    return got;
  };
  // Coin income from a relic: boosted by Coin Magnet, added now, shown as a line on the finish screen. Returns the coins paid.
  function relicCoins(ctx, name, n) {
    n = magnet(n);
    if (n <= 0) return 0;
    S.coins += n;
    S.coinsPending += n;
    ctx.extra.push({ k: name, n, v: `<span class="coin-amt">+<span class="coin-icon"></span>${n}</span>` }); // BUILD_35 A: n is folded into the one Coins number, with an "includes ..." line
    note(FX.coins(n));
    return n;
  }
  // A relic's own change to the number after a card landed (Patch Job, Rubber Band): the ONLY allowed extra change to a play.
  // It is its own line in the moves log and in the play log, and it is animated as its own step after the card (BUILD_16 §7).
  function adjustNumber(f, to, relicId) {
    const from = f.number;
    { const rec = curRec(); if (rec) rec.adj = (rec.adj || 0) + 1; } // a relic moved the number between two plays (BUILD_25 D2)
    if (to === from) return false;
    f.number = to;
    f.history.push({ kind: 'adjust', relic: relicId, from, to });
    if (curPlay) curPlay.extras.push({ relic: relicId, from, to });
    note(C.text.relic.adjustLog[relicId](from, to));
    return true;
  }
  // A card's value changed (Fresh Ink, Sharpening Stone, Negative Space): rarity and colour come from the new value.
  const restyled = (card, op, v) => ({ ...makeCard(op, v), id: card.id });
  const isPlusNumber = (c) => !c.special && c.op === '+';
  const isMinusNumber = (c) => c.op === '-' && (!c.special || c.special === 'gold');
  const limitsOk = (op, v) => { const L = CR.CARD_VALUE_LIMITS[op]; return !!L && v >= L[0] && v <= L[1]; };
  const halfUp = (x) => Math.floor(x + 0.5);
  const pct = (x) => Math.round(x * 100);

  const tidyLeft = (st) => (st && st.left != null ? st.left : RELIC.tidy_deck.TIDY_DECK_FREE_REMOVALS);
  const RELIC_BEHAVIOUR = {
    lucky_coin: {
      onShopEnter: ({ shop }) => { shop.luckyFree = true; },
      onReroll: ({ lucky }) => (lucky ? FX.free : false), // fires when the free reroll is really used
    },
    // BUILD_16 §2: unused cards in the hand AND the draw pile, 1 coin each, up to the cap
    hoarder: { onFightEnd: (ctx, d) => (ctx.won ? relicCoins(ctx, d.name, Math.min(d.HOARDER_CAP, (ctx.f.hand.length + ctx.f.draw.length) * d.HOARDER_COIN)) : 0) },
    thick_skin: {
      damagePhase: 'reduce',
      modifyDamage: (dmg, ctx, d) => { const out = Math.min(dmg, Math.max(d.THICK_SKIN_MIN, dmg - d.THICK_SKIN_REDUCE)); if (out !== dmg) note(FX.less(dmg - out)); return out; },
    },
    // BUILD_16 §3: everything in the shop. priceRelic: its icon pulses as the prices move (onShopShown).
    bargain_bin: {
      priceRelic: true,
      priceDelta: (d) => -d.BARGAIN_BIN,
      onShopShown: () => FX.cheaper,
    },
    warm_hearth: { onFightStart: (ctx, d) => { const h = healBy(d.WARM_HEARTH_HEAL); if (h) note(FX.hp(h)); return h; } },
    // BUILD_18 §1.4: TIDY_DECK_FREE_REMOVALS free removals per run; the icon shows how many are left; at 0 it is used (grey)
    tidy_deck: {
      modifyShopPrice: (p, ctx, d, st) => (ctx.kind === 'remove' && tidyLeft(st) > 0 ? 0 : p),
      onCardRemoved: (ctx, d, st) => { if (ctx.price === 0 && tidyLeft(st) > 0) { st.left = tidyLeft(st) - 1; return FX.free; } return false; },
      isUsed: (st) => tidyLeft(st) === 0,
      badge: (st) => tidyLeft(st),
    },
    // BUILD_33 B2: Loose Change: coins after every fight you win (relicCoins: Coin Magnet and Coin Collector apply)
    loose_change: { onFightEnd: (ctx, d) => (ctx.won ? relicCoins(ctx, d.name, d.LOOSE_CHANGE_COINS) : 0) },
    // Calm Mind: only the Stay positive penalty (ctx.rule), halved and rounded up; Rule Breaker then takes its 1 off (relics run in the order gained)
    calm_mind: {
      modifyRestrictionDamage: (v, ctx, d) => { if (ctx.rule !== 'stayPositive') return v; const out = Math.max(1, Math.ceil(v * d.CALM_MIND_FACTOR)); if (out !== v) note(FX.less(v - out)); return out; },
    },
    // Express Ticket: the Skip button (updateSkip / askSkip / skipFight); this table only says when it is spent
    express_ticket: { isUsed: (st) => !!st.used },
    // BUILD_16 §7: heals 1 HP when a ÷ card is played. It never touches coins (Minus Mender is the coin relic, for minus cards).
    division_dividend: {
      onCardPlayed: ({ card }, d) => {
        if (card.op !== '÷') return false;
        const h = healBy(d.DIVISION_DIVIDEND_HEAL);
        if (h) note(FX.hp(h));
        return h;
      },
    },
    breathing_room: {
      onBossBeaten: (ctx, d, st) => { st.next = true; },
      modifyStartNumber: (f, ctx, d, st) => {
        if (!st.next) return f;
        if (ctx.commit) st.next = false;
        note(FX.number(pct(d.BREATHING_ROOM)));
        return f * (1 - d.BREATHING_ROOM);
      },
    },
    meal_ticket: { onShopEnter: (ctx, d) => { const h = healBy(d.MEAL_TICKET_HEAL); if (h) note(FX.hp(h)); return h; } },
    // BUILD_17 §3: a win with few cards doubles THAT fight's coins (never shards). The factor is read by winFight before Coin Magnet.
    light_hand: {
      modifyFightCoins: (factor, { f }, d) => {
        if (f.played > d.LIGHT_HAND_MAX_CARDS) return factor;
        note(FX.doubleCoins);
        return factor * d.LIGHT_HAND_COIN_FACTOR;
      },
    },
    // BUILD_16 §8: once per run. After every card play the number is checked (onNumberChanged); the first time it is at or below
    // the trigger it snaps to the reset value. Only a card play can trigger it: not damage, not the end of a stage.
    rubber_band: {
      adjusts: true,
      onNumberChanged: ({ f }, d, st) => {
        if (st.used || f.number > d.RUBBER_BAND_TRIGGER) return false;
        st.used = true;
        return adjustNumber(f, d.RUBBER_BAND_RESET, 'rubber_band');
      },
      isUsed: (st) => !!st.used,
    },

    mulligan: { holdFreeze: (v, { f }) => !tut || v, onOpeningHand: ({ f }) => { if (!tut) startMulligan(f); } },
    growth_ring: {
      onBossBeaten: (ctx, d) => { S.maxHealth += d.GROWTH_RING_HP; healBy(d.GROWTH_RING_HP); note(FX.maxHp(d.GROWTH_RING_HP)); return true; },
    },
    minus_mender: {
      onFightStart: ({ f }) => { f.minusPlayed = 0; },
      // each minus card that counts pulses the icon with its running count (paid at the fight end); past the cap there is nothing to earn
      onCardPlayed: ({ f, card }, d) => {
        if (!isMinusNumber(card)) return false;
        const cap = Math.floor(d.MINUS_MENDER_CAP / d.MINUS_MENDER_COIN); // the hard maximum, in minus cards
        const n = (f.minusPlayed || 0) + 1;
        f.minusPlayed = Math.min(n, cap); // add, then clamp
        if (n > cap) return false;
        note(FX.counter(f.minusPlayed, cap));
        return true;
      },
      // paid once per fight, on the base total (the cap); Coin Magnet then applies to that total only
      onFightEnd: (ctx, d) => { if (ctx.f.minusPaid) return 0; ctx.f.minusPaid = true; return relicCoins(ctx, d.name, Math.min(d.MINUS_MENDER_CAP, (ctx.f.minusPlayed || 0) * d.MINUS_MENDER_COIN)); },
    },
    rule_breaker: {
      modifyRestrictionDamage: (v, ctx, d) => { const out = Math.max(1, v - d.RULE_BREAKER_REDUCE); if (out !== v) note(FX.less(v - out)); return out; },
    },
    ice_breaker: {
      modifyFreezeCount: (n, ctx, d) => { const out = Math.min(n, d.ICE_BREAKER_FREEZE); if (out !== n) note(FX.thaw); return out; },
    },
    lantern: { modifyOpeningHand: (n, ctx, d) => { note(FX.cards(d.LANTERN_EXTRA)); return n + d.LANTERN_EXTRA; } },
    fresh_ink: {
      // BUILD_15 §3.5: a bought plus, minus or × card has FRESH_INK_CHANCE to arrive one step stronger (never ÷ or a special, never past the limits).
      modifyPurchasedCard: (res, ctx, d) => {
        const c = res.card;
        if (c.special || !['+', '-', '×'].includes(c.op)) return res;
        if (Math.random() >= d.FRESH_INK_CHANCE || !limitsOk(c.op, c.v + 1)) return res;
        note(FX.ink);
        return { card: restyled(c, c.op, c.v + 1), from: c };
      },
    },
    safety_net: {
      damagePhase: 'cancel',
      modifyDamage: (dmg, ctx, d, st) => {
        if (ctx.source !== 'stage' || st.used) return dmg;
        st.used = true;
        showBanner(C.text.relic.safetyBanner);
        note(FX.safety);
        return 0;
      },
      isUsed: (st) => !!st.used,
    },
    // BUILD_15 §3.7. Once per fight: grey for the rest of the fight it fired in, full colour again in the next.
    patch_job: {
      adjusts: true,
      onFightStart: ({ f }) => { f.patch = { count: 0, done: false, fired: false }; },
      onCardPlayed: ({ f, card }, d) => {
        if (!isPlusNumber(card) || !f.patch || f.patch.done) return false;
        if (++f.patch.count < d.PATCH_JOB_COUNT) return false;
        f.patch.done = true;
        const cut = Math.floor(f.start * d.PATCH_JOB_PERCENT);
        const to = Math.max(1, f.number - cut); // it never wins the fight by itself
        if (f.number <= 1 || to === f.number) return false;
        f.patch.fired = true;
        return adjustNumber(f, to, 'patch_job'); // its own step AFTER the card: the card still shows as the plus card it is
      },
      isUsed: (st, run) => !!(run.fight && !run.fight.over && run.fight.patch && run.fight.patch.fired),
    },
    sharpening_stone: {
      onGain: ({ next }, d, st) => openStonePicker((chosen) => {
        st.used = true;
        renderRelicBar();
        if (chosen) relicFired('sharpening_stone', FX.stone);
        next();
      }),
      isUsed: (st) => !!st.used,
    },

    yin_yang: {
      damagePhase: 'increase',
      modifyDamage: (dmg, ctx, d) => { const out = Math.ceil(dmg * (1 + d.YIN_YANG_DAMAGE)); if (out !== dmg) note(FX.more(pct(d.YIN_YANG_DAMAGE))); return out; },
      modifyStartNumber: (f, ctx, d) => { note(FX.number(pct(d.YIN_YANG_DISCOUNT))); return f * (1 - d.YIN_YANG_DISCOUNT); },
    },
    negative_space: {
      allowOffer: (ok, { op }) => ok && op !== '+',
      modifyOffer: (card, ctx, d) => {
        if (!isMinusNumber(card) || card.special) return card;
        const v = Math.max(halfUp(card.v * (1 + d.NEGATIVE_SPACE_MINUS)), card.v + 1);
        note(FX.more(pct(d.NEGATIVE_SPACE_MINUS)));
        return restyled(card, '-', v);
      },
    },
    // BUILD_33 B1: Glass Cannon (max HP now; the card values come from shownCard / handMods)
    glass_cannon: {
      onGain: ({ next }, d, st) => { const to = Math.floor(S.maxHealth * (1 - d.GLASS_CANNON_HP)); st.cut = S.maxHealth - to; S.maxHealth = to; S.health = Math.min(S.health, S.maxHealth); renderHud(); next(); },
      onRemove: (d, st) => { S.maxHealth += st.cut || 0; renderHud(); },
    },
    coin_collector: {},   // read by magnet() (the coin bonus) and reroll() (no paid rerolls)
    // Deep Deck: slots now (slotCap() raises the cap), a smaller opening hand (never under DEEP_DECK_MIN_HAND)
    deep_deck: {
      onGain: ({ next }, d) => { S.slots += d.DEEP_DECK_SLOTS; next(); },
      onRemove: (d) => { S.slots = Math.max(S.deck.length, S.slots - d.DEEP_DECK_SLOTS); },
      modifyHandSize: (n, ctx, d) => (n <= d.DEEP_DECK_MIN_HAND ? n : Math.max(d.DEEP_DECK_MIN_HAND, n - d.DEEP_DECK_HAND)),
    },
    steady_hand: {},      // read by handMods(): every fight starts with the bonus armed (f.steady); the first plus or minus card played uses it
    shard_magnet: {
      priceRelic: true,
      modifyShardsEarned: (n, ctx, d) => { const out = n * d.SHARD_MAGNET_SHARDS; if (out !== n) note(FX.shards(out - n)); return out; },
      priceDelta: (d) => d.SHARD_MAGNET_PRICE,
      onShopShown: () => FX.pricier,
    },
  };

  // ---------- Number integrity (BUILD_16 §7) ----------
  // The reported bug: a +20 card seemed to act as -20. Cause: Patch Job moved the number after the card landed and rewrote the card's
  // own animation (step.to), so the number rolled DOWN under a plus card. Now: the card has its one function (effective: what the face
  // shows is what is applied), every relic change to the number is a separate, logged step (adjustNumber), and EVERY play is checked:
  //   number after the card == the independent oracle (before + shown value, or the matching rule for × and ÷)
  //   the extras chain from there (each one starts where the last ended, each from a relic that is allowed to adjust)
  //   the card itself did not change (value, sign, rarity), the card in the hand showed the value that was applied,
  //   no relic handler ran twice in one play.
  let godOn = false; // BUILD_20: dev tools is locked until unlocked (see the dev tools section near the end)
  const devMode = () => !!(godOn || (C.debug && C.debug.devMode));
  const ORACLE = { '+': (n, v) => n + v, '-': (n, v) => n - v, '×': (n, v) => n * v, '÷': (n, v) => n / v };
  function startPlay(f, card, eff) {
    const el = $('hand').querySelector(`[data-id="${card.id}"]`);
    curPlay = {
      n: S.playLog.length + 1, stage: S.stage, phase: f.phase, id: card.id,
      shown: cardLabel(eff), dom: el ? el.dataset.label : null, // what the card says, and what the card in the hand says right now
      op: eff.op, v: eff.v, doubled: eff.v !== card.v, armed: !!f.double, domDoubled: el ? !!el.querySelector('.dbl-tag') : null, handHtml: el ? el.parentElement.className : null,
      before: f.number, afterCard: null, after: null,
      snap: { op: card.op, v: card.v, rarity: card.rarity, special: card.special || null },
      extras: [], touched: [], hooks: [], ok: true, problems: [],
    };
    return curPlay;
  }
  function endPlay(f, p, card) {
    curPlay = null;
    p.after = f.number;
    const bad = p.problems;
    const want = ORACLE[p.op](p.before, p.v);
    if (p.afterCard !== want) bad.push(`card gave ${p.afterCard}, expected ${want}`);
    let cur = p.afterCard;
    for (const x of p.extras) {
      if (x.from !== cur) bad.push(`${x.relic} started at ${x.from}, not ${cur}`);
      if (!(RELIC_BEHAVIOUR[x.relic] && RELIC_BEHAVIOUR[x.relic].adjusts)) bad.push(`${x.relic} is not allowed to change the number`);
      cur = x.to;
    }
    if (p.after !== cur) bad.push(`number is ${p.after}, expected ${cur} after the card and its listed extras`);
    if (p.dom != null && p.dom !== p.shown) bad.push(`card face said ${p.dom}, applied ${p.shown}`);
    if (card.op !== p.snap.op || card.v !== p.snap.v || card.rarity !== p.snap.rarity || (card.special || null) !== p.snap.special) bad.push('the played card was changed');
    const seen = new Set();
    for (const h of p.hooks) { if (seen.has(h)) bad.push(`${h} ran twice in one play`); seen.add(h); }
    p.ok = !bad.length;
    S.playLog.push(p);
    if (!p.ok) integrityFailure(p);
    renderPlayLog();
  }
  function integrityFailure(p) {
    S.integrityFailures.push(p);
    console.error('NUMBER CHECK FAILED', JSON.parse(JSON.stringify(p)));
    if (!devMode()) return;
    let el = $('devWarn');
    if (!el) {
      el = document.createElement('div');
      el.id = 'devWarn';
      el.className = 'dev-warn';
      Stage.el.appendChild(el);
    }
    el.textContent = `${C.text.relic.check.failed}: play #${p.n}, card ${p.shown}, ${p.before} to ${p.after}. ${p.problems.join('; ')}`;
    el.classList.remove('hidden');
  }
  // One line per play: the card, the number before and after, every extra step, and every relic that touched it.
  function playLine(p) {
    const f = fmt;
    const extras = p.extras.map((x) => ` | ${RELIC[x.relic].name} ${f(x.from)} → ${f(x.to)}`).join('');
    const names = [...new Set(p.touched.map((t) => RELIC[t.id].name))];
    return `#${p.n} stage ${p.stage}  card ${p.shown}${p.doubled ? ' (doubled)' : ''}  ${f(p.before)} → ${f(p.afterCard)}${extras}  = ${f(p.after)}${names.length ? '  [' + names.join(', ') + ']' : ''}${p.ok ? '' : '  FAILED: ' + p.problems.join('; ')}`;
  }
  const playLogOn = () => devMode() && (S && S.playPanel != null ? S.playPanel : !!C.debug.PLAY_LOG_PANEL_ON);
  function renderPlayLog() {
    let el = $('playLog');
    if (!playLogOn()) { if (el) el.classList.add('hidden'); return; }
    if (!el) {
      el = document.createElement('pre');
      el.id = 'playLog';
      el.className = 'play-log';
      Stage.el.appendChild(el);
    }
    const X = C.text.relic.check;
    el.classList.remove('hidden');
    const last = S.playLog.slice(-C.debug.PLAY_LOG_LINES);
    el.textContent = `${X.title} (${S.playLog.length})\n` + (last.length ? last.map(playLine).join('\n') : X.empty);
  }

  // Offers (BUILD_15 §3.9): every card the game offers goes through here, so a card is as good as it looks.
  const offerAllowed = (op) => pipe('allowOffer', true, { op, quiet: true });
  const opOfString = (str) => { const ch = String(str).trim()[0]; return OP_ALIASES[ch] || ch; };
  const offerParse = (str) => pipe('modifyOffer', parseCard(str));

  // ---------- State ----------
  let S = null;

  function newRun(opts = {}) {
    // BUILD_13 §3.3: perks first, then the starter deck, then the Pocket Card (which gets its own slot and a reveal).
    const tough = perkNum('toughStart');
    const pocket = perkValue('pocketCard');
    const deck = makeStarterDeck();
    let pocketCard = null;
    if (pocket) {
      pocketCard = parseCard(rewardCardString(pocket.rarities[randInt(0, pocket.rarities.length - 1)]));
      pocketCard.pocket = true;
      deck.push(pocketCard);
    }
    S = {
      runId: Date.now() + '-' + Math.random().toString(36).slice(2, 8), // guards the shard payout (BUILD_13 §2.2)
      planSeed: Math.floor(Math.random() * 4294967296), // BUILD_23 E: the stage plan and the stage numbers are rolled from this (see mixSeed)
      stage: 1,
      health: C.player.startHealth + tough, // every run starts at full max HP
      maxHealth: C.player.maxHealth + tough,
      coins: C.player.startCoins + perkNum('pocketChange'),
      magnet: perkNum('coinMagnet'),        // Coin Magnet: % added to coin rewards
      haggler: perkNum('haggler'),          // BUILD_33 C: Haggler: % off every shop price (it adds to Bargain Bin and Shard Magnet)
      bossBounty: perkNum('bossBounty'),    // BUILD_33 C: Boss Bounty: % more coins or HP on the boss offer
      windLevel: perkNum('secondWind'),     // Second Wind: % of max HP to revive with (0 = not owned)
      windUsed: false,
      freeRerolls: perkNum('freeRerolls'),  // shop rerolls that cost nothing, for the whole run
      freeRerollsStart: perkNum('freeRerolls'),
      perks: Object.fromEntries(MT.PERKS.map((p) => [p.id, perkLevel(p.id)])), perkFires: {}, // the perk levels this run started with (the HUD icons), and how often each fired
      pocketCard,
      shardsEarned: { stages: 0, boss: 0 }, shardsPaid: false,
      relics: [], relicState: {}, pendingExtra: [], bossOffer: false, // relics and what they owe the next finish screen (BUILD_15)
      playLog: [], firedLog: [], firedCount: 0, integrityFailures: [], playPanel: null, // BUILD_16: the number check's log, the relicFired log
      score: 0,
      mult: C.scoring.CHAIN_START, // chain multiplier (carries between fights)
      pity: { bigMinus: 0, power: 0, plus: 0 }, // per-slot rare-chance pity (config shop.PITY)
      specialPity: 0,              // shop special-card chance bonus (slot 5)
      shopsNoSpecial: 0,           // shop visits in a row that showed no special (BUILD_18 §1.6)
      stageGold: 0,                // coins from Gold cards this stage (all boss phases)
      coinsPending: 0,             // coins earned but still flying to the counter
      slots: C.player.startSlots + perkNum('extraSlot') + (pocketCard ? MT.POCKET_CARD_SLOT : 0), // free slots; the shop's slot price counts only bought ones
      slotsBought: 0,
      deck,
      targets: {}, // stage -> target, generated in stage order as you reach it (the run is endless)
      targetsDone: 0, // the last stage whose number is decided
      lastNormal: 0,  // the last normal fight or restriction level's number (the chain in BUILD_12 §2)
      fight: null,
      shop: null,
      selectedId: null,
      locked: false,
      stats: { wins: 0, fails: 0, bestChain: 0, chain: 0, bestCard: null, cardsPlayed: 0 },
      runRecord: { v: 1, stages: [] }, // BUILD_25 D2: what happened in every stage, sent with the score and checked by the server
      results: {}, // stage -> ["win" | "fail"], one per fight (a boss has two)
      plan: {}, planned: 0, // the stage plan, built as the run reaches each stage
      bossStage: {}, bossesSeen: 0, // boss number -> its stage; bosses met so far (BUILD_14 §5)
      afterBoss: false, baseline: null, // the difficulty sawtooth (BUILD_14 §6)
      counts: { stagesWon: 0, bossesBeaten: 0 }, // for the run summary card
      bags: { rule: [], lastRule: null, lastRoom: null }, // BUILD_23 A7: shuffle-bag state
      lastPlanned: { sinceEvent: 99, normalRun: 0, nextBoss: C.schedule.BOSS_FIRST, bossCount: 0, shop: 0, question: -99, cooldown: 0, lastRestrict: 0, nextGap: randInt(C.restrict.GAP_MIN, C.restrict.GAP_MAX) },
      restrictOverride: null, // dev tools: the rule for the next fight (see godRestrict)
      bossRows: [], runEnd: false, room: null, bossBank: 0, bossPart1: null, endBank: 0, endBonus: null, // boss-part payouts this level; a lost boss ends the run
      paused: false,
      shopTourDone: !opts.replayTutorial && flagSeen(MT.FLAGS.shopTour), // the shop walkthrough shows once, ever (BUILD_14 §3)
      surrenderTipDone: !opts.replayTutorial && flagSeen(MT.FLAGS.surrenderTip), // explained once, ever
      removals: 0,
      ended: false,
      time: { ms: 0, since: null }, // run clock; only runs while not paused
    };
    hideAll();
    renderHud();
    setMult(S.mult);
    const begin = () => {
      hideAll();
      clockStart(); // (the stage is saved with the clock already running)
      enterStage(S.stage);
      ['toughStart', 'pocketChange', 'extraSlot', 'pocketCard', 'heirloom'].forEach(perkFired);
      if (opts.replayTutorial === true || !flagSeen(MT.FLAGS.tutorial)) { // BUILD_33 D: forced until it has been finished once; Replay (Settings) is never forced
        startTutorial({ forced: opts.replayTutorial !== true });
      }
    };
    const heirloom = () => { hideAll(); heirloomPick(begin); }; // run start order: perks, deck, Pocket Card reveal, Heirloom pick, stage 1 (BUILD_15 Part C)
    if (pocketCard) showPocketReveal(pocketCard, heirloom);
    else heirloom();
  }
  // BUILD_14 §6: the number a stage has, decided once, in stage order, however stages are reached. A sawtooth:
  //  - inside a climb (between two bosses) every normal fight or restriction level is at least FIGHT_MIN_STEP above the last;
  //  - the first one after a boss dips POST_BOSS_DIP below the last normal fight before that boss, but is still above
  //    the first one after the boss before (the rising baseline).
  // Bosses, shops and question rooms are outside the chain: a question room keeps the value a normal fight would have
  // there (a bonus fight scales it), without moving the chain. Boss 2 is BOSS2_SCALE × boss 1.
  function targetFor(stage) {
    const step = C.targets.FIGHT_MIN_STEP;
    while (S.targetsDone < stage) {
      const k = ++S.targetsDone;
      withSeed(mixSeed((S.planSeed || 0) + 7919, k), () => {
        const t = typeOf(k);
        if (t === 'fight' || t === 'restrict') {
          let v = Math.max(genTarget(k), S.lastNormal + step);
          if (S.afterBoss && S.lastNormal > 0) {
            const [lo, hi] = C.targets.POST_BOSS_DIP;
            const min = Math.ceil(S.lastNormal * (1 - hi));
            const max = Math.floor(S.lastNormal * (1 - lo));
            v = max >= min ? randInt(min, max) : Math.round(S.lastNormal * (1 - (lo + hi) / 2));
            if (S.baseline != null) v = Math.max(v, S.baseline + step);
            S.baseline = v;
          } else if (S.baseline == null) S.baseline = v;
          S.afterBoss = false;
          S.targets[k] = v;
          S.lastNormal = v;
        } else if (t === 'boss') {
          const first = S.targets[S.bossStage[1]];
          S.targets[k] = bossNumber(k) === 2 && first ? Math.round(first * C.boss.BOSS2_SCALE) : genTarget(k);
          S.afterBoss = true;
        } else {
          S.targets[k] = Math.max(genTarget(k), S.lastNormal + step);
        }
      });
    }
    return S.targets[stage];
  }

  // ---------- Fight ----------
  let fightSeq = 0;
  // Card limit's ladder (BUILD_18 §3.2): fixed by stage band, no per-fight calculation
  const cardLimitFor = (stage) => { let n = C.restrict.CARD_LIMIT_LADDER[0].cards; for (const r of C.restrict.CARD_LIMIT_LADDER) if (stage >= r.from) n = r.cards; return n; };
  const limited = (f) => !!f && f.restrict === 'cardLimit';
  // phase: which boss number this is (1 of 2, 2 of 2). Earlier phases are a fraction of the
  // final number: with 2 phases, the first is half the second.
  // phase: the boss part (1 or 2), or 1 for every other fight. Each boss part is a fresh fight:
  // the whole owned deck reshuffled, a new hand, and every special and Add card reset. HP and
  // the level carry on from part 1 (BUILD_07 §A3).
  function startFight(phase = 1, opts = {}) {
    const boss = isBoss(S.stage);
    const phases = phasesFor(S.stage);
    const final = targetFor(S.stage);
    // Part 2 = part 1 × PART2_SCALE (BUILD_10 §6). A bonus fight is BONUS_FIGHT_SCALE × that stage's normal number (BUILD_11 §7.2).
    const n = boss ? Math.round(final * Math.pow(C.boss.PART2_SCALE, phase - 1)) : opts.bonus ? Math.round(final * C.bonus.FIGHT_SCALE) : final; // the normal number; relics discount it below
    // A restriction level is a normal fight with one rule (BUILD_09 §8). Rooms and bosses have none.
    const restrict = S.restrictOverride || (!boss && !opts.bonus && typeOf(S.stage) === 'restrict' ? planAt(S.stage).rule : null);
    S.restrictOverride = null;
    if (S.fight) clearFightState(S.fight); // nothing temporary carries into the next fight (BUILD_14 §2)
    if (boss && phase === 1) S.bossesSeen++;
    S.fight = {
      restrict,
      restrictHit: false, // the level's rule cost health this fight (BUILD_31: only the small "rule cost" line on the ZERO popup uses it; a surviving win is always a win)
      frozen: new Set(),
      start: n,
      number: n,
      draw: shuffle(S.deck.slice()),
      hand: [],
      history: [],
      over: false,
      dealt: new Set(),
      phase,
      phases,
      handSize: pipe('modifyHandSize', C.player.HAND_START, { quiet: true }), // refill target (never above HAND_MAX); BUILD_33: Deep Deck makes it smaller for the whole fight
      normalStart: n, // before relic discounts
      boost: 1,     // product of every ×N played this fight
      double: false, // a Double card is waiting for the next number card
      flipping: null, // id of a Flip card waiting for its target
      logShown: 0,  // moves-log lines already on screen (new ones slide in)
      divPity: 0,   // division draw pity (resets each fight)
      srPity: 0,    // special/rare draw pity (resets each fight)
      bonus: !!opts.bonus,
      id: ++fightSeq,
      belowHit: false, // Stay positive: the one hit of this fight
      limit: restrict === 'cardLimit' ? cardLimitFor(S.stage) : 0, // Card limit: how many cards may be played
      played: 0,    // cards played this fight (BUILD_17 §3: Light Hand)
      steady: owns('steady_hand'), // BUILD_33: Steady Hand is armed until the first plus or minus card is played
    };
    S.selectedId = null;
    S.locked = false;
    closeRoom(); // a fight always starts on the arena, not in a room
    $('mullBar').classList.add('hidden'); // a Mulligan left open by the last fight (a quit, a resume) never carries over
    $('hand').classList.remove('mull-mode');
    $("enemy").classList.toggle("boss", boss);
    document.body.classList.toggle("boss-fight", boss);
    if (phase === 1) { S.stageGold = 0; S.bossPart1 = null; }
    $("enemyLabel").textContent = boss ? (phases > 1 ? `BOSS · PART ${phase} OF ${phases}` : 'BOSS') : opts.bonus ? C.text.bonus.label : 'TARGET';
    renderPhaseDots();
    if (boss) Sound.play("boss");
    if (boss && phase === 1 && phases > 1) showBossNote(); // BUILD_34 B3
    dealOpeningHand(S.fight);
    if (S.stage === 1) tuneFirstTarget();
    // Relic discounts on the start number (BUILD_15 §3.2); part 2's preview shows its own discounted number.
    const f0 = S.fight;
    f0.normalStart = f0.number;
    f0.start = f0.number = startNumber(f0.number, { commit: true, f: f0 });
    f0.nextStart = boss && phase < phases ? startNumber(Math.round(final * Math.pow(C.boss.PART2_SCALE, phase)), { f: f0 }) : null;
    renderBossPreview();
    renderFight(true);
    renderHud();
    setMult(S.mult);
    updateSurrender();
    if (!opts.bonus) beginFight(S.fight); // a bonus fight begins when Fight is pressed
    hintsForFight(S.fight);
  }
  // The start of a fight: the per-fight relic hooks, then the opening-hand hooks (Mulligan). Warm Hearth heals here.
  function beginFight(f) {
    emit('onFightStart', { f });
    emit('onOpeningHand', { f });
    renderHud();
    updateSkip(); // Express Ticket: the Skip button waits while a Mulligan is open
  }

  // The end of a fight (and the start of the next): Double, a Flip in progress, frozen cards and the × boost are all
  // gone. Flipped signs live only on the hand's copy of a card, so the deck never changed (see doFlip).
  function clearFightState(f) {
    f.double = false;
    f.flipping = null;
    f.flipBusy = false;
    f.frozen = new Set();
    f.boost = 1;
    f.steady = false;
  }

  // Fight multiplier = chain × every ×N played this fight. Only exists during a fight.
  const fightMult = (f) => round2(S.mult * f.boost);

  // Apply a legal card to the fight: number, ×N boost and the moves log. The card must
  // already be out of the hand / draw pile.
  function applyCard(f, card, value) {
    const from = f.number;
    f.number = value;
    let boost = null;
    if (card.op === '×') {
      const before = fightMult(f);
      f.boost *= card.v;
      boost = { from: before, to: fightMult(f) };
    }
    f.history.push({ from, card, to: value, boost });
    return { from, to: value, boost };
  }

  function refill() {
    const f = S.fight;
    const cap = Math.min(f.handSize, C.player.HAND_MAX); // past the cap, cards stay in the deck
    while (f.hand.length < cap && f.draw.length) {
      const c = drawCard(f);
      f.hand.push(c);
      f.dealt.add(c.id);
    }
    freezeHand();
  }

  // Frozen cards (BUILD_09 §8.5): after every play, the previous freeze is cleared and two random
  // cards are frozen, always leaving at least FREEZE_MIN_PLAYABLE playable. Only the frozen rule uses it.
  function freezeHand() {
    const f = S.fight;
    if (!f) return;
    f.frozen = new Set();
    if (f.restrict !== 'frozen' || f.holdFreeze) return;
    const n = Math.min(pipe('modifyFreezeCount', C.restrict.FREEZE_COUNT, { f }), f.hand.length - C.restrict.FREEZE_MIN_PLAYABLE);
    if (n <= 0) { f.lastFrozen = null; return; }
    // A fresh random draw every time (BUILD_11 §3.4). With 4 or more cards the new pair is never the last pair.
    const last = f.lastFrozen;
    let pick;
    for (let t = 0; t < 40; t++) {
      pick = shuffle(f.hand.slice()).slice(0, n);
      const same = last && f.hand.length >= 4 && pick.length === last.length && pick.every((c) => last.includes(c.id));
      if (!same) break;
    }
    pick.forEach((c) => f.frozen.add(c.id));
    f.lastFrozen = pick.map((c) => c.id);
  }

  // The one place an opening hand is dealt (BUILD_10 §4): every fight (every stage, both boss parts,
  // bonus fights, restriction levels) starts through startFight, which calls this.
  function dealOpeningHand(f) {
    const size = f.handSize;
    f.holdFreeze = !!pipe('holdFreeze', false, { f }); // Mulligan: frozen cards start only after it is done
    f.handSize = Math.min(C.player.HAND_MAX, pipe('modifyOpeningHand', size, { f })); // Lantern: one extra card in the opening hand only
    // (openingHandSize(f) below reads the same rule, for Recycle)
    refill();
    f.handSize = size;
    capOpeningHand(f);
    guaranteeStarterPlus(f);
    freezeHand();
  }
  // Stage 1 (BUILD_12 §3): both starter plus cards are in the opening hand; the rest of the hand stays random.
  // A plus card is neither a special nor a division, so the opening cap still holds.
  function guaranteeStarterPlus(f) {
    if (!(S.stage === 1 && f.phase === 1 && !f.bonus && C.starter.STARTER_GUARANTEE_PLUS_STAGE1)) return;
    const plus = S.deck.filter((c) => !c.special && c.op === '+' && !c.pocket);
    for (const p of plus) {
      if (f.hand.includes(p)) continue;
      const at = f.draw.indexOf(p);
      const swap = f.hand.map((c, i) => i).filter((i) => !plus.includes(f.hand[i]));
      if (at < 0 || !swap.length) continue;
      const i = swap[randInt(0, swap.length - 1)];
      const out = f.hand[i];
      f.draw.splice(at, 1);
      f.hand[i] = p;
      f.dealt.add(p.id);
      f.draw.push(out);
    }
    shuffle(f.draw);
  }

  // BUILD_09 §7: the opening hand of a fight has at most HAND_MAX_SPECIAL_OPEN specials and
  // HAND_MAX_DIVISION_OPEN ÷ cards. Extras go back to the pile, and each is swapped for a plain
  // card from the pile. Replacements are not draws, so the pity counters don't move.
  function capOpeningHand(f) {
    const P = C.player;
    const bad = [];
    let sp = 0;
    let dv = 0;
    for (const c of f.hand) {
      if (c.special) { if (++sp > P.HAND_MAX_SPECIAL_OPEN) bad.push(c); }
      else if (c.op === '÷') { if (++dv > P.HAND_MAX_DIVISION_OPEN) bad.push(c); }
    }
    if (!bad.length) return;
    for (const c of bad) {
      const j = f.draw.findIndex((x) => !x.special && x.op !== '÷');
      if (j < 0) break; // no plain card left: keep the hand as dealt
      const i = f.hand.indexOf(c);
      const [rep] = f.draw.splice(j, 1);
      f.hand[i] = rep;
      f.dealt.add(rep.id);
      f.draw.push(c);
    }
    shuffle(f.draw);
  }

  function leftoverCount() {
    const f = S.fight;
    return C.scoring.leftoverCounts === 'hand' ? f.hand.length : f.hand.length + f.draw.length;
  }

  // Can this card be played right now? (Used to spot a stuck hand.)
  function canPlay(f, c) {
    if (f.frozen && f.frozen.has(c.id)) return false; // frozen cards can't be played (BUILD_09 §8.5)
    if (c.special === 'flip') return !f.double && f.hand.some(isFlippable);
    if (c.special === 'double') return !f.double && f.hand.some((x) => x !== c && isDoublable(x));
    if (c.special === 'add') return !f.double && f.hand.length < C.player.HAND_MAX;
    if (c.special === 'recycle') return !f.double;
    return tryApply(f.number, effective(f, c)).ok;
  }
  const isFlippable = (c) => !c.special && (c.op === '+' || c.op === '-');
  // Double only ever doubles a plain number card: + − × ÷ (not Gold, Flip, Add or another Double).
  const isDoublable = (c) => !c.special;
  // With Double waiting, the next number card counts double (×2 → ×4, ÷3 → ÷6).
  // BUILD_16 §7: THE one place a card's played value comes from. The face of a card in the hand (cardEl) and playCard both use it,
  // so what a card shows is what it does: no second calculation, no cached sign.
  // BUILD_33: Glass Cannon (+20%, rounded up) and Steady Hand (the first one counts double) change plus and minus cards only (never Gold, × or ÷). They are applied here,
  // so a card's face in the hand, the play itself, Surrender and the run record all read the same value. No value goes past CR.PLAY_VALUE_CAP (what the run check accepts).
  const plainPM = (c) => !c.special && (c.op === '+' || c.op === '-');
  const handMods = (f) => ({ glass: owns('glass_cannon') ? RELIC.glass_cannon.GLASS_CANNON_HIT : 0, steady: f && f.steady && !f.over && owns('steady_hand') ? RELIC.steady_hand.STEADY_HAND_FACTOR : 1 });
  function valueInfo(c, doubled, gold = false, m = null) {
    let v = c.v, k = 1;
    if (m && m.glass && plainPM(c)) v = Math.ceil(v * (1 + m.glass) - 1e-9);
    if (doubled && (isDoublable(c) || (gold && c.special === 'gold'))) k *= 2;
    if (m && m.steady > 1 && plainPM(c)) k *= m.steady;
    return { v: Math.min(CR.PLAY_VALUE_CAP, v * k), doubled: k > 1 };
  }
  const shownCard = (c, doubled, gold = false, m = null) => { const v = valueInfo(c, doubled, gold, m).v; return v === c.v ? c : { ...c, v }; };
  const effective = (f, c) => shownCard(c, f.double || limited(f), limited(f), handMods(f)); // a Card limit level doubles every number card, Gold too

  // A card that can't be played right now: it wobbles, a calm label explains, it stays in hand.
  function refuse(id, text) {
    Sound.play('error');
    popup(text);
    shakeCard(id);
    return false;
  }

  // Attempt to play a card. Returns true if it was played (or, for Flip, picked up).
  function playCard(id) {
    const f = S.fight;
    if (!f || f.over || S.locked || S.paused || f.flipping) return false;
    const idx = f.hand.findIndex((c) => c.id === id);
    if (idx < 0) return false;
    if (f.frozen.has(id)) { shakeCard(id); return false; } // frozen: it snaps back (BUILD_09 §8.5)
    const card = f.hand[idx];
    if (card.special === 'flip') return startFlip(card);
    if (card.special === 'double') { buzz('play'); return playDouble(card); }
    if (card.special === 'add') { buzz('play'); return playAdd(card); }
    if (card.special === 'recycle') { buzz('play'); return playRecycle(card); }
    const eff = effective(f, card);
    const res = tryApply(f.number, eff);
    if (!res.ok) return refuse(id, res.reason); // with Double waiting, it stays waiting

    // Where the card is on screen right now (mid-drag, or still in the hand).
    const fromEl = $('hand').querySelector(`[data-id="${id}"]`);
    const fromRect = fromEl ? fromEl.stageRect() : null;

    tutorialPlayed();
    Sound.play('card');
    buzz('play');
    f.hand.splice(idx, 1);
    f.played++; S.stats.cardsPlayed = (S.stats.cardsPlayed || 0) + 1; // BUILD_28 C1: every card played, whatever kind
    const play = startPlay(f, card, eff);
    const step = applyCard(f, eff, res.value);
    play.afterCard = f.number;
    { const rec = curRec(); if (rec) rec.plays.push([eff.op, eff.v, card.special === 'gold' ? 1 : 0, step.from, f.number]); } // BUILD_25 D2
    { // BUILD_24 B2: the best card of the run = the play that took the most off the number (toward zero)
      const took = Math.abs(step.from) - Math.abs(f.number);
      if (took > 0 && (!S.stats.bestCard || took > S.stats.bestCard.took)) S.stats.bestCard = { took, label: cardLabel(card), rarity: card.rarity };
    }
    const line = f.history[f.history.length - 1];
    // The relics get a FROZEN copy of the card: none can change what was played (BUILD_16 §7).
    emit('onCardPlayed', { f, card: Object.freeze({ ...card }), eff: Object.freeze({ ...eff }), step }); // Minus Mender, Division Dividend, Patch Job
    emit('onNumberChanged', { f }); // Rubber Band
    if (f.double) {
      line.doubled = card; // "20 −12 (−6 doubled) = 8"
      f.double = false;
    } else if (limited(f)) line.doubled = card;
    if (f.steady && plainPM(card)) { f.steady = false; relicFired('steady_hand', FX.steady); } // BUILD_33: the bonus is spent on the first plus or minus card (a × card, a ÷ card or a special card does not use it)
    // Gold: landing exactly on 0 pays the amount it took off (doubled if Double was waiting).
    let gold = 0;
    if (card.special === 'gold' && f.number === 0) {
      gold = MT.COIN_MAGNET_ON_GOLD ? magnet(eff.v) : eff.v;
      line.gold = gold;
      S.coins += gold;
      S.coinsPending += gold;
      S.stageGold += gold;
    }
    S.selectedId = null;

    if (f.number === 0) {
      endPlay(f, play, card);
      renderFight(false, true);
      impact(step.from, 0, eff, fromRect, step.boost);
      if (gold) setTimeout(() => flyCoins($('enemyNum'), gold), T.FAST + 60);
      winFight();
      return true;
    }

    // Multiples of 5 (BUILD_09 §8.4): the move stands, but landing on one costs damage.
    const hit = landingHit(f, line);
    refill();
    endPlay(f, play, card); // the number check and the play log
    renderFight(false, true);
    impact(step.from, step.to, eff, fromRect, step.boost); // the card's own step: it lands where the card says
    rollExtras(play.extras);                               // then each relic step, as its own step
    if (hit) return restrictHitFx(f, hit);
    afterPlay();
    return true;
  }
  // Relic steps that follow a card (Patch Job, Rubber Band) roll the number after the card has landed, each with its own label,
  // so a plus card never looks like it subtracted (BUILD_16 §7). A newer play or a new fight cancels them (fxToken).
  function rollExtras(extras) {
    if (!extras.length) return;
    const token = fxToken;
    const numEl = $('enemyNum');
    let at = (REDUCED_MOTION ? 0 : T.FAST + T.BASE) + 120;
    for (const x of extras) {
      setTimeout(() => {
        if (token !== fxToken || !S || !S.fight) return;
        const c = centerOf(numEl);
        floatText(`${RELIC[x.relic].name} ${C.text.relic.adjustLog[x.relic](x.from, x.to)}`, c.x, c.r.top + 10, CR.FIRE_LABEL_COLOR, 'float-label float-small');
        if (REDUCED_MOTION) return setNumber(x.to);
        restartAnim(numEl, 'punch');
        const start = performance.now();
        const roll = (now) => {
          if (token !== fxToken) return;
          const t = Math.min(1, (now - start) / T.BASE);
          setNumber(t < 1 ? Math.round(x.from + (x.to - x.from) * (1 - Math.pow(1 - t, 3))) : x.to);
          if (t < 1) requestAnimationFrame(roll);
        };
        requestAnimationFrame(roll);
      }, at);
      at += (REDUCED_MOTION ? 0 : T.BASE) + 160;
    }
  }
  // BUILD_23 A4: a rule's damage comes from its ladder in config (RULE_DAMAGE), by stage. Everything that shows a number (banner, log) uses this.
  function ruleDamage(rule, stage = S ? S.stage : 1) {
    const ladder = C.restrict.RULE_DAMAGE[rule];
    if (!ladder) return 0;
    let hp = ladder[0].hp;
    for (const e of ladder) if (stage >= e.from) hp = e.hp;
    return hp;
  }
  // The damage for a multiple-of-5 landing: from the ladder (BUILD_11 §3.1, BUILD_23 A4).
  function restrictDamage(f, line, base = ruleDamage('multiples5'), why = C.restrict.TEXT.logHit) {
    // Rule Breaker lowers it, then the damage rules apply (Thick Skin, Yin and Yang); a restriction hit never uses Safety Net.
    const dmg = relicDamage(pipe('modifyRestrictionDamage', base, { f, rule: f.restrict }), { source: 'restrict', f });
    f.restrictHit = true;
    line.restrictDmg = dmg;
    line.restrictWhy = why;
    S.health = Math.max(0, S.health - dmg);
    if (dmg > 0) buzz('damage');
    return dmg;
  }
  // BUILD_28 A1: the damage a play's landing costs under the level's rule: Multiples of 5 (every landing on one), Stay positive (the first play below 0, once per fight; the start number does not count).
  // ONE place, used by playCard and by every card Surrender plays out, so the rules apply the same way on both.
  function landingHit(f, line) {
    if (f.restrict === 'multiples5' && f.number % 5 === 0) return restrictDamage(f, line);
    if (f.restrict === 'stayPositive' && !f.belowHit && f.number < 0) {
      f.belowHit = true;
      return restrictDamage(f, line, ruleDamage('stayPositive'), C.restrict.TEXT.logBelow);
    }
    return 0;
  }
  // BUILD_27 A1: the Stay positive penalty for a fight that ends with the number below 0 and no penalty taken yet (Surrender plays its cards without the per-play check).
  function belowPenalty(f) {
    if (f.restrict !== 'stayPositive' || f.belowHit || !(f.number < 0)) return 0;
    f.belowHit = true;
    return restrictDamage(f, {}, ruleDamage('stayPositive'), C.restrict.TEXT.logBelow);
  }
  // The hit shows once the card has landed: the number flashes, the health bar takes the damage,
  // and the fight goes on (or the run ends at 0 HP).
  function restrictHitFx(f, dmg) {
    S.locked = true;
    restartAnim($('enemyNum'), 'hit-flash');
    setTimeout(() => {
      if (S.fight !== f || f.over) return;
      const bar = $('healthFill').parentElement;
      setHealthDisplay(S.health);
      renderHud();
      restartAnim(bar, 'hurt');
      Sound.play('hurt');
      const c = centerOf(bar);
      floatText('-' + dmg, c.x, c.r.bottom + 18, COLOR.bad, 'float-label float-dmg');
      const carryOn = () => {
        S.locked = false;
        afterPlay();
      };
      if (S.health > 0) return carryOn();
      if (secondWind(carryOn)) return; // the fight goes on
      f.over = true;
      addResult(false);
      endTutorial();
      updateSurrender();
      setTimeout(showEnd, C.timing.resultDelayMs);
    }, T.FAST);
    return true;
  }
  // After any play that didn't win: out of cards, or nothing in hand can be played.
  function afterPlay() {
    const f = S.fight;
    if (limited(f) && f.played >= f.limit && !f.over) { renderCardLimit(f); failFight(C.restrict.TEXT.limitUsed); }
    else if (f.hand.length === 0) failFight(C.text.outOfCards);
    else if (!f.hand.some((c) => canPlay(f, c))) failFight(C.text.noMoves);
    updateSurrender();
  }

  // ---------- Special cards ----------
  // Double: the number doesn't change; the next number card played counts double.
  function playDouble(card) {
    const f = S.fight;
    if (f.double) return refuse(card.id, C.text.doubleWaiting);
    const fromEl = $('hand').querySelector(`[data-id="${card.id}"]`);
    const fromRect = fromEl ? fromEl.stageRect() : null;
    Sound.play('card');
    f.hand = f.hand.filter((c) => c !== card);
    f.played++; S.stats.cardsPlayed = (S.stats.cardsPlayed || 0) + 1; // BUILD_28 C1: every card played, whatever kind
    f.double = true;
    f.history.push({ kind: 'double' });
    S.selectedId = null;
    refill();
    renderFight(false, true);
    impact(f.number, f.number, card, fromRect);
    afterPlay();
    return true;
  }

  // Recycle (BUILD_18 Part 5): the number does not change. The hand goes back into the draw pile, the pile is reshuffled, and a new hand is drawn
  // up to the opening hand size (one value, Lantern included, never above HAND_MAX). Cards already played never come back; the opening hand
  // cap (1 special, 1 division) holds; no pity counter moves. Blocked while Double waits; one play for a Card limit.
  const openingHandSize = (f) => Math.min(C.player.HAND_MAX, pipe('modifyOpeningHand', f.handSize, { f, quiet: true }));
  function playRecycle(card) {
    const f = S.fight;
    if (f.double) return refuse(card.id, C.text.doubleWaiting);
    const fromEl = $('hand').querySelector(`[data-id="${card.id}"]`);
    const fromRect = fromEl ? fromEl.stageRect() : null;
    Sound.play('card');
    f.hand = f.hand.filter((c) => c !== card);
    f.played++; S.stats.cardsPlayed = (S.stats.cardsPlayed || 0) + 1; // BUILD_28 C1: every card played, whatever kind
    f.draw.push(...f.hand.splice(0)); // the current hand goes back in...
    shuffle(f.draw);                  // ...and the pile is reshuffled
    const size = openingHandSize(f);
    const P = C.player;
    const hand = [];
    const fits = (c) => (c.special ? hand.filter((x) => x.special).length < P.HAND_MAX_SPECIAL_OPEN : c.op === '÷' ? hand.filter((x) => !x.special && x.op === '÷').length < P.HAND_MAX_DIVISION_OPEN : true);
    for (let i = f.draw.length - 1; i >= 0 && hand.length < size; i--) if (fits(f.draw[i])) hand.push(...f.draw.splice(i, 1));
    for (let i = f.draw.length - 1; i >= 0 && hand.length < size; i--) hand.push(...f.draw.splice(i, 1)); // nothing plain left: draw what is left
    hand.forEach((c) => f.dealt.add(c.id));
    f.hand = hand;
    f.history.push({ kind: 'recycle' });
    S.selectedId = null;
    freezeHand(); // freezes are cleared and rolled again, as after any play
    renderFight(false, true);
    impact(f.number, f.number, card, fromRect);
    afterPlay();
    return true;
  }

  // Add 3 random cards: they join this hand for this fight only (never the deck). Capped by the
  // 10-card hand limit; the Add card itself counts while it's still in hand (so at 8 cards it
  // adds 2). Blocked while Double waits.
  function playAdd(card) {
    const f = S.fight;
    if (f.double) return refuse(card.id, C.text.doubleWaiting);
    const room = C.player.HAND_MAX - f.hand.length;
    if (room <= 0) { flashHandFull(); return refuse(card.id, C.text.handFull); }
    const fromEl = $('hand').querySelector(`[data-id="${card.id}"]`);
    const fromRect = fromEl ? fromEl.stageRect() : null;
    const add = C.specials.ADD;
    const pool = add.POOL;
    const added = [];
    for (let i = 0; i < Math.min(add.COUNT, room); i++) added.push(addDraw(f));
    if (added.length < add.COUNT) flashHandFull(); // the hand limit trimmed the draw
    Sound.play('card');
    f.hand = f.hand.filter((c) => c !== card);
    f.played++; S.stats.cardsPlayed = (S.stats.cardsPlayed || 0) + 1; // BUILD_28 C1: every card played, whatever kind
    f.hand.push(...added); // the new cards slide in from the pile (renderFight)
    freezeHand();
    f.history.push({ kind: 'add', cards: added.map(cardLabel) });
    S.selectedId = null;
    renderFight(false, true);
    impact(f.number, f.number, card, fromRect);
    afterPlay();
    return true;
  }

  // Flip: the number doesn't change; pick a + or − card in hand and its sign swaps.
  function startFlip(card) {
    const f = S.fight;
    if (f.double) return refuse(card.id, C.text.doubleWaiting);
    if (!f.hand.some(isFlippable)) return refuse(card.id, C.text.noFlipTarget);
    Sound.play('click');
    f.flipping = card.id;
    S.selectedId = null;
    renderFight(false, true);
    updateSurrender();
    return true;
  }
  function doFlip(target) {
    const f = S.fight;
    if (!f || !f.flipping || f.flipBusy || !isFlippable(target)) return;
    const flipCard = f.hand.find((c) => c.id === f.flipping);
    f.flipBusy = true;
    Sound.play('card');
    const swap = () => {
      const before = cardLabel(target);
      // The hand holds the same card objects as the deck, so the flipped card is a copy (same id, same rarity):
      // the deck's card keeps its sign for every later fight (BUILD_14 §2).
      const flipped = { ...target, op: target.op === '+' ? '-' : '+' };
      f.hand[f.hand.indexOf(target)] = flipped;
      f.hand = f.hand.filter((c) => c !== flipCard);
      f.played++; S.stats.cardsPlayed = (S.stats.cardsPlayed || 0) + 1; // BUILD_28 C1: every card played, whatever kind
      f.history.push({ kind: 'flip', before, after: cardLabel(flipped) });
      f.flipping = null;
      f.flipBusy = false;
      refill();
      renderFight(false, true);
      const el = $('hand').querySelector(`[data-id="${target.id}"]`);
      if (el && !REDUCED_MOTION) {
        const rot = el.style.getPropertyValue('--rot') || '0deg';
        el.animate([{ transform: `perspective(800px) rotate(${rot}) rotateY(-90deg)` }, { transform: `perspective(800px) rotate(${rot}) rotateY(0deg)` }],
          { duration: C.specials.FLIP_SPIN_MS / 2, easing: T.EASE_OUT });
      }
      afterPlay();
    };
    const el = $('hand').querySelector(`[data-id="${target.id}"]`);
    if (!el || REDUCED_MOTION) return swap();
    const rot = el.style.getPropertyValue('--rot') || '0deg';
    el.animate([{ transform: `perspective(800px) rotate(${rot}) rotateY(0deg)` }, { transform: `perspective(800px) rotate(${rot}) rotateY(90deg)` }],
      { duration: C.specials.FLIP_SPIN_MS / 2, easing: 'ease-in', fill: 'forwards' }).onfinish = swap;
  }
  // Flip mode and Double's waiting glow, drawn from fight state.
  function renderSpecialState() {
    const f = S.fight;
    const flipping = !!(f && f.flipping && !f.over);
    const doubling = !!(f && f.double && !f.over);
    const hand = $('hand');
    hand.classList.toggle('flip-mode', flipping);
    hand.classList.toggle('double-armed', doubling);
    $('flipPrompt').classList.toggle('hidden', !flipping);
    $('doubleTag').classList.toggle('hidden', !doubling);
    $('actFlip').classList.toggle('hidden', !flipping);   // activation column (left of the hand)
    $('actDouble').classList.toggle('hidden', !doubling);
    if (!flipping) return;
    hand.querySelectorAll('.card').forEach((el) => {
      const c = f.hand.find((x) => x.id === Number(el.dataset.id));
      if (!c) return;
      el.classList.toggle('flip-active', c.id === f.flipping);
      el.classList.toggle('flip-ok', isFlippable(c));
      el.classList.toggle('flip-no', c.id !== f.flipping && !isFlippable(c));
    });
  }

  // Every fight (or boss part) is one result: win or fail. The map shows them as WIN / LOSS.
  function addResult(won) {
    S.results[S.stage] = [...(S.results[S.stage] || []), won ? 'win' : 'fail'];
  }
  // The bonus fight's reward (BUILD_14 §4.1): one random item, rolled when the room opens and shown before the player
  // chooses. A card is only ever Rare or Special, and none is rolled when the deck is full (nor a slot at the maximum).
  function rollBonusReward() {
    const B = C.bonus;
    const w = { ...B.BONUS_REWARD_WEIGHTS };
    if (S.deck.length >= S.slots) { delete w.rare; delete w.special; }
    if (S.slots >= slotCap()) delete w.slot;
    const kind = rollRarity(w);
    if (kind === 'coins') return { kind, coins: magnet(randInt(B.BONUS_COINS_BIG[0], B.BONUS_COINS_BIG[1])) };
    if (kind === 'health') return { kind, hp: randInt(B.BONUS_HEAL[0], B.BONUS_HEAL[1]) };
    if (kind === 'slot') return { kind, slots: B.BONUS_SLOT };
    return { kind, card: offerParse(rewardCardString(kind)) };
  }
  // A won bonus fight pays exactly the reward that was shown. (Coins fly to the counter with the finish screen.)
  function payBonus(rw) {
    if (rw.kind === 'coins') { S.coins += rw.coins; S.coinsPending += rw.coins; }
    else if (rw.kind === 'health') S.health = Math.min(S.maxHealth, S.health + rw.hp);
    else if (rw.kind === 'slot') S.slots = Math.min(slotCap(), S.slots + rw.slots);
    else S.deck.push(rw.card);
    return rw;
  }

  // Boss coins are banked as the parts pay out, and reach the coin counter on the stage finish
  // screen (or the run end screen). Nothing is shown during the fight (BUILD_08 §0.6).
  function bankBoss(amount) {
    S.bossBank += amount;
  }
  function takeBossBank() {
    const b = S.bossBank;
    S.bossBank = 0;
    return b;
  }

  // Boss part 1 is over (won, or lost with HP left): part 2 starts in the same level, with no shop
  // in between. HP carries over; the deck is reshuffled by startFight.
  function bossNextPart(f) {
    // part 2 starts a new number, whether part 1 was won or lost (BUILD_25 D2). BUILD_33: the record also says where the part that is scored begins (cut = how many plays came before it), because the
    // fight multiplier (rec.m) restarts with each part: the server then counts only the x cards of that part, and never refuses a genuine run for a x card played in part 1.
    { const rec = curRec(); if (rec) { rec.adj = (rec.adj || 0) + 1; rec.cut = rec.plays.length; } }
    setTimeout(() => {
      if (S.ended || S.fight !== f) return;
      bossTransition(f, () => {
        if (S.ended || S.fight !== f) return;
        if (C.boss.resetChain) S.mult = C.scoring.CHAIN_START;
        startFight(f.phase + 1);
      });
    }, C.boss.nextPartMs);
  }

  function winFight() {
    const f = S.fight;
    buzz('win'); // a win, or landing exactly on 0
    if (isBoss(S.stage) && f.phase < f.phases) return bossPartWon();
    f.over = true;
    updateSurrender();
    if (tut) setFlag(MT.FLAGS.tutorial); // BUILD_33 D: the first tutorial counts as finished when its fight is won
    endTutorial();
    S.locked = true;
    // Fight score = (B + n × c) × M, M = fight multiplier (chain × ×N boosts).
    // The chain then rises by CHAIN_STEP for the next fight.
    const sc = C.scoring;
    const chainBefore = S.mult;
    const chainAfter = round2(Math.min(sc.CHAIN_MAX ?? Infinity, S.mult + sc.CHAIN_STEP));
    const M = fightMult(f);
    const n = leftoverCount();
    const c = sc.perLeftoverCard;
    const boss = isBoss(S.stage);
    const base = (sc.fightBase + sc.fightBasePerStage * (S.stage - 1)) * (boss ? C.boss.scoreMult : 1);
    const points = Math.round((base + n * c) * M);
    const gold = S.stageGold;
    // The boss's coins: the banked parts, plus this (final) part's reward.
    const winCoins = boss ? (f.phases === 1 ? C.boss.SINGLE_WIN : C.boss.partCoins[1]) : C.economy.COINS_WIN;
    const coinFactor = pipe('modifyFightCoins', 1, { f }); // Light Hand: x2 after a win with few cards; Coin Magnet applies after
    const bank = boss ? takeBossBank() : 0;
    const fightCoins = magnet(winCoins * coinFactor);
    let coins = bank + fightCoins;
    const coinSrc = coinSources(winCoins, coinFactor, fightCoins, bank); // BUILD_35 A
    const times = f.history.filter((h) => h.boost && h.card && h.card.v > 1).map((h) => h.card.v); // the ×N cards played this fight, one by one
    const extra = S.pendingExtra.splice(0);
    emit('onFightEnd', { f, won: true, extra }); // Hoarder, Minus Mender
    let bonus = null;
    if (f.bonus) bonus = { won: true, reward: payBonus(S.bonusReward) }; // the reward shown before the fight (BUILD_14 §4)
    addResult(true); // BUILD_31 A1: reaching zero and surviving is always a WIN, whatever the level's rule cost (it used to show LOSS after a rule hit)
    // Shards (BUILD_31 A1, replacing BUILD_13/14's "only a fight that shows WIN pays"): every win pays, on every level type; a boss part only when it is beaten. Death pays nothing (it never gets here).
    let shard = null;
    if (boss) {
      S.counts.bossesBeaten++;
      S.bossPart1 = null; // the boss is beaten: nothing left to show for a lost part 2
      emit('onBossBeaten', { f }); // Growth Ring, Breathing Room
      S.bossOffer = true; // the relic offer opens after the finish screen
      shard = { n: earnShards('boss', f.phases === 1 ? MT.SHARD_BOSS_TOTAL : MT.SHARD_BOSS_PARTS[1]), label: C.text.meta.bossBeaten(bossNumber(S.stage)) };
    } else {
      S.counts.stagesWon++;
      shard = { n: earnShards('stages', MT.SHARD_PER_STAGE_WIN), label: C.text.meta.shardsRow };
    }
    if (shard) shard.total = shardTotal();

    S.mult = chainAfter;
    S.score += points;
    { const rec = curRec(); if (rec) { rec.pts += points; rec.base = base; rec.left = n; rec.m = M; rec.boss = boss ? 1 : 0; rec.total = S.score; } } // BUILD_25 D2
    S.coins += coins;
    S.coinsPending += coins; // shown on the counter as the coins fly in
    S.stats.wins++;
    S.stats.chain++;
    S.stats.bestChain = Math.max(S.stats.bestChain, S.stats.chain);
    const chainFx = S.stats.chain >= C.moments.CHAIN_FX_MIN; // BUILD_28 D2
    if (!S.newBestShown && meta.best > 0 && S.score > meta.best) { S.newBestShown = true; S.newBestNow = true; } // BUILD_28 D2: the first time this run passes the player's own best

    setTimeout(() => {
      setMult(chainBefore); // the ×N boosts end with the fight
      renderHud(true);
      if (S.newBestNow) { S.newBestNow = false; showNewBest(); }
      showResult({ win: true, stage: S.stage, ruleCost: f.history.reduce((a, h) => a + (h.restrictDmg || 0), 0), chainFx, boss, base, n, c, boost: f.boost, chainBefore, M, points, coins, coinSrc, times, chainAfter, gold, extra, bonus, shard });
    }, C.timing.resultDelayMs);
  }

  // Boss part 1 is beaten: its coins are banked and part 2 follows in the same level.
  function bossPartWon() {
    const f = S.fight;
    { const rec = curRec(); if (rec) rec.adj = (rec.adj || 0) + 1; } // part 2 starts a new number (BUILD_25 D2)
    f.over = true;
    S.locked = true;
    updateSurrender();
    endTutorial();
    addResult(true);
    emit('onFightEnd', { f, won: true, extra: S.pendingExtra }); // shown on the boss's final screen
    const got = earnShards('boss', MT.SHARD_BOSS_PARTS[0]); // paid the moment the part is beaten
    // BUILD_34 C: part 1's coins are paid now too (they used to wait in the boss bank until the final screen); part 2 pays the rest, so the total over both parts is the same
    const coins = magnet(C.boss.partCoins[0] * pipe('modifyFightCoins', 1, { f }));
    S.coins += coins;
    S.coinsPending += coins; // the counter ticks up as the coins fly in
    S.bossPart1 = { stage: S.stage, coins, shards: metaOk ? got : 0 };
    setTimeout(() => {
      const dot = $('phaseDots').children[f.phase - 1];
      if (dot) dot.classList.add('done');
      const c = centerOf($('enemyNum'));
      floatText(`PART ${f.phase} DOWN!`, c.x, c.y, COLOR.gold, 'float-label float-big');
      showPart1Banner(coins, metaOk ? got : 0);
      setMult(S.mult); // that part's ×N boosts end here
      renderHud(true);
    }, C.boss.partLabelMs);
    bossNextPart(f);
  }

  // BUILD_35 A: boss part 1 cleared: a small receipt card in the same style as the result popups (part 1 scores nothing, so there are no score rows): the title, the one rule line, then the coins and
  // shards it paid (BUILD_34), flying to the top bar. It stays BANNER_MS and takes no tap.
  function showPart1Banner(coins, shards) {
    document.querySelectorAll('.boss-note, .boss-banner').forEach((e) => e.remove());
    const Z = C.text.resultUI;
    const el = document.createElement('div');
    el.className = 'boss-banner rc-card';
    el.setAttribute('role', 'status');
    const row = (k, v, cls) => `<div class="rc-row ${cls}"><span>${k}</span><span>${v}</span></div>`;
    el.innerHTML = `<h2 class="rc-title good">${Z.part1Title}</h2><div class="rc-sub">${Z.part1Line}</div>`
      + (coins ? row(Z.coinsLabel, `<span class="coin-amt">+<span class="coin-icon"></span>${coins}</span>`, 'rc-coins') : '')
      + (shards ? row(Z.shardsLabel, `<span class="shard-amt">+${shardIco()}${shards}</span>`, 'rc-shards') : '');
    Stage.el.appendChild(el);
    const ZF = C.zeroFx;
    const fo = { ms: ZF.FLY_MS, stagger: ZF.FLY_STAGGER_MS, max: ZF.FLY_ICONS, bumpLast: true };
    flyCoins(el.querySelector('.coin-icon') || el, coins, fo);
    if (shards) flyShards(el.querySelector('.shard-ico') || el, Math.min(ZF.FLY_ICONS, shards), fo);
    setTimeout(() => el.remove(), C.boss.BANNER_MS);
  }

  // Part 2's number, faded red at the side while part 1 is fought (BUILD_11 §8.2). No glow.
  function renderBossPreview() {
    const f = S.fight;
    const el = $('bossPreview');
    el.getAnimations().forEach((a) => a.cancel());
    const show = f.phases > 1 && f.phase === 1;
    el.classList.toggle('hidden', !show);
    if (!show) return;
    const v = f.nextStart != null ? f.nextStart : Math.round(f.start * C.boss.PART2_SCALE);
    el.textContent = fmt(v).replace('−', '-');
    el.style.setProperty('--len', Math.max(2, String(v).length));
  }
  // Part 1 is over: its number slides out and part 2's number glides into the centre, then part 2 starts.
  function bossTransition(f, done) {
    const num = $('enemyNum');
    const pre = $('bossPreview');
    if (REDUCED_MOTION || pre.classList.contains('hidden')) return done();
    const ms = C.boss.TRANSITION_MS;
    const a = centerOf(num);
    const b = centerOf(pre);
    const scale = parseFloat(getComputedStyle(num).fontSize) / parseFloat(getComputedStyle(pre).fontSize);
    const ease = 'cubic-bezier(.45, 0, .2, 1)';
    const out = num.animate([{ transform: 'translateX(0)', opacity: 1 }, { transform: `translateX(${-Stage.W * 0.6}px)`, opacity: 0 }], { duration: ms, easing: ease, fill: 'forwards' });
    const inn = pre.animate([
      { transform: 'translate(0, 0) scale(1)', opacity: C.boss.PREVIEW_OPACITY },
      { transform: `translate(${a.x - b.x}px, ${a.y - b.y}px) scale(${scale})`, opacity: 1 },
    ], { duration: ms, easing: ease, fill: 'forwards' });
    inn.onfinish = () => { out.cancel(); inn.cancel(); done(); };
  }

  // BUILD_34 B3: part 1 of a two-part boss scores nothing: a short note at the start of the fight (and on the map slide before it), gone after NOTE_MS or with the first card
  function showBossNote() {
    document.querySelectorAll('.boss-note').forEach((e) => e.remove());
    const el = document.createElement('div');
    el.className = 'boss-note';
    el.setAttribute('role', 'status');
    el.textContent = C.text.boss.part1Note;
    Stage.el.appendChild(el);
    const fight = S.fight;
    const tick = setInterval(() => { if (!S || S.fight !== fight || fight.over || fight.played > 0) { clearInterval(tick); el.remove(); } }, 150);
    setTimeout(() => { clearInterval(tick); el.remove(); }, C.boss.NOTE_MS);
  }
  function renderPhaseDots() {
    const f = S.fight;
    const box = $('phaseDots');
    box.classList.toggle('hidden', f.phases < 2);
    box.innerHTML = '';
    if (f.phases < 2) return; // dots only on boss stages
    for (let i = 1; i <= f.phases; i++) {
      const d = document.createElement('span');
      d.className = 'dot' + (i < f.phase ? ' done' : i === f.phase ? ' current' : '');
      box.appendChild(d);
    }
  }

  // A fight is lost: damage is taken, and the leftover counts down into the health bar.
  // Boss rules (BUILD_08 §0.5): damage never ends a part by itself. Only HP at 0 ends the run.
  //   - Part 1 lost with HP left: part 2 follows. Losing part 1 pays the consolation (BOSS_PART_LOSS_REWARD).
  //   - Part 2 lost with HP left: the stage finishes with the banked coins; the level continues.
  //   - HP at 0 in either part: the run ends, with the banked coins on the end screen.
  function failFight(reason, delay = C.timing.resultDelayMs) {
    const f = S.fight;
    if (f.over) return;
    f.over = true;
    S.locked = true;
    endTutorial();
    let dmg = Math.round(Math.abs(f.number) * C.damage.scale);
    if (C.damage.cap != null) dmg = Math.min(dmg, C.damage.cap);
    dmg = relicDamage(dmg, { source: 'stage', f }); // Safety Net, Thick Skin, Yin and Yang
    emit('onStageFailed', { f, dmg });
    emit('onFightEnd', { f, won: false, extra: S.pendingExtra });
    // BUILD_27 A1: Stay positive is once per fight, whatever ends the fight. A number left below 0 (the last card, Surrender, any ending) pays it now, on top of the normal damage.
    const below = belowPenalty(f);
    if (below) {
      setHealthDisplay(S.health);
      const hb = $('healthFill').parentElement;
      const hc = centerOf(hb);
      floatText('-' + below, hc.x, hc.r.bottom + 18, COLOR.bad, 'float-label float-dmg');
    }
    const hpBefore = S.health;
    // Slip: the chain is halved (SLIP_FACTOR), never below CHAIN_FLOOR.
    const sc = C.scoring;
    const chainBefore = S.mult;
    const streakBefore = S.stats.chain; // BUILD_34: the win streak the loss ends (the popup says it starts again at 0)
    const chainAfter = round2(Math.max(sc.CHAIN_FLOOR, S.mult * sc.SLIP_FACTOR));
    const floorHit = S.mult * sc.SLIP_FACTOR < sc.CHAIN_FLOOR;
    const boss = isBoss(S.stage);
    const partOneLost = boss && f.phases > 1 && f.phase === 1;

    addResult(false);
    if (partOneLost) bankBoss(magnet(C.boss.partLoss));
    if (boss && f.phases === 1) bankBoss(magnet(C.boss.SINGLE_LOSE));
    S.health = Math.max(0, S.health - dmg);
    if (dmg > 0) buzz('damage');
    S.mult = chainAfter;
    S.stats.fails++;
    S.stats.chain = 0;
    setMult(chainBefore); // the ×N boosts end with the fight
    // Non-boss losses pay the consolation now; boss coins are banked and paid at the finish.
    const consolation = boss ? 0 : magnet(C.economy.COINS_LOSS);
    S.coins += consolation;
    S.coinsPending += consolation;

    setTimeout(() => {
      // The leftover counts down to 0 while orbs carry it into the health bar.
      (dmg > 0 ? damageSequence : (n, a, b, cb) => setTimeout(cb, C.timing.resultDelayMs))(f.number, hpBefore, hpBefore - S.health, () => {
        renderHud();
        const carryOn = () => {
          if (partOneLost) {
            floatText(`PART ${f.phase} LOST`, centerOf($('enemyNum')).x, centerOf($('enemyNum')).y, COLOR.bad, 'float-label float-big');
            return bossNextPart(f);
          }
          const coins = boss ? takeBossBank() : consolation;
          S.coins += boss ? coins : 0;
          S.coinsPending += boss ? coins : 0;
          showResult({
            win: false,
            reason,
            leftover: f.number,
            dmg,
            below,
            chainBefore,
            chainAfter,
            streakBefore,
            floorHit,
            coins,
            health: S.health, maxHealth: S.maxHealth,
            extra: S.pendingExtra.splice(0),
            bonus: f.bonus ? { won: false } : null,
          });
        };
        if (S.health > 0) return carryOn();
        // Second Wind: the stage ends as normal and the run goes on with the revived HP.
        if (secondWind(carryOn)) return;
        // The run ends here: the banked boss coins go to the counter and the end screen.
        if (boss) S.coins += (S.endBank = takeBossBank());
        if (f.bonus) S.endBonus = { won: false };
        showEnd();
      });
    }, delay);
  }

  // ---------- Surrender ----------
  // Gives up this stage: the remaining cards (hand + draw pile) are played in the order that
  // leaves the smallest number, then the leftover hits you as damage. Surrender is always a
  // loss, so the plan never passes through 0 (otherwise it would solve fights for you).
  // First press arms the button ("Sure?"), a second press within 2.5s confirms.
  let surrenderArmed = null;
  function surrender() {
    const f = S && S.fight;
    if (!f || f.over || S.locked || S.paused || tour) return;
    const btn = $('surrenderBtn');
    if (!surrenderArmed) {
      Sound.play('click');
      btn.classList.add('armed');
      $('surrenderText').textContent = 'Sure?';
      surrenderArmed = setTimeout(disarmSurrender, 2500);
      return;
    }
    disarmSurrender();
    S.locked = true;
    f.double = false;   // a waiting Double is wasted
    f.steady = false;   // BUILD_33: so is Steady Hand's bonus (the plan and the plays then read the same values)
    f.flipping = null;
    updateSurrender();
    endTutorial();
    const lim = limited(f);
    const plan = planSurrender(f.number, [...f.hand, ...f.draw].map((c) => effective(f, c)), lim ? f.limit - f.played : Infinity);
    const per = Math.max(C.surrender.CASCADE_MIN_STEP_MS, C.surrender.CASCADE_MS / Math.max(1, plan.length));
    const step = () => {
      if (!plan.length) return failFight(C.text.surrendered, 250);
      const key = plan.shift();
      let card;
      let fromRect;
      const hi = f.hand.findIndex((c) => !c.special && cardKey(effective(f, c)) === key);
      if (hi >= 0) {
        card = f.hand[hi];
        const el = $('hand').querySelector(`[data-id="${card.id}"]`);
        fromRect = el && el.stageRect();
        f.hand.splice(hi, 1);
      } else {
        const di = f.draw.findIndex((c) => !c.special && cardKey(effective(f, c)) === key);
        card = f.draw[di];
        fromRect = $('pile').stageRect();
        f.draw.splice(di, 1);
      }
      const eff = effective(f, card);
      const st = applyCard(f, eff, tryApply(f.number, eff).value);
      f.played++; S.stats.cardsPlayed = (S.stats.cardsPlayed || 0) + 1; // BUILD_28 C1: every card played, whatever kind
      const hit = landingHit(f, f.history[f.history.length - 1]); // BUILD_28 A1: the level's rule applies to every card Surrender plays, as in a normal play
      Sound.play('card');
      refill();
      renderFight(false, true);
      impact(st.from, st.to, eff, fromRect, st.boost, per);
      if (hit) { // the hit shows at once on the health bar; the cascade goes on (the fight ends in failFight, which adds the leftover damage)
        restartAnim($('enemyNum'), 'hit-flash');
        setHealthDisplay(S.health);
        renderHud();
        restartAnim($('healthFill').parentElement, 'hurt');
        Sound.play('hurt');
        const hc = centerOf($('healthFill').parentElement);
        floatText('-' + hit, hc.x, hc.r.bottom + 18, COLOR.bad, 'float-label float-dmg');
      }
      setTimeout(step, per);
    };
    step();
  }
  // ---------- Express Ticket (BUILD_33 B2) ----------
  // Once per run, before the first card of a normal fight (not a boss fight, not a bonus fight): a Skip button and one confirm. A skipped fight pays no score, coins or shards and
  // changes nothing in the chain; the stage counts as reached. Its record entry is a stage with no plays (k 'question': the run check treats it like a room without a fight).
  const skipReady = () => { const f = S && S.fight; return !!(f && !f.over && owns('express_ticket') && !relicUsed('express_ticket') && f.played === 0 && !isBoss(S.stage) && !f.bonus); };
  const skipAllowed = () => { const f = S && S.fight; return skipReady() && !f.mulligan && !S.locked && !S.paused && !tut && !f.flipping && !f.double; };
  function updateSkip() {
    const b = $('skipBtn');
    if (!b) return;
    const show = skipAllowed();
    if (show === !b.classList.contains('hidden')) return;
    b.classList.toggle('hidden', !show);
    if (show) restartAnim(b, 'appear');
  }
  function askSkip() {
    if (!skipAllowed()) return;
    Sound.play('click');
    $('skipAsk').classList.remove('hidden');
    oneLineButtons($('skipAsk').querySelector('.panel'), true);
    $('skipNo').focus();
  }
  function skipFight() {
    $('skipAsk').classList.add('hidden');
    const f = S && S.fight;
    if (!skipReady()) return;
    S.relicState.express_ticket.used = true;
    f.over = true;
    S.locked = true;
    { const rec = curRec(); if (rec) { rec.k = 'question'; rec.skip = 1; } }
    endTutorial();
    updateSurrender();
    relicFired('express_ticket', FX.skipped);
    renderRelicBar();
    S.coinsPending = 0;
    setMult(S.mult);
    renderHud();
    afterStage();
  }
  function disarmSurrender() {
    clearTimeout(surrenderArmed);
    surrenderArmed = null;
    $('surrenderBtn').classList.remove('armed');
    $('surrenderText').textContent = 'Surrender';
  }
  const cardKey = (c) => c.op + c.v;

  // Surrender only appears when you're truly stuck: the draw pile is empty and no order of
  // the cards left in your hand reaches 0. The first time in a run, a one-step tour explains it.
  function updateSurrender() {
    updateSkip();
    const f = S && S.fight;
    const show = !!f && !f.over && !S.locked && f.draw.length === 0 && f.hand.length > 0 && !f.double && !f.flipping && !hasWinningChain(f);
    const btn = $('surrenderBtn');
    if (show === !btn.classList.contains('hidden')) return;
    btn.classList.toggle('hidden', !show);
    if (!show) return disarmSurrender();
    restartAnim(btn, 'appear');
    if (!S.surrenderTipDone) {
      S.surrenderTipDone = true;
      setFlag(MT.FLAGS.surrenderTip);
      setTimeout(() => {
        if (btn.classList.contains('hidden') || tour || S.paused) return;
        runTour([{
          target: () => btn,
          title: 'SURRENDER',
          text: C.text.surrenderTutorial.join('<br>'),
          btn: 'Got it',
        }]);
      }, 800);
    }
  }
  function canReachZero(n, keys, memo = new Map()) {
    const k = n + '|' + keys.slice().sort().join(',');
    if (memo.has(k)) return memo.get(k);
    let ok = false;
    for (let i = 0; i < keys.length && !ok; i++) {
      const r = tryApply(n, { op: keys[i][0], v: Number(keys[i].slice(1)) });
      if (!r.ok) continue;
      ok = r.value === 0 || canReachZero(r.value, keys.slice(0, i).concat(keys.slice(i + 1)), memo);
    }
    memo.set(k, ok);
    return ok;
  }

  // Surrender's plan: every card in hand except ×, in the order that leaves the smallest
  // leftover (order matters because of ÷). A ÷ that can't divide exactly when its turn comes
  // stays unplayed. × cards are never played.
  // Special cards (Flip, Gold, Double) are never played either.
  function planSurrender(start, cards, maxPlays = Infinity) {
    const keys = cards.filter((c) => !c.special).map(cardKey).filter((k) => k[0] !== '×').sort();
    const apply = (n, key) => tryApply(n, { op: key[0], v: Number(key.slice(1)) });
    const better = (a, b) => !b || Math.abs(a.final) < Math.abs(b.final)
      || (Math.abs(a.final) === Math.abs(b.final) && a.final > b.final);
    const memo = new Map();
    // BUILD_33: the search is exponential in the number of different cards (25 to 30 distinct cards overflowed the memory table and crashed Surrender). It gets a work budget
    // (surrender.PLAN_BUDGET states): inside it the answer is exactly the same as before; past it, the cards not yet planned are simply not played (every plan stays legal).
    let budget = C.surrender.PLAN_BUDGET;
    const solve = (n, rem, left = maxPlays) => {
      if (!rem.length || left <= 0) return { final: n, seq: [] };
      const k = n + '|' + rem.join(',') + '|' + left;
      if (memo.has(k)) return memo.get(k);
      if (budget-- <= 0) return { final: n, seq: [] };
      let best = null;
      const seen = new Set();
      rem.forEach((key, i) => {
        if (seen.has(key)) return;
        seen.add(key);
        const r = apply(n, key);
        const sub = solve(r.ok ? r.value : n, rem.slice(0, i).concat(rem.slice(i + 1)), r.ok ? left - 1 : left);
        const cand = { final: sub.final, seq: r.ok ? [key, ...sub.seq] : sub.seq };
        if (better(cand, best)) best = cand;
      });
      memo.set(k, best);
      return best;
    };
    return solve(start, keys).seq;
  }

  // BUILD_28 A2: the pause menu has two ways out. Save and exit keeps the run: the stage-start save is already on the device, so the run just stops and the menu opens (Continue).
  // Give up (after a confirm) ends the WHOLE run: the full Game Over screen, the score goes up if it is the best, and the save is cleared. Surrender stays the in-fight ending.
  function askGiveUp() {
    if (!S || S.ended) return;
    $('quit').classList.remove('hidden');
    oneLineButtons($('quit').querySelector('.panel'), true);
    $('quitNo').focus();
  }
  function giveUp() {
    $('quit').classList.add('hidden');
    if (S.fight) S.fight.over = true;
    S.locked = true;
    endTutorial();
    showEnd(true);
  }
  function saveAndExit() {
    $('quit').classList.add('hidden');
    if (S && !S.ended) {
      endTutorial();
      if (S.fight) S.fight.over = true; // stops anything still in flight
      S.locked = true; S.ended = true; S.paused = false;
      clockStop();
    }
    showHome();
  }

  // After the result panel: the run goes on along the map (or ends, if a boss part was lost).
  function advance() {
    resultToken++;          // stop any result-screen reveal still running
    S.coinsPending = 0;
    setMult(S.mult);
    renderHud();
    hideAll();
    if (S.runEnd) return showEnd();
    if (S.bossOffer) { S.bossOffer = false; return bossRelicOffer(afterStage); }
    afterStage();
  }
  // The stage is over (fight, room or shop): the map moves on to the next stage.
  function afterStage() {
    hideAll();
    S.room = null;
    showMap(S.stage, S.stage + 1, nextStage);
  }
  function nextStage() {
    S.stage++;
    enterStage(S.stage);
  }
  // What a stage is when you arrive: a shop, a question room, or a fight (boss parts included).
  function enterStage(stage) {
    // BUILD_23 E: the start of a stage is the safe point. The run is saved first; everything the stage then rolls (the deal, the shop, a room) comes
    // from a seed that is saved with it, so Continue deals exactly the same hand and shows the same shop.
    const seed = S.resumeSeed != null ? S.resumeSeed : Math.floor(Math.random() * 4294967296);
    S.resumeSeed = null;
    S.bossRows = [];
    S.room = null;
    recStage(stage);
    saveRun(seed);
    withSeed(seed, () => {
      const t = typeOf(stage);
      if (t === 'shop') return openShop();
      if (t === 'question') return enterQuestion();
      startFight(1);
    });
  }

  // ---------- The run record (BUILD_25 D2) ----------
  // For every stage: its number, the cards played in order (operation, value, the number before and after), and, for a won fight, the fight base, the cards left over, the
  // fight multiplier and the points. The server checks that it adds up to the score. Small: five numbers per play.
  function recStage(stage) {
    if (!S) return;
    if (!S.runRecord) S.runRecord = { v: 1, stages: [] };
    const st = S.runRecord.stages;
    const e = { n: stage, k: typeOf(stage), plays: [], pts: 0 };
    if (st.length && st[st.length - 1].n === stage) st[st.length - 1] = e; // the same stage entered again (Continue): it starts over
    else st.push(e);
  }
  const curRec = () => { const st = S && S.runRecord && S.runRecord.stages; return st && st.length ? st[st.length - 1] : null; };

  // ---------- Save and resume (BUILD_23 E) ----------
  // A small seeded random source, swapped in for Math.random while a stage is being set up.
  function withSeed(seed, fn) {
    const orig = Math.random;
    let a = seed >>> 0;
    Math.random = () => {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    try { return fn(); } finally { Math.random = orig; }
  }
  // Saved on this device only (localStorage, in try/catch). Everything is the run's own data: what the stage was about to roll is not in it.
  // BUILD_28 A3: a run touched by a God tool (jump to a stage, give coins, pick a rule...) is a test run: it never writes a save, and drops the one it had (so test tools can never leave a Continue behind).
  const markGod = () => { if (!S) return; S.godUsed = true; clearSave(); };
  function saveRun(seed) {
    if (!S || S.ended || S.godUsed) return;
    if (!flagSeen(MT.FLAGS.tutorial)) return; // BUILD_33 D: nothing is saved until the first tutorial is finished, so Continue can never skip it
    try {
      const snap = Object.assign({}, S, {
        fight: null, shop: null, room: null, selectedId: null, locked: false, paused: false, playPanel: null, coinsPending: 0, bossRows: [], runEnd: false, restrictOverride: null, resumeSeed: null,
        playLog: [], firedLog: [], integrityFailures: [], time: { ms: clockMs(), since: null },
      });
      localStorage.setItem(C.save.SAVE_KEY, JSON.stringify({ v: C.save.SAVE_VERSION, gv: C.leaderboard.GAME_VERSION, at: Date.now(), stage: S.stage, seed, nextId, s: snap }));
    } catch (e) { /* no storage, or full: the run just can't be resumed */ }
  }
  // The saved run, or null: a corrupt or old-version save is ignored.
  function readSave() {
    let raw = null;
    try {
      raw = localStorage.getItem(C.save.SAVE_KEY);
      if (!raw) return null;
      const d = JSON.parse(raw);
      const s = d && d.s;
      if (!d || d.v !== C.save.SAVE_VERSION || d.gv !== C.leaderboard.GAME_VERSION || !s || typeof s !== 'object' || !Number.isFinite(d.stage) || d.stage < 1 || !Number.isFinite(d.seed) || !Number.isFinite(d.nextId)
        || !Array.isArray(s.deck) || !Array.isArray(s.relics) || !s.plan || typeof s.plan !== 'object' || !Number.isFinite(s.health) || !Number.isFinite(s.coins) || !s.time) { clearSave(); return null; }
      return d;
    } catch (e) { if (raw != null) clearSave(); return null; } // a save that does not match this game, or cannot be read, is deleted
  }
  function clearSave() { try { localStorage.removeItem(C.save.SAVE_KEY); } catch (e) { /* nothing to clear */ } }
  const hasSave = () => !!readSave();
  // Continue: the run comes back as it was at the start of its stage, with the same deal, and the clock restarts from the saved time.
  function continueRun() {
    const d = readSave();
    if (!d) return false;
    nextId = d.nextId;
    S = d.s;
    S.relics = (S.relics || []).filter((id) => RELIC[id]); // BUILD_33: a relic that no longer exists (Question Sense) is dropped from an old save
    Object.keys(S.relicState || {}).forEach((id) => { if (!RELIC[id]) delete S.relicState[id]; });
    S.perkFires = S.perkFires || {};
    if (S.pocketCard) S.pocketCard = S.deck.find((x) => x.id === S.pocketCard.id) || S.pocketCard; // one card object, as before
    S.time = { ms: Number(S.time.ms) || 0, since: null };
    S.resumeSeed = d.seed;
    hideAll();
    renderHud();
    setMult(S.mult);
    clockStart();
    enterStage(S.stage);
    return true;
  }
  // Starting a new run while a saved one exists asks first.
  function askNewRun(go) {
    if (!hasSave()) return go();
    $('askTitle').textContent = C.text.save.askTitle;
    $('askText').textContent = C.text.save.askText;
    $('askKeep').textContent = C.text.save.askKeep;
    $('askStart').textContent = C.text.save.askStart;
    $('newRunAsk').classList.remove('hidden');
    oneLineButtons($('newRunAsk').querySelector('.panel'), true);
    $('askKeep').focus();
    $('askStart').onclick = () => { $('newRunAsk').classList.add('hidden'); clearSave(); go(); };
  }

  // ---------- Shop ----------
  // One card per visit is on sale. Specials are weighted by SALE_SPECIAL_WEIGHT (BUILD_08 §0.8).
  function pickSaleIndex(offers) {
    const w = offers.map((o) => (o.card.special ? C.prices.SALE_SPECIAL_WEIGHT : o.rarity === 'rare' ? C.prices.SALE_RARE_WEIGHT : 1));
    let r = Math.random() * w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < w.length; i++) if ((r -= w[i]) < 0) return i;
    return 0;
  }
  function openShop() {
    deferPulses = []; // what fires on entering (Meal Ticket, Negative Space...) pulses once the shop is drawn
    S.shop = { offers: [], rerolls: 0, msg: '', saleIdx: 0, rareChance: 0, zoom: null, luckyFree: false, relics: [] };
    S.shop.relics = rollShopRelics();
    emit('onShopEnter', { shop: S.shop }); // Lucky Coin, Meal Ticket
    if (S.haggler > 0) perkFired('haggler'); // BUILD_33 C: the perk icon pulses when the shop opens
    S.shop.offers = rollShop(false);
    S.shop.saleIdx = pickSaleIndex(S.shop.offers);
    document.body.classList.add('shop-open'); // the bar shows "Shop" instead of the score; the perk and relic stack keeps one row each
    $('shop').classList.remove('hidden'); // visible first, so cards can be measured
    syncHudTop();
    if (!S.shopTourDone) hintsSeen.shop = true; // the shop walkthrough covers it
    else hint('shop');
    if (S.shop.relics.length) hint('relic');
    if (S.shop.offers.some((o) => o.card.special)) hint('special');
    placeShop();
    // BUILD_16 §4: with Bargain Bin or Shard Magnet the shelf first shows the normal prices, then every price ticks to its new value.
    const priced = priceRelicIds();
    renderShop(priced.length ? priceMap(new Set(priced)) : null, priced);
    flushPulses();
    emit('onShopShown', { shop: S.shop }); // Bargain Bin and Shard Magnet: their icons pulse as the prices move
    if (!S.shopTourDone) {
      S.shopTourDone = true;
      setFlag(MT.FLAGS.shopTour);
      setTimeout(shopTour, 350);
    }
  }
  function shopTour() {
    const q = (sel) => () => $('shopPanel').querySelector(sel);
    runTour([
      { target: q('.shop-coins'), title: 'YOUR COINS', text: 'You earn coins for every fight. This is how many you have to spend.' },
      { target: q('#offers'), title: 'CARDS FOR SALE', text: 'Click a card to look at it up close. Press its yellow button to buy it: it goes into your deck for every fight from now on.' },
      { target: q('[data-svc=slot]'), title: 'ADD SLOTS', text: `Each card takes one slot. When your deck is full, unlock a slot to make room. You can have up to ${slotCap()}.` },
      { target: q('[data-svc=reroll]'), title: 'REROLL', text: 'Don’t like the cards for sale? Swap them for a new set. It costs a little more each time in the same shop.' },
      ...(C.shop.SHOP_HEAL_ENABLED ? [{ target: q('[data-svc=heal]'), title: 'HEAL', text: 'Spend coins to restore health before your next fight.' }] : []),
      { target: q('[data-svc=remove]'), title: 'REMOVE A CARD', text: 'Take a card you don’t want out of your deck for good, so you draw your best cards more often.' },
      { target: q('#shopPile'), title: 'YOUR DECK', text: 'Cards in your deck and slots you have. Click it to see every card you own.' },
      { target: q('[data-act=continue]'), title: 'READY?', text: 'When you’ve finished shopping, press Leave shop to move on.', btn: 'Got it' },
    ]);
  }

  // Five slots, each locked to a job (config shop.CARD_SLOTS / TYPES), so the shop can never
  // fill up with one kind of card. Each slot rolls a rarity, then a value from that rarity's
  // list. Only the wildcard (slot 5) can show a rare or a special:
  //   special: SPECIAL_SHOP_BASE + specialPity (forced after SPECIAL_SHOP_FORCE_AFTER visits without one) (a visit with no special adds CHANCE_STEP, up to CHANCE_CAP)
  //   rare:    BASE_RARE_CHANCE + pity   (a visit with no rare adds PITY_STEP, up to PITY_CAP)
  // Rerolls never add to either. No two slots show the same card.
  function rollShop(isReroll) {
    const sh = C.shop;
    const sp = C.specials;
    const pick = (list) => list[randInt(0, list.length - 1)];
    // A slot's rare chance = its base + its own pity, capped (config shop.PITY).
    const rareChance = (kind) => Math.min(sh.PITY[kind].cap, sh.PITY[kind].base + (S.pity[kind] || 0));
    const specialChance = Math.min(sp.CHANCE_CAP, sp.SPECIAL_SHOP_BASE + S.specialPity);
    const forceSpecial = (S.shopsNoSpecial || 0) >= sp.SPECIAL_SHOP_FORCE_AFTER; // BUILD_18 §1.6: the guarantee
    // Under Negative Space the Plus slot rolls from the Big minus lists instead.
    const typeOfKind = (kind) => (kind === 'plus' && !offerAllowed('+') ? 'bigMinus' : kind);
    const rollSlot = (slot) => {
      const t = sh.TYPES[typeOfKind(slot.type)];
      if (slot.type === 'minus') return pick(t.common);
      if (slot.type === 'wild') return pick(t.rare); // rare power (specials are rolled separately)
      return Math.random() < rareChance(slot.type) ? pick(t.rare) : pick(t.uncommon);
    };
    const rollSpecial = () => {
      const kind = pick(sp.KINDS);
      return kind === 'gold' ? 'gold' + randInt(sp.GOLD_VALUES[0], sp.GOLD_VALUES[1]) : kind;
    };
    const offers = [];
    for (const slot of sh.CARD_SLOTS) {
      const special = slot.type === 'wild' && (forceSpecial || Math.random() < specialChance);
      const roll = () => offerParse(special ? rollSpecial() : rollSlot(slot));
      let card = roll();
      for (let tries = 0; tries < 30 && offers.some((o) => cardKey(o.card) === cardKey(card)); tries++) card = roll();
      offers.push({ card, price: priceFor(card), rarity: rarityOf(card), sold: false, slot: slot.name, kind: slot.type });
    }
    // BUILD_12 §4.1: at most MAX_RARE_MIDDLE rares among slots 2–4, and at most MAX_RARE_OR_SPECIAL rare-or-special
    // cards in the visit (slot 5 included). An extra rare is downgraded to its slot's uncommon option; a downgraded
    // slot keeps its pity counter (it neither resets nor adds).
    const downgraded = new Set();
    const middleRares = () => offers.filter((o) => sh.PITY[o.kind] && o.rarity === 'rare');
    const flashy = () => offers.filter((o) => o.rarity === 'rare' || o.card.special).length;
    const downgrade = (o) => {
      const list = sh.TYPES[typeOfKind(o.kind)].uncommon;
      let card = offerParse(pick(list));
      for (let tries = 0; tries < 30 && offers.some((x) => x !== o && cardKey(x.card) === cardKey(card)); tries++) card = offerParse(pick(list));
      Object.assign(o, { card, price: priceFor(card), rarity: rarityOf(card) });
      downgraded.add(o);
    };
    while (middleRares().length > sh.MAX_RARE_MIDDLE) {
      const rares = middleRares();
      downgrade(rares[randInt(0, rares.length - 1)]); // which one stays is random
    }
    while (flashy() > sh.MAX_RARE_OR_SPECIAL && middleRares().length) downgrade(middleRares()[0]);
    // Pity (stored per run in S.pity, read and written here only): a rare SHOWN in a slot resets that slot's
    // counter to its base at once, bought or not; a visit that shows none adds its step. Rerolls never add.
    for (const o of offers) {
      const p = sh.PITY[o.kind];
      if (!p || downgraded.has(o)) continue;
      if (o.rarity === 'rare') S.pity[o.kind] = 0;
      else if (!isReroll) S.pity[o.kind] = Math.min(p.cap - p.base, round2(S.pity[o.kind] + p.step));
    }
    // Specials: slot 5 shows one (any kind) → pity resets; otherwise it adds CHANCE_STEP.
    const wild = offers.find((o) => o.kind === 'wild');
    if (wild.card.special) { S.specialPity = 0; S.shopsNoSpecial = 0; }
    else if (!isReroll) { S.specialPity = Math.min(sp.CHANCE_CAP - sp.SPECIAL_SHOP_BASE, round2(S.specialPity + sp.CHANCE_STEP)); S.shopsNoSpecial = (S.shopsNoSpecial || 0) + 1; }
    return offers;
  }
  // Priced by how much work the card does (config prices), then ± PRICE_JITTER.
  function priceFor(card) {
    const P = C.prices;
    const SP = C.specials.PRICES;
    const [g0, g1] = C.specials.GOLD_VALUES;
    const fixed = P.FIXED[card.op + card.v];
    const base = card.special === 'flip' ? SP.flip
      : card.special === 'double' ? SP.double
      : card.special === 'add' ? SP.add
      : card.special === 'recycle' ? SP.recycle
      : card.special === 'gold' ? SP.goldLow + ((SP.goldHigh - SP.goldLow) * (card.v - g0)) / (g1 - g0)
      : fixed ?? (card.op === '-' ? P.MINUS.base + P.MINUS.perValue * card.v
        : card.op === '+' ? P.PLUS.base + P.PLUS.perValue * card.v : 30);
    const jitter = 1 + (Math.random() * 2 - 1) * (card.special === 'recycle' ? C.specials.RECYCLE_PRICE_JITTER : P.PRICE_JITTER);
    return Math.max(1, Math.round(base * jitter));
  }
  // One card per visit is on sale (rounded down).
  // Every price goes through shopPrice: the sale first, then Bargain Bin (cards), then Shard Magnet, then rounding (BUILD_15 §3.10).
  // BUILD_24 A11: SHOP_PRICE_MULT is applied first, to every price in the shop, rounded; the sale and Bargain Bin work on top of that
  const mulBase = (n) => Math.round(n * C.shop.SHOP_PRICE_MULT);
  const offerWasBase = (i) => mulBase(S.shop.offers[i].price);
  const offerBase = (i) => (i === S.shop.saleIdx ? Math.max(1, Math.floor(offerWasBase(i) * (1 - C.prices.SALE_DISCOUNT))) : offerWasBase(i));
  const offerPrice = (i) => shopPrice(offerBase(i), 'card');
  const offerWas = (i) => shopPrice(offerWasBase(i), 'card'); // the struck-through price of the sale card
  const slotPrice = () => shopPrice(mulBase(C.shop.SLOT_BASE + C.shop.SLOT_STEP * S.slotsBought), 'slot');      // across the run
  const rerollPrice = () => shopPrice(mulBase(C.shop.REROLL_PRICE + C.shop.REROLL_PRICE_STEP * S.shop.rerolls), 'reroll'); // this visit
  const removePrice = () => shopPrice(mulBase(C.shop.REMOVE_PRICE + C.shop.REMOVE_PRICE_STEP * S.removals), 'remove');    // across the run
  const healPrice = () => shopPrice(mulBase(C.shop.HEAL_PRICE), 'heal');
  const relicPriceOf = (t) => shopPrice(mulBase(t.base), 'relic');
  // Every price on the shop screen by key (data-pk), so a change can tick from the old value to the new one (BUILD_16 §4).
  // skip: relics to leave out, to get the prices as they were without them.
  const priceRelicIds = () => S.relics.filter((id) => RELIC_BEHAVIOUR[id] && RELIC_BEHAVIOUR[id].priceRelic);
  function priceMap(skip = null) {
    const sh = S.shop;
    priceSkip = skip;
    try {
      const m = { slot: slotPrice(), reroll: rerollPrice(), heal: healPrice(), remove: removePrice() };
      sh.offers.forEach((o, i) => {
        if (o.sold) return;
        m['offer' + i] = offerPrice(i);
        if (i === sh.saleIdx) m['was' + i] = offerWas(i);
      });
      sh.relics.forEach((t, i) => { if (!t.sold) m['relic' + i] = relicPriceOf(t); });
      return m;
    } finally { priceSkip = null; }
  }
  let priceAnim = 0;
  // from: the prices before the change. hold: the relic ids behind the change; their icons stay lit for the delay and the whole tick.
  function animatePrices(from, hold = []) {
    const items = [...$('shopPanel').querySelectorAll('[data-pk]')]
      .map((el) => ({ el, from: from[el.dataset.pk], to: Number(el.textContent) }))
      .filter((x) => x.from != null && x.from !== x.to);
    if (!items.length || REDUCED_MOTION) return;
    items.forEach((x) => { x.el.textContent = x.from; x.el.classList.add('price-tick'); });
    const token = ++priceAnim;
    const delay = C.shop.SHOP_PRICE_ANIM_DELAY * 1000;
    const dur = C.shop.SHOP_PRICE_ANIM_TIME * 1000;
    const lit = (on) => hold.forEach((id) => document.querySelectorAll(`.relic-bar [data-relic="${id}"]`).forEach((el) => el.classList.toggle('hold', on)));
    lit(true);
    setTimeout(() => {
      if (token !== priceAnim) return;
      const t0 = performance.now();
      const tick = (now) => {
        if (token !== priceAnim) return; // a newer render took over
        const t = Math.max(0, Math.min(1, (now - t0) / dur)); // a frame timestamp can be a hair before t0
        const e = 1 - Math.pow(1 - t, 2); // ease-out: fast at first, the last numbers settle slowly
        items.forEach((x) => { if (x.el.isConnected) { x.el.textContent = t < 1 ? Math.round(x.from + (x.to - x.from) * e) : x.to; if (t >= 1) x.el.classList.remove('price-tick'); } });
        if (t < 1) requestAnimationFrame(tick); else lit(false);
      };
      requestAnimationFrame(tick);
    }, delay);
  }

  function spend(price) {
    if (S.coins < price) {
      S.shop.msg = 'Not enough coins';
      Sound.play('error');
      return false;
    }
    Sound.play('coin');
    S.coins -= price;
    S.shop.msg = '';
    S.shop.good = false;
    return true;
  }

  // The yellow buy button under a card (or in the zoom view). It always shows the card's real
  // price. Greyed with a muted red price when you can't afford it. With a full deck it greys
  // out and reads "Deck full" (price small underneath) until a slot is bought.
  function buyButtonHtml(i) {
    const o = S.shop.offers[i];
    if (o.sold) return '<div class="sold-tag">SOLD</div>';
    const price = offerPrice(i);
    const full = S.deck.length >= S.slots;
    const can = !full && S.coins >= price;
    const sale = i === S.shop.saleIdx;
    // BUILD_24 A3: a full deck keeps the pill as it is (not greyed, no big label); it just does not buy, and a small note sits under the card
    const state = full ? 'aria-disabled="true"' : can ? '' : 'disabled';
    return `<button class="btn buy-btn${full ? ' deckfull' : ''}" data-buy="${i}" ${state}>`
      + `<span class="buy-price"><span class="coin-icon"></span>${sale ? `<s class="was" data-pk="was${i}">${offerWas(i)}</s>` : ''}<span class="amt" data-pk="offer${i}">${price}</span></span>`
      + '</button>';
  }
  const rarityPill = (r) => `<div class="rarity-label rar-${r}">${r}</div>`;

  function buyOffer(i, fromEl) {
    const o = S.shop.offers[i];
    if (!o || o.sold) return;
    const price = offerPrice(i);
    if (S.deck.length >= S.slots || S.coins < price) { Sound.play('error'); return; }
    const rect = fromEl && fromEl.isConnected ? fromEl.stageRect() : null;
    Sound.play('coin');
    S.coins -= price;
    o.sold = true;
    const bought = pipe('modifyPurchasedCard', { card: o.card }, { price }); // Fresh Ink may make it one step stronger
    S.deck.push(bought.card);
    if (bought.from) setTimeout(() => showInkPopup(bought.from, bought.card), T.SLOW);
    S.shop.msg = '';
    S.shop.deckPending = (S.shop.deckPending || 0) + 1;
    closeZoom();
    renderShop();
    renderHud();
    flyToDeck(bought.card, rect);
  }
  // The bought card flies to the deck pile, whose badge then ticks up.
  function flyToDeck(card, rect) {
    const landed = () => {
      if (!S.shop) return;
      S.shop.deckPending = Math.max(0, (S.shop.deckPending || 0) - 1);
      const count = $('shopDeckCount');
      if (!count) return;
      const n = S.deck.length - S.shop.deckPending;
      count.textContent = String(n);
      const fullTag = $('shopPileFull');
      if (fullTag) fullTag.classList.toggle('hidden', n < S.slots);
      restartAnim($('shopPile'), 'bump');
    };
    const target = $('shopPile');
    if (!rect || !target || REDUCED_MOTION) return landed();
    const t = target.stageRect();
    const ghost = cardEl(card);
    ghost.classList.add('card-fly', 'shop-fly');
    Object.assign(ghost.style, { left: rect.left + 'px', top: rect.top + 'px', width: rect.width + 'px', height: rect.height + 'px' });
    ghost.style.setProperty('--cw', rect.width + 'px');
    ghost.style.setProperty('--ch', rect.height + 'px');
    Stage.el.appendChild(ghost);
    fitCardText(ghost);
    const dx = t.left + t.width / 2 - (rect.left + rect.width / 2);
    const dy = t.top + t.height / 2 - (rect.top + rect.height / 2);
    ghost.animate([
      { transform: 'translate(0, 0) scale(1)', opacity: 1 },
      { transform: `translate(${dx * 0.45}px, ${dy * 0.45 - 60}px) scale(.6) rotate(-6deg)`, opacity: 1, offset: 0.5 },
      { transform: `translate(${dx}px, ${dy}px) scale(.2) rotate(-12deg)`, opacity: 0.6 },
    ], { duration: T.SLOW + 200, easing: T.EASE_OUT }).onfinish = () => { ghost.remove(); landed(); };
  }

  // Clicking a shop card zooms it (ZOOM_SCALE) over a dimmed shop so it can be read. It never
  // buys: only the yellow button does. Click outside or press Esc to close.
  function openZoom(i) {
    const o = S.shop.offers[i];
    if (!o || o.sold) return;
    const box = $('shopZoom');
    box.innerHTML = '';
    const wrap = document.createElement('div');
    wrap.className = 'zoom-wrap';
    const card = cardEl(o.card, false, { sale: i === S.shop.saleIdx, long: true });
    const cw = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--cw'));
    const ch = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ch'));
    const zh = Math.max(Stage.H * C.shop.ZOOM_MIN_H_FRAC, Math.min(ch * C.shop.ZOOM_SCALE, Stage.H * C.shop.ZOOM_MAX_H_FRAC)); // BUILD_27 A3: big enough to read on a small screen
    card.style.setProperty('--cw', (zh * cw) / ch + 'px');
    card.style.setProperty('--ch', zh + 'px');
    wrap.appendChild(card);
    wrap.insertAdjacentHTML('beforeend', rarityPill(o.rarity) + buyButtonHtml(i));
    box.appendChild(wrap);
    box.classList.remove('hidden');
    S.shop.zoom = i;
    const btn = wrap.querySelector('.buy-btn');
    if (btn) btn.onclick = (e) => { e.stopPropagation(); buyOffer(i, card); };
    box.onclick = (e) => { if (!e.target.closest('.card, .buy-btn')) closeZoom(); };
    fitCardText(box);
    // BUILD_35: a long sentence (the times card) can still be too tall for its box at the text floor on a short screen: the card then grows (up to ZOOM_GROW_MAX_H_FRAC of the stage height), never the text below the floor
    { let g = zh; const t = () => card.querySelector('.card-text');
      for (let i = 0; i < 14 && t() && t().scrollHeight > t().clientHeight + 1 && g < Stage.H * C.shop.ZOOM_GROW_MAX_H_FRAC - 0.5; i++) { g = Math.min(g * 1.05, Stage.H * C.shop.ZOOM_GROW_MAX_H_FRAC); card.style.setProperty('--cw', (g * cw) / ch + 'px'); card.style.setProperty('--ch', g + 'px'); fitCardText(box); } }
    Sound.play('tick');
    (btn && !btn.disabled ? btn : box).focus?.();
  }
  function closeZoom() {
    const box = $('shopZoom');
    if (!box || box.classList.contains('hidden')) return;
    box.classList.add('hidden');
    box.innerHTML = '';
    if (S.shop) S.shop.zoom = null;
  }

  function buySlot() {
    if (S.slots >= slotCap()) return;
    if (spend(slotPrice())) {
      S.slots++;
      S.slotsBought++;
    }
    renderShop();
    renderHud();
  }
  function reroll() {
    // Free rerolls (BUILD_13 §3.2) go first; they don't raise the price of the paid ones. Rerolls never add pity.
    const lucky = !!S.shop.luckyFree; // Lucky Coin: the first reroll in each shop (BUILD_15), before the perk's
    const free = lucky || S.freeRerolls > 0;
    if (!free && owns('coin_collector')) return; // BUILD_33: Coin Collector: free rerolls only
    if (free || spend(rerollPrice())) {
      emit('onReroll', { shop: S.shop, lucky }); // Lucky Coin pulses when its free reroll is used
      if (lucky) S.shop.luckyFree = false;
      else if (free) { S.freeRerolls--; perkFired('freeRerolls'); }
      else S.shop.rerolls++;
      S.shop.offers = rollShop(true);
      S.shop.saleIdx = pickSaleIndex(S.shop.offers);
    }
    renderShop();
    renderHud();
  }
  function heal() {
    if (S.health >= S.maxHealth) return;
    if (spend(healPrice())) healBy(C.shop.HEAL_AMOUNT); // the HUD's health bar fills and flashes
    renderShop();
    renderHud();
  }
  function leaveShop() {
    closeZoom();
    S.shop = null;
    afterStage();
  }

  // ---------- Rendering ----------
  // Card art lives in one 160 × 224 coordinate space (the base card size) and scales with the
  // card. The panel sits inside an 8px white margin, starts below a white top strip (20%) and
  // rises into a rounded tab in the top centre, with smooth shoulders.
  const CARD_PANEL = 'M8,53 Q8,45 16,45 L36,45 C46,45 46,22 58,22 L102,22 C114,22 114,45 124,45 '
    + 'L144,45 Q152,45 152,53 L152,208 Q152,216 144,216 L16,216 Q8,216 8,208 Z';
  // Shared SVG defs, built once: one pattern shape (a ~16px quilt of diamonds and triangles)
  // coloured per rarity, the panel's faint top inner shadow, and the card-back symbol tile.
  // All colours are theme tokens from style.css.
  (function cardDefs() {
    // The tile is drawn on a 16-unit grid and shown at PATTERN_TILE_PX on a base-size card.
    const tileUnits = (C.cardSize.PATTERN_TILE_PX * 160) / C.cardSize.CARD_W;
    const tile = (r) => `
      <pattern id="pat-${r}" width="${tileUnits}" height="${tileUnits}" viewBox="0 0 16 16" patternUnits="userSpaceOnUse">
        <path d="M8 1 L15 8 L8 15 L1 8 Z" style="fill: var(--rar-${r}-light)"/>
        <path d="M8 5 L11 8 L8 11 L5 8 Z" style="fill: var(--rar-${r}-dark)"/>
        <path d="M0 0 L6 0 L0 6 Z M16 0 L16 6 L10 0 Z M0 16 L0 10 L6 16 Z M16 16 L10 16 L16 10 Z" style="fill: var(--rar-${r}-dark)"/>
      </pattern>`;
    const sym = (ch, x, y) => `<text x="${x}" y="${y}" text-anchor="middle" style="fill: var(--back-symbols); font: 700 9px var(--card-font)">${ch}</text>`;
    const defs = document.createElement('div');
    defs.innerHTML = `
      <svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false">
        <defs>
          ${['common', 'uncommon', 'rare', 'special'].map(tile).join('')}
          <pattern id="pat-back" width="24" height="24" patternUnits="userSpaceOnUse">
            ${sym('+', 6, 9)}${sym('−', 18, 9)}${sym('×', 6, 21)}${sym('÷', 18, 21)}
          </pattern>
          <filter id="nr-inset" x="-5%" y="-5%" width="110%" height="110%">
            <feComponentTransfer in="SourceAlpha" result="inv"><feFuncA type="table" tableValues="1 0"/></feComponentTransfer>
            <feOffset in="inv" dy="2" result="off"/>
            <feGaussianBlur in="off" stdDeviation="1.5" result="blur"/>
            <feFlood style="flood-color: var(--panel-inset)" result="ink"/>
            <feComposite in="ink" in2="blur" operator="in" result="shade"/>
            <feComposite in="shade" in2="SourceAlpha" operator="in"/>
          </filter>
        </defs>
      </svg>`;
    Stage.el.appendChild(defs.firstElementChild);
  })();

  // One template for every card (fight, shop, reward): white card, patterned rarity panel,
  // corner values top-left and top-right, a badge on the tab (× cards), the white number, and
  // a text band under it (× cards). Plain +, − and ÷ cards have no badge and no band.
  // opts.sale: the red SALE badge, part of the card so it scales with hover and zoom.
  // Add's icon: three stacked cards (centre and corners).
  const ADD_ICON = '<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="13" y="4" width="15" height="21" rx="3" transform="rotate(-16 20 15)"/><rect x="12" y="9" width="15" height="21" rx="3"/><rect x="13" y="14" width="15" height="21" rx="3" transform="rotate(16 20 24)"/></svg>';
  // Frost over a frozen card: a wash, frosted edges, thin cracks and a slow glint (all styled from config.restrict.FROZEN_STYLE).
  const ICE_HTML = '<span class="ice" aria-hidden="true"><svg class="ice-cracks" viewBox="0 0 160 224" preserveAspectRatio="none"><path d="M18 52 L46 82 L38 112 L68 140 L60 170 M126 40 L108 74 L132 104 L112 138 M64 214 L88 182 L114 196 M144 156 L122 182 M80 24 L90 52 L76 68"/></svg><span class="ice-glint"></span></span>';
  function cardEl(card, mini = false, opts = {}) {
    const el = document.createElement('div');
    const rarity = rarityOf(card);
    // While Double waits, number cards in hand show their doubled value. The card itself doesn't change.
    const info = valueInfo(card, !!opts.doubled, !!opts.limit, opts.mods);
    const shown = info.v === card.v ? card : { ...card, v: info.v };
    const doubled = info.doubled;
    const label = cardLabel(shown);
    const isMul = card.op === '×';
    const sp = card.special;
    // The text band follows the shown value, so a doubled × card reads ×4 on the number and in the text.
    const CT = C.cardText;
    const key = sp || (isMul ? 'mul' : card.op === '+' ? 'plus' : card.op === '-' ? 'minus' : card.op === '÷' ? 'div' : '');
    const sub = (s) => s.replace(/\{v\}/g, shown.v);
    // One short line on the card (the preview and the zoom show the long lines). The short fallback rides along for fitCardText.
    // BUILD_27 A3: an enlarged card shows the label (bold) and the full sentence together, inside the card
    const text = mini || !key ? '' : opts.long ? `<b class="ct-label">${sub(CT.CARD_LABEL[key])}</b><span class="ct-sent">${CT.CARD_TEXT_LONG[key].map(sub).join('<br>')}</span>` : sub(CT.CARD_LABEL[key]);
    const textShort = mini || !key || opts.long ? '' : sub(CT.CARD_LABEL_SHORT[key]);
    const textMin = mini || !key || opts.long ? '' : sub(CT.CARD_TEXT_MIN[key]);
    const longText = mini || !key ? '' : CT.CARD_TEXT_LONG[key].map(sub).join('<br>'); // the full sentence: shown by hover or hold
    // Badge on the tab: ×N on multiply cards, an icon on specials; Add shows a small +3.
    const badge = sp === 'add' ? '<span class="badge badge-text">+3</span>'
      : sp ? `<span class="badge badge-icon">${SPECIAL_ICON[sp]}</span>`
      : isMul ? `<span class="badge">${label}</span>` : '';
    const corner = sp === 'add' ? ADD_ICON : sp === 'recycle' ? RECYCLE_ICON : label;
    const face = sp === 'add' ? `<span class="face"><span class="add-icon">${ADD_ICON}</span></span>` : sp === 'recycle' ? `<span class="face"><span class="add-icon rec-icon">${RECYCLE_ICON}</span></span>` : `<span class="face">${label}</span>`;
    el.className = `card ${OP_CLASS[card.op]} rar-${rarity}${sp ? ' special sp-' + sp : ''}${mini ? ' mini' : ''}${text ? ' has-text' : ''}${text && opts.long ? ' ct-long' : ''}${opts.frozen ? ' frozen' : ''}`;
    el.dataset.id = card.id;
    el.dataset.label = label;
    if (longText) { el.dataset.long = longText; el.dataset.ctlabel = sub(CT.CARD_LABEL[key]); }
    el.innerHTML = '<svg class="card-art" viewBox="0 0 160 224" preserveAspectRatio="none" aria-hidden="true">'
      + `<path class="panel" d="${CARD_PANEL}"/>`
      + `<path class="panel-pat" d="${CARD_PANEL}" fill="url(#pat-${rarity})"/>`
      + `<path class="panel-inset" d="${CARD_PANEL}" filter="url(#nr-inset)"/>`
      + '</svg>'
      + `<span class="corner tl">${corner}</span><span class="corner tr">${corner}</span>`
      + badge
      + face
      + (text ? `<span class="card-text"${textShort ? ` data-min="${textMin}" data-short="${textShort}" data-main="${text.replace(/"/g, '&quot;')}"` : ''}><span>${text}</span></span>` : '')
      + (opts.frozen ? ICE_HTML : '')
      + (doubled ? '<span class="dbl-tag" aria-label="doubled">×2</span>' : '')
      + (rarity === 'rare' ? '<span class="shine"></span>' : '')
      + (opts.sale ? `<span class="sale-burst" aria-label="On sale"><b>SALE</b><b>−${Math.round(C.prices.SALE_DISCOUNT * 100)}%</b></span>` : '');
    return el;
  }
  // Special-card badge icons: Flip ⇄ (two looping arrows), Gold (a coin), Double (a spark).
  // Recycle: two circling arrows (the face, the corners and, small, the badge)
  const RECYCLE_ICON = '<svg class="rec" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 8a8 8 0 0 0-14 1M5 16a8 8 0 0 0 14-1"/><path d="M19 3v5h-5M5 21v-5h5"/></svg>';
  const SPECIAL_ICON = {
    recycle: RECYCLE_ICON,
    flip: '<svg viewBox="0 0 24 24"><path d="M5 9h12l-3.5-3.5M19 15H7l3.5 3.5"/></svg>',
    gold: '<span class="coin-icon"></span>',
    double: '<svg viewBox="0 0 24 24"><path class="fill" d="M12 2.5l2.4 6.3 6.6.4-5.1 4.2 1.7 6.5L12 16.3l-5.6 3.6 1.7-6.5L3 9.2l6.6-.4z"/></svg>',
  };
  // Card back: navy panel with tiny maths symbols, a thin yellow frame and the NUM RUSH logo.
  function cardBack(cls = '') {
    const el = document.createElement('div');
    el.className = 'card-back' + (cls ? ' ' + cls : '');
    el.innerHTML = '<svg class="card-art" viewBox="0 0 160 224" preserveAspectRatio="none" aria-hidden="true">'
      + '<rect class="back-panel" x="8" y="8" width="144" height="208" rx="8"/>'
      + '<rect x="8" y="8" width="144" height="208" rx="8" fill="url(#pat-back)"/>'
      + '<rect class="back-frame" x="14" y="14" width="132" height="196" rx="4"/>'
      + '</svg><span class="back-logo" aria-hidden="true"><span>NUM</span><span>RUSH</span></span>';
    return el;
  }
  // BUILD_21 §4: card text is never smaller than the text floor. It wraps to at most MAX_LINES inside the band; if the line still does not
  // fit, the short fallback (CARD_LABEL_SHORT) is used. The long lines (preview, zoom) have room because the card is drawn bigger.
  function fitCardText(root) {
    const CT = C.cardText;
    root.querySelectorAll('.card-text').forEach((t) => {
      const inner = t.firstElementChild;
      if (!inner || !inner.textContent) return;
      t.style.fontSize = '';
      t.classList.remove('nofit');
      const card = t.closest('.card');
      if (card && card.classList.contains('ct-long')) { // BUILD_27 A3: an enlarged card shrinks the text to fit, but never under the text floor
        const floor = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--tf')) || 11;
        let fs = parseFloat(getComputedStyle(t).fontSize);
        const full = () => t.scrollHeight > t.clientHeight + 1;
        while (full() && fs > floor) { fs = Math.max(floor, fs - 0.5); t.style.fontSize = fs + 'px'; }
        if (full()) { const sent = t.querySelector('.ct-sent'); if (sent) sent.innerHTML = sent.innerHTML.split('<br>').join(' '); } // at the floor: the sentence runs on as one paragraph
        for (let top = C.cardText.LONG_TOP_PCT; full() && top > 36; top -= 2) { // still too tall: the text block grows upward, and the big number gets smaller
          t.style.top = top + '%';
          if (top < 48) card.style.setProperty('--long-face', '.3');
        }
        return;
      }
      if (t.dataset.main) inner.innerHTML = t.dataset.main;
      const tooTall = () => card && card.offsetHeight > 0 && t.offsetHeight > card.offsetHeight * CT.BAND_MAX_FRAC + 0.5; // BUILD_27 A3: the strip stays slim
      const over = () => t.scrollHeight > t.clientHeight + 1 || t.scrollWidth > t.clientWidth + 1 || inner.offsetWidth > t.clientWidth + 1 || lines(t) > CT.MAX_LINES || tooTall();
      if (t.dataset.short && over()) inner.textContent = t.dataset.short;
      if (t.dataset.min && over()) inner.textContent = t.dataset.min;
      // BUILD_23 A1: if even the one-word form does not fit (a card only a few dozen pixels wide), the label is left off rather than spill out of the card
      t.classList.toggle('nofit', over());
    });
  }
  // how many lines the text takes (its height over one line height)
  function lines(t) {
    const inner = t.firstElementChild;
    const lh = parseFloat(getComputedStyle(t).lineHeight) || parseFloat(getComputedStyle(t).fontSize) * 1.25;
    return Math.round(inner.offsetHeight / lh); // layout units: a fanned (rotated) card still counts its real lines
  }

  // The ghost bar trails the real one, so a hit leaves a fading chunk behind.
  function setHealthDisplay(hp) {
    const pct = (hp / S.maxHealth) * 100;
    $('healthFill').style.width = pct + '%';
    $('healthGhost').style.width = pct + '%';
    $('healthFill').classList.toggle('low', pct <= 30);
    $('healthText').textContent = `${hp} / ${S.maxHealth}`;
  }

  function renderHud(bump = false) {
    $('stage').textContent = `STAGE ${S.stage}${isBoss(S.stage) ? ` · BOSS ${bossNumber(S.stage)}` : ''}`;
    setHealthDisplay(S.health);
    renderPerkBar();
    renderRelicBar();
    $('coinsText').textContent = S.coins - (S.coinsPending || 0);
    const scoreEl = $('score');
    scoreEl.textContent = S.score.toLocaleString();
    fitScore();
    if (bump) restartAnim(scoreEl, 'bump');
  }

  // ---------- Multiplier badge ----------
  // Shows the chain multiplier, or the fight multiplier while ×N boosts are active.
  let multToken = 0;
  function setMult(v) {
    multToken++;
    const el = $('mult');
    el.textContent = fmtMult(v);
    el.classList.toggle('reset', v <= C.scoring.CHAIN_FLOOR);
    el.classList.toggle('boosted', !!(S.fight && !S.fight.over && S.fight.boost > 1));
  }
  // kind: 'boost' (×N played), 'up' (clean zero), 'halved' (slip). Counts old → new.
  function animateMult(from, to, kind) {
    const token = ++multToken;
    const el = $('mult');
    el.classList.toggle('boosted', kind === 'boost');
    el.classList.toggle('reset', to <= C.scoring.CHAIN_FLOOR && kind !== 'boost');
    restartAnim(el, kind === 'halved' ? 'mult-crack' : 'mult-pulse');
    if (kind === 'halved') {
      const b = centerOf(el);
      const tag = fxEl('mult-tag', b.x, b.r.bottom + 6);
      tag.textContent = C.text.chainHalved;
      tag.animate([{ opacity: 0 }, { opacity: 1, offset: 0.15 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }],
        { duration: 1100, easing: 'linear' }).onfinish = () => tag.remove();
    }
    const dur = kind === 'boost' ? T.BASE : T.SLOW;
    const start = performance.now();
    const tick = (now) => {
      if (token !== multToken) return;
      const t = Math.min(1, (now - start) / dur);
      el.textContent = fmtMult(from + (to - from) * (1 - Math.pow(1 - t, 3)));
      if (t < 1) requestAnimationFrame(tick);
      else el.textContent = fmtMult(to);
    };
    if (REDUCED_MOTION) el.textContent = fmtMult(to);
    else requestAnimationFrame(tick);
  }

  function setNumber(n) {
    const numEl = $('enemyNum');
    const str = fmt(n).replace('−', '-'); // pixel font: plain hyphen draws correctly
    numEl.textContent = str;
    numEl.style.setProperty('--len', Math.max(2, str.length));
    numEl.classList.toggle('neg', n < 0);
    numEl.classList.toggle('zero', n === 0);
    updateNearZero(n);
  }
  // BUILD_24 C: while the target is within NEAR_ZERO_PCT of the fight's starting number (at least NEAR_ZERO_MIN, at most NEAR_ZERO_MAX) it swells gently.
  // It stops the moment the number leaves the window or reaches zero; it never runs on the zero burst, and not at all with reduced motion.
  const nearZeroWindow = (start) => { const Z = C.zeroFx; return Math.round(Math.min(Z.NEAR_ZERO_MAX, Math.max(Z.NEAR_ZERO_MIN, Z.NEAR_ZERO_PCT * Math.abs(start)))); };
  let nearAnim = null;
  function updateNearZero(n) {
    const numEl = $('enemyNum');
    const f = S && S.fight;
    const on = !REDUCED_MOTION && !!f && !f.over && n !== 0 && Math.abs(n) <= nearZeroWindow(f.start);
    numEl.classList.toggle('near-zero', on);
    if (on && !nearAnim) {
      const Z = C.zeroFx;
      nearAnim = numEl.animate([{ filter: 'brightness(1)' }, { filter: `brightness(${Z.FX_NEAR_PULSE_BRIGHT})` }, { filter: 'brightness(1)' }], { duration: Z.FX_NEAR_PULSE_MS, iterations: Infinity, easing: 'ease-in-out' });
    } else if (!on && nearAnim) { nearAnim.cancel(); nearAnim = null; }
  }
  // Landing exactly on 0: a short soft burst of light on the number and a small shake of the whole screen (strengths in config.zeroFx).
  function zeroMoment() {
    if (REDUCED_MOTION) return;
    const Z = C.zeroFx;
    const numEl = $('enemyNum');
    numEl.animate([
      { filter: 'brightness(1) drop-shadow(0 0 0 rgba(255, 211, 77, 0))' },
      { filter: `brightness(${Z.FX_ZERO_BURST_BRIGHT}) drop-shadow(0 0 ${Z.FX_ZERO_BURST_GLOW_PX}px rgba(255, 211, 77, .9))`, offset: 0.3 },
      { filter: 'brightness(1) drop-shadow(0 0 0 rgba(255, 211, 77, 0))' },
    ], { duration: Z.FX_ZERO_BURST_MS, easing: 'ease-out' });
    const px = Z.ZERO_SHAKE_PX;
    $('app').animate([
      { translate: '0 0' }, { translate: `${-px}px ${px * 0.4}px`, offset: 0.2 }, { translate: `${px}px ${-px * 0.4}px`, offset: 0.45 },
      { translate: `${-px * 0.5}px 0`, offset: 0.7 }, { translate: '0 0' },
    ], { duration: Z.ZERO_SHAKE_MS, easing: 'ease-out' });
  }

  // keepNumber: leave the big number alone so impact() can animate it.
  // "Hand full" pill: shown while the hand is at HAND_MAX; flashed when a draw is blocked.
  function renderHandFull() {
    const f = S.fight;
    if (!flashHandFull.on) $('handFull').classList.toggle('shown', !!f && f.hand.length >= C.player.HAND_MAX);
  }
  function flashHandFull() {
    const el = $('handFull');
    flashHandFull.on = true;
    el.classList.add('shown');
    clearTimeout(flashHandFull.t);
    flashHandFull.t = setTimeout(() => { flashHandFull.on = false; renderHandFull(); }, C.player.HAND_FULL_MS);
  }

  // BUILD_18 Part 4: the rule banner. It shows big in the centre for RULE_BANNER_INTRO_MS, then slides to its place under the number and stays.
  // Nothing blocks play and no click is needed. Card limit also shows its live counter.
  function renderRuleBanner(f) {
    const el = $('ruleLine');
    if (!f.restrict) { el.classList.add('hidden'); el.dataset.fight = ''; return; }
    el.classList.remove('hidden');
    if (el.dataset.fight !== String(f.id)) {
      el.dataset.fight = String(f.id);
      el.getAnimations().forEach((a) => a.cancel());
      el.title = ruleText(f, 'RULE_LONG'); // BUILD_33: hover shows the whole rule, with the special level's name
      el.innerHTML = `<span class="rb-icon" aria-hidden="true">${ICON.restrict}</span><span class="rb-text">${ruleText(f)}</span><span class="rb-count"></span>`;
      introBanner(el);
    }
    renderCardLimit(f);
  }
  // The banner's sentence with the real numbers of this fight filled in (RULE_TEXT in config).
  function ruleText(f, table = 'RULE_TEXT') {
    return C.restrict[table][f.restrict]
      .replace('{n}', ruleDamage(f.restrict))
      .replace('{limit}', f.limit)
      .replace('{freeze}', C.restrict.FREEZE_COUNT);
  }
  function renderCardLimit(f) {
    const c = $('ruleLine').querySelector('.rb-count');
    if (!c) return;
    c.classList.toggle('hidden', !limited(f));
    if (limited(f)) c.textContent = C.restrict.TEXT.cardsPlayed(Math.min(f.limit, f.played), f.limit);
  }
  function introBanner(el) {
    if (REDUCED_MOTION) return;
    const R = C.restrict;
    requestAnimationFrame(() => {
      const r = el.stageRect();
      if (!r.width) return;
      const big = `translate(${Stage.W / 2 - (r.left + r.width / 2)}px, ${Stage.H / 2 - (r.top + r.height / 2)}px) scale(${Math.min(R.RULE_BANNER_INTRO_SCALE, (Stage.W * 0.92) / r.width)})`; // never wider than the window
      const total = R.RULE_BANNER_INTRO_MS + R.RULE_BANNER_SLIDE_MS;
      el.animate([{ transform: big, opacity: 0 }, { transform: big, opacity: 1, offset: 0.05 }, { transform: big, opacity: 1, offset: R.RULE_BANNER_INTRO_MS / total }, { transform: 'none', opacity: 1 }], { duration: total, easing: 'ease-in-out' });
    });
  }

  function renderFight(fresh = false, keepNumber = false) {
    const f = S.fight;
    if (!keepNumber) {
      fxToken++;
      $('enemyNum').classList.remove('shatter', 'punch', 'punch-big', 'squash', 'rm-fade', 'drained', 'drain-tick');
      setNumber(f.number);
    }

    // e.g. "20 ×2 = 40  (multiplier ×1.50 → ×3.00)". New lines slide in.
    // "Start: N" stays pinned above the list; the list scrolls inside its capped box.
    $('logStart').innerHTML = `Start: <b>${fmt(f.start).replace('−', '-')}</b>`;
    const hist = $('history');
    const line = (h) => {
      if (h.kind === 'adjust') return `<span class="m-special">${RELIC[h.relic].name}</span> <span class="m-note">${C.text.relic.adjustLog[h.relic](h.from, h.to)}</span>`;
      if (h.kind === 'flip') return `<span class="m-special">Flip:</span> ${h.before} → ${h.after}`;
      if (h.kind === 'recycle') return `<span class="m-special">${C.restrict.TEXT.recycleLog}</span>`;
      if (h.kind === 'double') return '<span class="m-special">Double ready</span>';
      if (h.kind === 'add') return `<span class="m-special">Added:</span> ${h.cards.join(', ')}`;
      return `<span class="m-from">${fmt(h.from)}</span> <span class="m-op ${OP_CLASS[h.card.op]}">${cardLabel(h.card)}</span>`
        + (h.doubled ? ` <span class="m-note">(${C.text.doubledNote})</span>` : '')
        + ` = <b class="${h.to === 0 ? 'm-zero' : ''}">${fmt(h.to).replace('−', '-')}</b>`
        + (h.restrictDmg ? ` <span class="m-note m-hit">(−${h.restrictDmg} HP, ${h.restrictWhy || C.restrict.TEXT.logHit})</span>` : '')
        + (h.gold ? ` <span class="m-note m-gold">(+${h.gold} coins)</span>` : '')
        + (h.boost ? `<span class="m-boost">(multiplier ${fmtMult(h.boost.from)} → ${fmtMult(h.boost.to)})</span>` : '');
    };
    hist.innerHTML = f.history.length
      ? f.history.map((h, i) => `<li class="${i >= f.logShown ? 'new' : ''}">${line(h)}</li>`).join('')
      : '';
    f.logShown = f.history.length;
    hist.scrollTop = hist.scrollHeight;
    sizeMoves();

    renderPile(f.draw.length);
    $('enemy').classList.toggle('armed', S.selectedId != null);

    const hand = $('hand');
    // Where each card sat before, so the fan can re-space smoothly (RESPACE_MS).
    const prev = new Map(fresh ? [] : [...hand.children].map((el) => [Number(el.dataset.id), el.stageRect()]));
    const prevIds = new Set(prev.keys());
    hand.innerHTML = '';
    const drawn = [];
    f.hand.forEach((card) => {
      const el = cardEl(card, false, { doubled: !!f.double || limited(f), limit: limited(f), mods: handMods(f), frozen: f.frozen.has(card.id) });
      if (!prevIds.has(card.id)) drawn.push(el);
      if (card.id === S.selectedId) el.classList.add('selected');
      attachDrag(el, card);
      hand.appendChild(el);
    });
    layoutHand();
    fitCardText(hand);
    respace(prev);
    slideFromPile(drawn);
    renderSpecialState();
    renderHandFull();
    // The rule line sits under the number and above the hand (BUILD_09 §8.3).
    renderRuleBanner(f);
  }
  // BUILD_26 A3: the moves panel is tall enough for MOVES_VISIBLE_ROWS plays, but never taller than the free room above the hand; it scrolls, newest at the bottom.
  function sizeMoves() {
    const log = $('mathLog'), hist = $('history');
    if (!log || !hist || log.offsetWidth === 0) return;
    const H = C.hud;
    const root = document.documentElement.style;
    root.setProperty('--moves-max-h', '2000px'); // measure without a cap
    const li = hist.firstElementChild;
    const cs = getComputedStyle(hist);
    const rowH = (li ? li.offsetHeight : parseFloat(cs.fontSize) * 1.3) + (parseFloat(cs.rowGap) || 6);
    const chrome = log.offsetHeight - hist.clientHeight; // title, start line, padding, borders
    const want = chrome + H.MOVES_VISIBLE_ROWS * rowH;
    const top = log.stageRect().top;
    const handTop = (() => { const cards = [...$('hand').querySelectorAll('.card')]; return cards.length ? Math.min(...cards.map((c) => c.stageRect().top)) : Stage.H; })();
    const free = Math.max(H.MOVES_MIN_H || 140, handTop - top - H.ZONE_GAP);
    root.setProperty('--moves-max-h', Math.round(Math.min(want, free)) + 'px');
    hist.scrollTop = hist.scrollHeight;
  }
  window.addEventListener('nr:fit', () => { if (S && S.fight) sizeMoves(); });
  // Cards that stayed in the hand glide from their old spot to their new one.
  function respace(prev) {
    if (REDUCED_MOTION || !prev.size) return;
    $('hand').querySelectorAll('.card').forEach((el) => {
      const was = prev.get(Number(el.dataset.id));
      if (!was) return;
      const now = el.stageRect();
      const dx = was.left + was.width / 2 - (now.left + now.width / 2);
      const dy = was.top + was.height / 2 - (now.top + now.height / 2);
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
      el.animate([{ translate: `${dx}px ${dy}px` }, { translate: '0px 0px' }], { duration: C.handLayout.RESPACE_MS, easing: T.EASE_OUT });
    });
  }

  // A neat, symmetrical fan. Rotation is even and deterministic: the middle card is upright
  // and neighbours are FAN_DEG_PER_CARD apart, within FAN_TOTAL_DEG for the whole hand.
  // Outer cards sit lower along an arc. Overlap grows with the card count (and more if the
  // tray is narrow); past 6 cards they also shrink a little. Never wider than the tray.
  function layoutHand() {
    const hand = $('hand');
    const els = [...hand.children];
    const n = els.length;
    if (!n) return;
    const L = C.handLayout;
    const w = els[0].offsetWidth; // layout width; the scale is visual only
    // BUILD_23 A2: the top-left corner number of every card stays fully visible. A card's step is never less than its corner box; the fan is spread
    // over all the room there is; only if even that is not enough do the cards shrink, slowly, down to CARD_SCALE_MIN (and not further).
    const cornerW = Math.max(...els.map((el) => { const k = el.querySelector('.corner.tl'); return k ? k.offsetLeft + k.offsetWidth : 0; })) + L.CORNER_SLACK;
    const minScale = C.cardSize.CARD_SCALE_MIN / C.cardSize.CARD_SCALE;
    const overlap = Math.max(0, L.OVERLAP_START + Math.min(0, n - L.SHRINK_FROM) * L.OVERLAP_PER_CARD); // fewer cards sit looser; 6 or more keep the base overlap and use the room
    // Keep clear of the deck pile when it sits beside the hand.
    const hr = hand.stageRect();
    const pr = $('deckPile').stageRect();
    const besidePile = pr.width && pr.bottom > hr.top + 10 && pr.top < hr.bottom - 10;
    // On wide screens keep the right side clear for the Surrender button too (same on both
    // sides, so the fan stays centred).
    const pileReserve = besidePile ? Math.max(0, pr.right - hr.left + 12) : 6;
    const bz = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--bz-w')) || 0; // the host badge's corner (BUILD_21 §1)
    const reserve = Math.max(Stage.W > 760 ? Math.max(pileReserve, L.SURRENDER_ZONE_PX) : pileReserve, bz ? bz + 8 : 0);
    const avail = Math.max(w * minScale, hr.width - 2 * reserve);
    const scale = n > 1 ? Math.max(minScale, Math.min(1, avail / ((n - 1) * cornerW + 1.1 * w))) : 1;
    const cw = w * scale;
    const stepX = n > 1 ? Math.min(cw * (1 - overlap), (avail - cw * 1.1) / (n - 1)) : 0;
    const mid = (n - 1) / 2;
    const deg = n > 1 ? Math.min(L.FAN_DEG_PER_CARD, L.FAN_TOTAL_DEG / (n - 1)) : 0;
    // One circular arc: each card turns by the same angle step and sits on the circle at that
    // angle, so neighbours are the same distance apart along the arc (chord = stepX).
    const rad = (deg * Math.PI) / 180;
    const R = rad > 0 ? stepX / (2 * Math.sin(rad / 2)) : 0;
    const xs = els.map((_, i) => (rad > 0 ? R * Math.sin((i - mid) * rad) : (i - mid) * stepX));
    const ys = els.map((_, i) => (rad > 0 ? R * (1 - Math.cos((i - mid) * rad)) : 0));
    const vis = Math.max(0.2, Math.min(1, stepX / cw - L.LABEL_VIS_MARGIN)); // BUILD_33: the share of a card the next card leaves uncovered
    els.forEach((el, i) => {
      el.style.setProperty('--vis', i === n - 1 ? '1' : vis.toFixed(3)); // the last card is fully visible
      el.style.setProperty('--rot', ((i - mid) * deg).toFixed(4) + 'deg');
      el.style.scale = scale === 1 ? '' : String(scale);
      el.style.marginLeft = i === 0 ? '0px' : (xs[i] - xs[i - 1] - w).toFixed(2) + 'px';
      el.style.top = ys[i].toFixed(2) + 'px';
    });
  }
  window.addEventListener('nr:fit', () => {
    sizeCards();
    if (S && S.fight) { layoutHand(); fitCardText($('hand')); }
  });
  window.addEventListener('nr:fit', () => { if (S && S.fight) { layoutHand(); fitCardText($('hand')); } });

  // New cards slide in from the deck pile, flipping from back to front on the way
  // (rotateY, DRAW_FLIP_MS): the back turns edge-on, then the face turns in.
  function slideFromPile(els) {
    if (!els.length) return;
    if (REDUCED_MOTION) {
      els.forEach((el) => el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: T.BASE }));
      return;
    }
    const p = $('pile').stageRect();
    const px = p.left + p.width / 2;
    const py = p.top + p.height / 2;
    const ms = C.handLayout.DRAW_FLIP_MS;
    els.forEach((el, i) => {
      const r = el.stageRect();
      const rot = el.style.getPropertyValue('--rot') || '0deg';
      const dx = px - (r.left + r.width / 2);
      const dy = py - (r.top + r.height / 2);
      const pv = 'perspective(800px) ';
      const opts = { duration: ms, delay: i * 50, easing: 'linear' };
      el.animate(
        [
          { transform: `${pv}translate(${dx}px, ${dy}px) scale(.55) rotateY(0deg)`, easing: 'ease-in' },
          { transform: `${pv}translate(${dx * 0.45}px, ${dy * 0.45}px) scale(.8) rotateY(90deg)`, offset: 0.5 },
          { transform: `${pv}translate(${dx * 0.45}px, ${dy * 0.45}px) scale(.8) rotateY(-90deg)`, offset: 0.5, easing: 'ease-out' },
          { transform: `${pv}translate(0px, 0px) scale(1) rotate(${rot}) rotateY(0deg)` },
        ],
        { ...opts, fill: 'backwards' }
      );
      const cover = cardBack('flip-cover');
      el.appendChild(cover);
      cover.animate([{ opacity: 1 }, { opacity: 1, offset: 0.5 }, { opacity: 0, offset: 0.5 }, { opacity: 0 }], { ...opts, fill: 'both' })
        .onfinish = () => cover.remove();
    });
  }

  // Face-down pile of card backs that thins as the deck empties (deckPile.BACKS): 4 backs at
  // 5+ cards, 2 at 2-4, 1 at 1, and an empty dashed outline at 0. Each back sits 2px further
  // down-right than the one above it.
  function renderPile(count) {
    const pile = $('pile');
    const countEl = $('pileCount');
    const tier = C.deckPile.BACKS.find((t) => count >= t.from);
    const layers = tier ? tier.backs : 0;
    pile.innerHTML = '';
    pile.classList.toggle('empty', count === 0);
    for (let i = 0; i < layers; i++) {
      const back = cardBack();
      back.style.setProperty('--i', layers - 1 - i); // bottom card = most offset; top card last
      pile.appendChild(back);
    }
    if (countEl.textContent !== String(count)) restartAnim(countEl, 'bump');
    countEl.textContent = count;
    countEl.classList.toggle('low', count <= 1);
    $('pileLabel').textContent = count === 1 ? 'CARD LEFT' : 'CARDS LEFT';
  }

  // Lines appear one after another (resultLineMs apart), numbers count up, then the totals.
  // The chain line also animates the HUD badge; the coins line flies coins to the counter.
  let resultToken = 0;
  // BUILD_35 A: the one receipt's layout is chosen by measuring. One column if it fits the screen's height; otherwise the row and section gaps are tightened in steps (never the text), and if that is not enough
  // two columns (the receipt on the left, the big number, coins, shards and the button on the right). data-layout says which one a size uses. The big number shrinks to its box (never under SCORE_MIN_K x the row text).
  function fitBig(rc) {
    const row = rc.querySelector('.rc-big');
    if (!row) return;
    row.style.removeProperty('--rc-bn-fs');
    const num = row.querySelector('.rc-bn');
    let fs = parseFloat(getComputedStyle(num).fontSize);
    const floor = C.receipt.SCORE_MIN_K * parseFloat(getComputedStyle(row).fontSize); // still the largest line: SCORE_MIN_K times the row text
    for (let i = 0; i < 60 && row.scrollWidth > row.clientWidth + 0.5 && fs > floor; i++) { fs -= 2; row.style.setProperty('--rc-bn-fs', fs + 'px'); }
  }
  function fitReceipt(p) {
    const rc = p.querySelector('.rc');
    if (!rc) return;
    const RC = C.receipt;
    p.style.width = ''; p.style.minWidth = ''; p.style.maxHeight = 'none';
    const top = parseFloat($('result').style.paddingTop) || 0, Zn = C.hud.BADGE_SAFE_ZONE;
    // the popup keeps clear of the host's badge in the bottom right corner: if it reaches that corner's columns it is moved left until it clears them (when there is room on the left); only if it cannot,
    // it ends above the badge zone instead (all in screen px: the stage may be letterboxed)
    const fits = () => {
      p.style.marginRight = '';
      let g = RESULT_BOTTOM_GAP;
      const pr = p.getBoundingClientRect(), zl = Stage.vw - Zn.w;
      if (pr.right > zl) {
        const over = pr.right - zl + 2;
        if (pr.left - over >= 4) p.style.marginRight = (2 * over) / Stage.scale + 'px';
        else g = Math.max(RESULT_BOTTOM_GAP, Stage.H - (Stage.vh - Zn.h - Stage.oy) / Stage.scale + 6);
      }
      $('result').style.paddingBottom = g + 'px';
      return p.offsetHeight <= Stage.H - top - g + 0.5 && p.offsetWidth <= Stage.W - 2 * C.ui.POPUP_SIDE_MARGIN + 0.5;
    };
    const settle = (layout, k) => { rc.dataset.layout = layout; p.dataset.layout = layout; p.style.setProperty('--rc-k', k); fitBig(rc); oneLineButtons(p, true, Stage.tfr); oneLineButtons(p, false, Stage.tfr); fitBig(rc); return fits(); };
    let ok = false;
    for (const layout of ['one', 'two']) { for (const k of RC.ROW_GAP_STEPS) { if ((ok = settle(layout, k))) break; } if (ok) break; }
    if (!ok) settle('two', RC.ROW_GAP_STEPS[RC.ROW_GAP_STEPS.length - 1]);
    p.dataset.layout = rc.dataset.layout;
    p.dataset.fits = ok ? '1' : '0';
  }
  window.addEventListener('nr:fit', () => { if (!$('result').classList.contains('hidden')) { placeResult(); fitReceipt($('resultPanel')); } });
  // how far the popup keeps clear of the top and the bottom: the HUD's margin, or the bottom of the HUD's rows when they reach lower
  function resultMargin() {
    let low = 0;
    document.querySelectorAll('#hudIcons .perk-ico, #hudIcons .relic-more, #hudIconsR .relic-ico, #hudIconsR .relic-more, #scoreTab').forEach((e) => { const r = e.stageRect(); if (r.width) low = Math.max(low, r.bottom); }); // BUILD_35 A: the score tab hangs below the bar, the popup starts under it
    return Math.max(C.ui.RESULT_MARGIN_PX, Math.ceil(low) + 8);
  }
  // the popup is centred between the HUD's rows (top) and a small gap (bottom); fitPanel gets the average of the two as its symmetric margin
  const RESULT_BOTTOM_GAP = 16;
  function placeResult() {
    const top = resultMargin();
    $('result').style.paddingTop = top + 'px';
    $('result').style.paddingBottom = RESULT_BOTTOM_GAP + 'px';
    return (top + RESULT_BOTTOM_GAP) / 2;
  }
  function showResult(r) {
    updateNearZero(0); // the pulse ends with the fight
    const p = $('resultPanel');
    const Z = C.text.resultUI;
    // BUILD_35 A: ONE receipt for every result popup (win, boss win, loss, Surrender): a column of rows, the label on the left and the number on the right. Every number is the fight's own.
    const row = (k, v, cls = '', attrs = '') => `<div class="rc-row r-line ${cls}" ${attrs}><span>${k}</span><span>${v}</span></div>`;
    const small = (t, cls = '') => `<div class="rc-sub r-line ${cls}">${t}</div>`;
    // the ONE Coins number: the fight's coins, the Gold card and what coin relics paid, with one small line for each source that applies
    const xs = (r.extra || []).filter((x) => x.n > 0);
    const gold = r.gold || 0;
    const coinTotal = (r.coins || 0) + gold + xs.reduce((a, x) => a + x.n, 0);
    const src = [...(r.coinSrc || []), ...(gold ? [{ name: Z.goldSrc, n: gold }] : []), ...xs.map((x) => ({ name: x.k, n: x.n }))];
    const coinsRows = coinTotal
      ? row(Z.coinsLabel, `<span class="coin-amt">+<span class="coin-icon"></span>${coinTotal}</span>`, 'rc-coins', `data-fly="1" data-coins="${coinTotal}"`) + src.map((s) => small(Z.includes(s.n, s.name), 'rc-inc')).join('')
      : '';
    const shardRow = !metaOk ? '' : r.win ? (r.shard && r.shard.n ? row(Z.shardsLabel, `<span class="shard-amt">+${shardIco()}${r.shard.n}</span>`, 'rc-shards') : '') : row(Z.shardsLabel, Z.noShards, 'rc-shards none');
    const bonusRow = r.bonus ? bonusLineHtml(r.bonus, 'r-line') : '';
    let main, zeroBtn = false;
    if (r.win) {
      zeroBtn = true;
      const ZF = C.zeroFx;
      const burst = REDUCED_MOTION ? '' : `<span class="z-burst" aria-hidden="true">${Array.from({ length: ZF.SPARKLE_COUNT }, (_, i) => {
        const ang = (360 / ZF.SPARKLE_COUNT) * i + rand(-10, 10), d = rand(ZF.SPARKLE_DIST_MIN, ZF.SPARKLE_DIST_MAX);
        return `<i style="--dx:${(Math.cos(ang * Math.PI / 180) * d).toFixed(0)}px;--dy:${(Math.sin(ang * Math.PI / 180) * d * 0.55).toFixed(0)}px;--s:${rand(ZF.SPARKLE_SIZE_MIN, ZF.SPARKLE_SIZE_MAX).toFixed(0)}px;--dl:${Math.round(rand(0, ZF.SPARKLE_DELAY_MAX))}ms"></i>`;
      }).join('')}</span>`;
      const subtotal = r.base + r.n * r.c;
      // the one small line under Multiplier: only when a times card was played (the top bar shows the win streak's multiplier, this popup the one used in this fight)
      const t = r.times && r.times.reduce((a, b) => a * b, 1) === r.boost ? r.times : [r.boost];
      const mparts = r.boost > 1 ? small(`${Z.streakPart} ${fmtMult(r.chainBefore)} · ${t.length > 1 ? Z.timesMany : Z.timesOne} ${t.map((v) => '×' + fmtBoost(v)).join(' ')}`, 'rc-mparts') : '';
      const atMax = C.scoring.CHAIN_MAX != null && r.chainAfter >= C.scoring.CHAIN_MAX;
      main = `
        ${burst}<h2 class="rc-title good">${Z.zero}</h2>
        <span class="r-line r-chain" data-chain="up" aria-hidden="true"></span>
        <div class="rc-body">
          <div class="rc-lines">
            ${row(r.boss ? Z.bossRow : Z.stageRow(r.stage), r.base.toLocaleString(), 'rc-base')}
            ${row(Z.cardsLeft, Z.cardsLeftValue(r.n, r.c), 'rc-left')}
            ${row(Z.subtotal, subtotal.toLocaleString(), 'rc-subtotal')}
            ${row(Z.multLabel, fmtMult(r.M), 'rc-mult')}${mparts}
          </div>
          <div class="rc-main">
            <div class="rc-row rc-big r-line" data-count="${r.points}" data-prefix=""><span>${Z.scoreLabel}</span><span class="rc-bn">${r.points.toLocaleString()}</span></div>
            ${coinsRows}${shardRow}
            ${r.ruleCost ? small(Z.ruleCost(r.ruleCost), 'rc-rulecost rc-wrap') : ''}
            ${bonusRow}
            ${small(Z.nextStarts(fmtMult(r.chainAfter), atMax), 'rc-next-line')}
            <button class="btn rc-next" id="resultNext">${nextLabel()}</button>
          </div>
        </div>`;
    } else {
      const dmgTotal = r.dmg + (r.below || 0);
      const mult = r.chainAfter !== r.chainBefore ? row(Z.multHalved, Z.multHalvedValue(fmtMult(r.chainBefore), fmtMult(r.chainAfter)), 'rc-mult') : '';
      main = `
        <h2 class="rc-title bad">${r.reason}</h2>
        <span class="r-line r-chain" data-chain="halved" aria-hidden="true"></span>
        <div class="rc-body">
          <div class="rc-lines">
            ${row(Z.enemyNumber, fmt(r.leftover), 'rc-enemy')}
            <div class="rc-row rc-dmg r-line" data-count="${dmgTotal}" data-prefix="" data-suffix=" HP"><span>${Z.damageTaken}</span><span>${Z.hpValue(dmgTotal)}</span></div>
            ${r.below ? small(Z.belowInc(r.below), 'rc-inc') : ''}
            ${row(Z.hpLeft, Z.hpLeftValue(r.health, r.maxHealth), 'rc-hp')}
            ${mult}
          </div>
          <div class="rc-main">
            ${coinsRows}${shardRow}
            ${small(Z.ruleLine, 'rc-rule rc-wrap')}
            <button class="btn rc-next r-line" id="resultNext">${nextLabel()}</button>
          </div>
        </div>`;
    }
    p.innerHTML = `<div class="r-view r-main rc" id="rMain" data-layout="one">${main}</div>`;
    p.classList.remove('zero-popup', 'loss-popup', 'det-open');
    p.classList.add('rc-panel');
    p.classList.toggle('rc-win', r.win);
    // The reward card: the real card, standard size, hidden until its line comes in and it flips over.
    const rewardSlot = p.querySelector('.rw-card');
    if (rewardSlot && r.bonus && r.bonus.reward) {
      const rc = mountRewardCard(p, r.bonus.reward);
      if (rc) rc.style.opacity = '0';
    }
    $('result').classList.remove('hidden');
    syncHudTop(); // the HUD goes on top of the popup, its rows to one top row each
    // A tall panel (the reward card adds height) shrinks to fit the window instead of scrolling.
    if (rewardSlot) fitCardText(rewardSlot);
    $('mult').classList.add('lift'); // keep the badge and coins readable above the dim
    $('coins').classList.add('lift');
    const btn = $('resultNext');
    btn.onclick = advance;
    placeResult(); // the popup sits between the HUD's rows and a small gap at the bottom
    fitReceipt(p);   // BUILD_35 A: one column, or two on a short screen (data-layout), measured
    { const tt = p.querySelector('.rc-title'), bu = p.querySelector('.z-burst'); if (tt && bu) bu.style.top = (tt.offsetTop + tt.offsetHeight / 2) + 'px'; } // the sparkle burst is centred behind "ZERO!" (it takes no room in the layout)

    const token = ++resultToken;
    const lines = [...p.querySelectorAll('.r-line')];
    const ZF = C.zeroFx;
    const gap = r.win ? (REDUCED_MOTION ? 0 : ZF.LINE_STAGGER_MS) : T.resultLineMs; // BUILD_28 C3: the ZERO popup's lines come in quickly (all at once with reduced motion)
    if (r.win) btn.focus(); // the Next button is usable from the first frame
    lines.forEach((el, i) => setTimeout(() => {
      if (token !== resultToken) return;
      el.classList.add('in');
      if (el.dataset.count) countUp(el, r.win ? ZF.COUNT_MS : 0);
      const reward = el.classList.contains('bonus-line') ? el.querySelector('.rw-card .card') : null;
      if (reward) {
        Sound.play('card');
        if (REDUCED_MOTION) reward.style.opacity = '1';
        else {
          const spin = reward.animate([{ transform: 'perspective(900px) rotateY(90deg)', opacity: 0 }, { transform: 'perspective(900px) rotateY(0deg)', opacity: 1 }], { duration: C.bonus.REWARD_REVEAL_MS, easing: T.EASE_OUT, fill: 'forwards' });
          spin.onfinish = () => { reward.style.opacity = '1'; spin.cancel(); };
        }
      }
      if (el.dataset.fly) { // BUILD_28 C3: coin and shard icons fly to the top bar
        const fo = { ms: ZF.FLY_MS, stagger: ZF.FLY_STAGGER_MS, max: ZF.FLY_ICONS, bumpLast: true };
        setTimeout(() => {
          if (token !== resultToken) return;
          if (el.dataset.coins) flyCoins(el.querySelector('.coin-icon'), Number(el.dataset.coins), fo);
          if (r.win && r.shard && r.shard.n) flyShards(p.querySelector('.rc-shards .shard-ico'), Math.min(ZF.FLY_ICONS, r.shard.n), fo);
        }, REDUCED_MOTION ? 0 : ZF.FLY_START_MS);
      } else if (el.dataset.coins) flyCoins(el.querySelector('.coin-icon'), Number(el.dataset.coins));
      if (el.dataset.chain) {
        if (r.chainFx) chainFx(p);
        animateMult(r.chainBefore, r.chainAfter, el.dataset.chain);
        Sound.play(el.dataset.chain === 'up' ? 'step' : 'error');
      }
      if (el === btn) btn.focus();
    }, i * gap));
  }
  // The bonus fight block on the finish screens (BUILD_14 §4.3): a win shows the reward that was won, a loss says there is none.
  function cardName(card) {
    const X = C.text;
    const base = card.special ? (card.special === 'gold' ? `Gold ${cardLabel(card)}` : X.cardNames[card.special]) : cardLabel(card);
    return `${base} · ${X.rarityNames[card.rarity]}`;
  }
  // The reward as a tile's contents (BUILD_14 §4.2): a card is the real card (mounted afterwards); the rest an icon and the amount.
  function rewardArtHtml(rw) {
    const R = C.text.bonusReward;
    const col = C.treasure.ICON_COLORS;
    if (rw.kind === 'coins') return `<span class="coin-icon big"></span><b class="rw-amt">${R.coins(rw.coins)}</b>`;
    if (rw.kind === 'health') return `<span class="rw-ico" style="--tc:${col.heart}">${ICON.heart}</span><b class="rw-amt">${R.health(rw.hp)}</b>`;
    if (rw.kind === 'slot') return `<span class="rw-ico" style="--tc:${col.slot}">${ICON.slot}</span><b class="rw-amt">${R.slot}</b>`;
    return '<div class="rw-card"></div>';
  }
  function mountRewardCard(root, rw, max = 1) {
    const slot = root.querySelector('.rw-card');
    if (!slot || !rw.card) return null;
    const el = cardEl(rw.card);
    slot.appendChild(el);
    if (max > 1) fitOne(slot, el, max);
    return el;
  }
  function bonusLineHtml(b, cls = '') {
    const T = C.text.bonus;
    const R = C.text.bonusReward;
    if (!b.won) return `<div class="bonus-line lost ${cls}">${T.lost}</div>`;
    const rw = b.reward;
    return `<div class="bonus-line won ${cls}" ${rw.kind === 'coins' ? `data-coins="${rw.coins}"` : ''}>
      <div class="bonus-head">${R.won}</div>
      <div class="bonus-reward rw-${rw.kind}">${rewardArtHtml(rw)}${rw.card ? `<div class="bonus-card-name">${cardName(rw.card)}</div>` : ''}</div>
    </div>`;
  }
  // Count a result value up from 0 over one line's time.
  function countUp(el, ms = 0) {
    const span = el.lastElementChild;
    const to = Number(el.dataset.count);
    const prefix = el.dataset.prefix || '';
    const suffix = el.dataset.suffix || '';
    if (REDUCED_MOTION) return;
    const start = performance.now();
    const dur = ms || Math.max(T.FAST, T.resultLineMs * 2);
    const tick = (now) => {
      const t = Math.min(1, (now - start) / dur);
      span.textContent = prefix + Math.round(to * t).toLocaleString() + suffix;
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
  // A few coins fly from the result line to the HUD counter, which ticks up as they land.
  // Each flight only clears its own coins from the pending total, so Gold coins and the
  // fight's coins can be in the air one after the other.
  function flyCoins(fromEl, amount, o = {}) {
    let left = amount;
    const finish = () => { S.coinsPending = Math.max(0, S.coinsPending - left); left = 0; renderHud(); };
    if (!fromEl || REDUCED_MOTION || !amount) return finish();
    const a = fromEl.stageRect();
    const target = $('coins').querySelector('.coin-icon').stageRect();
    const n = Math.min(o.max || 6, amount);
    const share = Math.floor(amount / n);
    let landed = 0;
    Sound.play('coin');
    for (let i = 0; i < n; i++) {
      const c = fxEl('coin-icon coin-fly', a.left + a.width / 2, a.top + a.height / 2);
      c.animate(
        [
          { transform: 'translate(-50%,-50%) scale(1)' },
          { transform: `translate(calc(-50% + ${(target.left - a.left) * 0.5}px), calc(-50% + ${(target.top - a.top) * 0.5 - 40}px)) scale(1.2)`, offset: 0.5 },
          { transform: `translate(calc(-50% + ${target.left - a.left}px), calc(-50% + ${target.top - a.top}px)) scale(.8)` },
        ],
        { duration: o.ms || T.SLOW + 200, delay: i * (o.stagger != null ? o.stagger : 70), easing: T.EASE_OUT, fill: 'backwards' }
      ).onfinish = () => {
        c.remove();
        landed++;
        const step = landed === n ? left : Math.min(left, share);
        left -= step;
        S.coinsPending = Math.max(0, S.coinsPending - step);
        $('coinsText').textContent = S.coins - S.coinsPending;
        if (!o.bumpLast || landed === n) restartAnim($('coins'), 'bump'); // the ZERO popup bumps the counter once, when the last coin lands (so everything is done within a second)
        if (landed === n) finish();
      };
    }
  }

  // BUILD_28 D2: a chain of CHAIN_FX_MIN or more: a short punchy sound (only if sound effects are on) and a subtle pulse on the chain tag (not with reduced motion)
  function chainFx(panel) {
    if (Sound.sfx) Sound.play('chain');
    if (REDUCED_MOTION) return;
    const M = C.moments;
    [panel && panel.querySelector('.z-chain'), $('mult')].forEach((el) => {
      if (!el) return;
      el.style.setProperty('--cfx-ms', M.CHAIN_FX_MS + 'ms'); el.style.setProperty('--cfx-s', M.CHAIN_FX_SCALE); el.style.setProperty('--cfx-glow', M.CHAIN_FX_GLOW);
      restartAnim(el, 'chain-fx');
    });
  }
  // BUILD_28 D2: "New best!" bursts just under the score, once per run
  function showNewBest() {
    const M = C.moments;
    const tab = $('scoreTab').stageRect();
    const el = fxEl('newbest-burst', tab.left + tab.width / 2, tab.bottom + M.NEW_BEST_GAP);
    el.textContent = C.text.end.newBest;
    el.style.setProperty('--nb-ms', M.NEW_BEST_MS + 'ms'); el.style.setProperty('--nb-rise', M.NEW_BEST_RISE + 'px'); el.style.setProperty('--nb-s', M.NEW_BEST_SCALE);
    if (REDUCED_MOTION) el.classList.add('still');
    Sound.play('step');
    setTimeout(() => el.remove(), M.NEW_BEST_MS + 80);
  }
  // BUILD_28 C3: a few shard icons fly from the popup up to the top bar (they are banked, so there is no counter to tick) and fade as they arrive
  function flyShards(fromEl, count, o) {
    if (!fromEl || REDUCED_MOTION || !count) return;
    const a = fromEl.stageRect();
    const target = $('coins').stageRect();
    for (let i = 0; i < count; i++) {
      const s = fxEl('shard-ico shard-fly', a.left + a.width / 2, a.top + a.height / 2);
      s.animate(
        [
          { transform: 'translate(-50%,-50%) scale(1)', opacity: 1 },
          { transform: `translate(calc(-50% + ${(target.left - a.left) * 0.5}px), calc(-50% + ${(target.top - a.top) * 0.5 - 40}px)) scale(1.15)`, opacity: 1, offset: 0.55 },
          { transform: `translate(calc(-50% + ${target.left + target.width / 2 - a.left - a.width / 2}px), calc(-50% + ${target.top + target.height / 2 - a.top - a.height / 2}px)) scale(.6)`, opacity: 0 },
        ],
        { duration: o.ms, delay: i * o.stagger, easing: T.EASE_OUT, fill: 'backwards' }
      ).onfinish = () => s.remove();
    }
  }

  function nextLabel() {
    if (S.runEnd) return 'See results';
    const t = typeOf(S.stage + 1);
    return t === 'boss' ? 'Face the boss' : t === 'shop' ? 'To the shop' : t === 'question' ? 'Enter the room' : C.text.resultUI.nextFight;
  }

  // The shop fits on one screen: a slim header (title, coins), the five cards for sale at
  // fight size with a rarity pill and a yellow buy button under each, a slim row of four
  // service tiles, and a bottom bar with the deck pile, the rare-chance note and "Leave shop".
  // If the window is short it scales down evenly instead of scrolling (fitShop).
  let pileTipTimer = 0;
  function renderShop(from = null, hold = []) {
    const sh = S.shop;
    const X = C.text.shopUI;
    priceAnim++; // a render in the middle of a price tick ends it (the new numbers are already right)
    const priced = (n, pk) => `<span class="coin-icon"></span><span data-pk="${pk}">${n}</span>`;
    const full = S.deck.length >= S.slots;
    const canSlot = S.slots < slotCap();
    const removeIcon = '<svg viewBox="0 0 24 24"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 9l6 6M15 9l-6 6"/></svg>';
    // BUILD_22 C: a small service tile shows only its name and its price (or a short state). The whole tile is the button.
    const svc = (act, name, cost, text = '', blocked = false) => {
      const free = !!text || blocked;
      const off = blocked || (!free && (cost == null || S.coins < cost));
      const glow = act === 'slot' && !off && full && cost != null; // BUILD_26 A5: a soft yellow glow while the deck is full and the slot can be bought
      return `<button class="s22-svc${glow ? ' glow' : ''}" data-act="${act}" data-svc="${act}" ${off ? 'disabled' : ''}><span class="what">${name}</span><span class="price">${blocked ? X.reroll.blocked : free ? text : cost == null ? X.slot.max : priced(cost, act)}</span></button>`;
    };
    const tooSmall = S.deck.length <= C.shop.MIN_DECK_SIZE;
    const rp = tooSmall ? null : removePrice();
    const backs = Array.from({ length: 4 }, (_, i) => `<span class="pile-back" style="--i:${3 - i}"></span>`).join('');
    const freeReroll = S.freeRerolls > 0 || S.shop.luckyFree ? C.text.meta.freeReroll(S.freeRerolls + (S.shop.luckyFree ? 1 : 0)) : '';
    const removeOff = tooSmall || (rp != null && rp > 0 && S.coins < rp);
    const p = $('shopPanel');
    p.innerHTML = `
      <div class="shop-inner shop22" id="shopInner">
        <div class="s22-cards" id="offers"></div>
        <div class="s22-bottom">
          <div class="s22-left">
            ${svc('slot', X.slot.name, canSlot ? slotPrice() : null)}
            ${svc('reroll', X.reroll.name, rerollPrice(), freeReroll, !freeReroll && owns('coin_collector'))}
          </div>
          ${relicShelfHtml()}
          <div class="s22-remove">
            <button class="s22-removetile" data-act="remove" data-svc="remove" ${removeOff ? 'disabled' : ''}>
              <span class="what">${X.remove.name}</span>
              <span class="svc-icon" aria-hidden="true">${removeIcon}</span>
              <span class="desc">${tooSmall ? X.remove.tooFew : X.remove.desc(S.deck.length)}</span>
              <span class="price">${tooSmall ? '' : rp === 0 ? C.text.relic.fire.free : priced(rp, 'remove')}</span>
            </button>
          </div>
        </div>
        <div class="s22-foot">
          <div class="s22-foot-left">
            <button class="shop-pile" id="shopPile" title="See your deck" aria-label="Your deck: ${S.deck.length} cards, ${S.slots} slots. Open the deck viewer.">
              <span class="pile-stack">${backs}</span>
              <span class="pile-badge" id="shopDeckCount">${S.deck.length - (sh.deckPending || 0)}</span>
              <span class="pile-full${S.deck.length - (sh.deckPending || 0) >= S.slots ? '' : ' hidden'}" id="shopPileFull">${X.pileFull}</span>
              <span class="pile-tip hidden" id="pileTip" role="tooltip"></span>
            </button>
            <div class="shop-note"><div class="shop-msg ${sh.good ? 'good' : ''}">${sh.msg || ''}</div></div>
          </div>
          <button class="btn btn-leave" data-act="continue">${X.leave}</button>
        </div>
      </div>`;
    // The pile's backs are real card backs.
    p.querySelectorAll('.pile-back').forEach((slot) => {
      const back = cardBack();
      back.style.setProperty('--i', slot.style.getPropertyValue('--i'));
      slot.replaceWith(back);
    });

    const offers = p.querySelector('#offers');
    sh.offers.forEach((o, i) => {
      const wrap = document.createElement('div');
      const sale = i === sh.saleIdx;
      wrap.className = 'offer' + (o.sold ? ' sold' : '');
      if (sale && !o.sold) offers.classList.add('has-sale');
      const card = cardEl(o.card, false, { sale: sale && !o.sold });
      if (!o.sold) {
        card.tabIndex = 0;
        card.setAttribute('role', 'button');
        card.setAttribute('aria-label', `Look at ${cardLabel(o.card)}`);
        card.onclick = () => openZoom(i);
        card.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openZoom(i); } };
      } else {
        card.insertAdjacentHTML('beforeend', '<span class="sold-stamp">SOLD</span>');
      }
      wrap.appendChild(card);
      wrap.insertAdjacentHTML('beforeend', rarityPill(o.rarity) + buyButtonHtml(i) + `<div class="deckfull-note">${full && !o.sold ? X.deckFullNote : ''}</div>`); // the note's line is always there, so the row never moves
      const btn = wrap.querySelector('.buy-btn');
      if (btn) btn.onclick = () => buyOffer(i, card);
      offers.appendChild(wrap);
    });
    fitCardText(offers);

    p.querySelectorAll('[data-act]').forEach((b) => {
      b.onclick = { slot: buySlot, reroll, heal, remove: () => showDeck('remove'), continue: leaveShop }[b.dataset.act];
    });
    // BUILD_24 A2: a tap shows "10 of 16 cards"; a tap while it shows opens the deck
    $('shopPile').onclick = () => {
      const tip = $('pileTip');
      if (!tip.classList.contains('hidden')) { tip.classList.add('hidden'); return showDeck(); }
      tip.textContent = X.pileTip(S.deck.length - (sh.deckPending || 0), S.slots);
      tip.classList.remove('hidden');
      clearTimeout(pileTipTimer);
      pileTipTimer = setTimeout(() => tip.classList.add('hidden'), 2200);
    };
    p.querySelectorAll('[data-ri]').forEach((b) => { b.onclick = () => openRelicPopup(Number(b.dataset.ri)); }); // a relic tile never buys: it opens the popup
    renderRelicBar();
    renderPerkBar();
    fitShop();
    if (from) animatePrices(from, hold);
  }
  // BUILD_22 C: the relic popup: the icon large, name, rarity, the full description and the Buy button. A tap outside closes it.
  function openRelicPopup(i) {
    const t = S.shop && S.shop.relics[i];
    if (!t || t.sold) return;
    closeRelicPopup();
    const d = RELIC[t.id];
    const X = C.text.relic;
    const price = relicPriceOf(t);
    const can = S.coins >= price;
    const box = document.createElement('div');
    box.id = 'relicPopup';
    box.className = 'overlay';
    box.innerHTML = `<div class="panel relic-popup" role="dialog" aria-label="${d.name}">
        <div class="rp-icon">${relicImg(t.id)}</div>
        <div class="rp-name">${d.name}</div>
        <div class="rp-tier rt-${d.tier}">${tierText(t.id)}</div>
        <div class="rp-text">${d.tooltip(d, S.relicState[t.id])}</div>
        <button class="btn rp-buy" id="rpBuy" ${can ? '' : 'disabled'}><span class="coin-icon"></span>${price}</button>
      </div>`;
    Stage.el.appendChild(box);
    box.addEventListener('click', (e) => { if (e.target === box) closeRelicPopup(); });
    $('rpBuy').addEventListener('click', () => { closeRelicPopup(); buyRelic(i); });
    Sound.play('tick');
  }
  function closeRelicPopup() { const b = $('relicPopup'); if (b) b.remove(); }
  // BUILD_34 D: tapping an owned relic (in the HUD, the shop's top row, Game Over, or the full list) opens a small popup: the icon, name, rarity and the full description. Tap outside or Close leaves.
  function openOwnedRelicInfo(id) {
    const d = RELIC[id];
    if (!d || !S) return;
    closeRelicPopup();
    hideTip();
    const box = document.createElement('div');
    box.id = 'relicPopup';
    box.className = 'overlay';
    box.innerHTML = `<div class="panel relic-popup" role="dialog" aria-label="${d.name}">
        <div class="rp-icon">${relicImg(id)}</div>
        <div class="rp-name">${d.name}</div>
        <div class="rp-tier rt-${d.tier}">${tierText(id)}</div>
        <div class="rp-text">${d.tooltip(d, S.relicState[id])}${relicUsed(id) ? C.text.relic.usedSuffix : ''}</div>
        <button class="btn rp-buy rp-close" id="rpClose">${C.text.hud.close}</button>
      </div>`;
    Stage.el.appendChild(box);
    box.addEventListener('click', (e) => { if (e.target === box) closeRelicPopup(); });
    $('rpClose').addEventListener('click', closeRelicPopup);
    Sound.play('tick');
  }
  // The shop's top edge sits right under the HUD bar, so the HUD (health, perks, timer, pause) stays visible and clickable.
  function placeShop() {
    // the shop starts right under the bar (so nothing of the fight shows through); the perk and relic stack hangs over its top-left, and the
    // shop's own content starts below the stack
    const tb = document.querySelector('.topbar').stageRect();
    let low = 0;
    document.querySelectorAll('#hudIcons .perk-ico, #hudIcons .relic-more').forEach((e) => { const r = e.stageRect(); if (r.width) low = Math.max(low, r.bottom); });
    // BUILD_34 D: the owned relics are bigger now, but the room the shop reserves for them is what it always was (the rows of small icons they used to be): the cards, the bottom row and Leave shop do not move
    if (S.relics.length) { const H = C.hud, rt = tb.height + H.HUD_ROWS_GAP + 5; /* where the small rows used to start */ const per = Math.max(1, Math.floor((shopSideW() + H.PERK_GAP) / (H.PERK_ICON + H.PERK_GAP))); const rows = Math.min(H.MAX_RELIC_ROWS, Math.ceil(S.relics.length / per)); low = Math.max(low, rt + rows * H.PERK_ICON + (rows - 1) * H.PERK_GAP); }
    $('shop').style.setProperty('--shop-top', Math.round(tb.bottom) + 'px');
    $('shop').style.setProperty('--shop-stack-h', low ? Math.max(0, Math.round(low - tb.bottom + C.hud.ZONE_GAP / 2)) + 'px' : '0px');
  }
  // The five cards are as big as the space allows: SHOP_CARD_SCALE of a normal card, never below SHOP_CARD_SCALE_MIN unless nothing bigger fits.
  // The zones under them (service tiles, relic tiles, the tall Remove tile, the footer) are measured, the rest of the height goes to the cards.
  function fitShop() {
    const inner = $('shopInner');
    const panel = $('shopPanel');
    if (!inner || !panel || $('shop').classList.contains('hidden')) return;
    placeShop();
    avoidBadgeShop();
    const SH = C.shop;
    fitRemoveTile(SH);
    const root = getComputedStyle(document.documentElement);
    const base = parseFloat(root.getPropertyValue('--cw'));
    const ratio = parseFloat(root.getPropertyValue('--ch-ratio')) || 1.4;
    const shop = $('shop');
    const cards = $('offers');
    const set = (cw) => shop.style.setProperty('--shop-cw', cw.toFixed(1) + 'px');
    set(base * SH.SHOP_CARD_SCALE);
    const cs = getComputedStyle(inner);
    const gap = parseFloat(cs.rowGap) || C.hud.ZONE_GAP;
    const pad = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
    const rest = inner.querySelector('.s22-bottom').offsetHeight + inner.querySelector('.s22-foot').offsetHeight + gap * 2 + pad;
    const first = cards.querySelector('.offer');
    const extra = first ? first.offsetHeight - first.querySelector('.card').offsetHeight : 90; // rarity tag, price, gaps
    const sale = parseFloat(getComputedStyle(cards).paddingTop) || 0;
    const fitH = panel.clientHeight - rest - extra - sale;
    const side = parseFloat(getComputedStyle(cards).columnGap) || 20;
    const fitW = (panel.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - side * 4) / 5;
    let cw = Math.min(base * SH.SHOP_CARD_SCALE, fitH / ratio, fitW);
    cw = Math.max(40, cw);
    set(cw);
    // text and price pills grow with the floor, so the room can change once the card is sized: shrink the cards until nothing overflows
    for (let i = 0; i < 8; i++) {
      const over = Math.max(cards.scrollHeight - cards.clientHeight, inner.scrollHeight - panel.clientHeight);
      if (over <= 1.5 || cw <= 40) break;
      cw = Math.max(40, cw - over / ratio - 0.5);
      set(cw);
    }
    S.shop.cardW = cw;
    S.shop.cardScale = cw / base;
    fitCardText(cards); // the labels are fitted to the cards' final size
    // BUILD_29 A1: the bottom row spans the card row's outer edges and Leave shop is centred under it; the row's width changes what its blocks need, so it is fitted again
    alignShopRow();
    const h0 = inner.querySelector('.s22-bottom').offsetHeight;
    fitRemoveTile(SH);
    alignShopRow();
    fitRelicIcons(SH);
    // the SALE badge sits above its card and is wider than a small card: on the first card it would poke out of the stage, so it is shifted back inside
    document.querySelectorAll('#offers .sale-burst').forEach((e) => { e.style.right = ''; const r = e.stageRect(); if (r.left < SH.EDGE_MARGIN) e.style.right = -(SH.EDGE_MARGIN - r.left) + 'px'; });
    fitOwnedRelics();
    if (!fitShop.again && Math.abs(inner.querySelector('.s22-bottom').offsetHeight - h0) > 1) { fitShop.again = true; fitShop(); fitShop.again = false; }
  }
  // BUILD_34 D: the owned relics in the shop are about twice as big (at least OWNED_ICON_MIN_PX on screen, at least OWNED_ICON_FLOOR_PX where it is tight). They use only the free band between the HUD bar and the top of the card row,
  // right-aligned under the pause button; the SALE badge is dodged; what does not fit is a "+N" chip. Nothing in the shop moves.
  function fitOwnedRelics() {
    const sh = S && S.shop;
    if (!sh) return;
    const H = C.hud, k = Stage.scale || 1, n = S.relics.length;
    const row = $('hudIconsR');
    const before = sh.owned ? JSON.stringify(sh.owned) : '';
    if (!n || !row) sh.owned = null;
    else {
      const rr = row.stageRect();
      const tbh = document.querySelector('.topbar').stageRect().height;
      const rtop = tbh + 1; // the strip starts right under the bar (the small rows used to start a little lower)
      const tops = [...document.querySelectorAll('#offers .offer .card')].map((e) => e.stageRect().top).filter((v) => v > 0);
      const cardTop = tops.length ? Math.min(...tops) : Stage.H;
      const gap = H.OWNED_ICON_GAP;
      const band = Math.max(0, cardTop - rtop - 3); // the free height above the card row, in units
      const desired = Math.max(H.OWNED_ICON_K * H.PERK_ICON, H.OWNED_ICON_MIN_PX / k), floor = Math.min(desired, H.OWNED_ICON_FLOOR_PX / k);
      const size = Math.round(Math.max(floor, Math.min(desired, band)));
      const rows = Math.min(H.MAX_RELIC_ROWS, Math.max(1, Math.floor((band + gap) / (size + gap))));
      // the SALE badge hangs above its card: if it is in the strip's way the strip uses the wider side of it
      let left = rr.left, right = rr.right, shift = 0;
      const top = rtop, bot = rtop + rows * size + (rows - 1) * gap;
      const sb = document.querySelector('#offers .sale-burst');
      if (sb) { const b = sb.stageRect(); if (b.width && b.bottom > top && b.top < bot && b.right > left - gap && b.left < right + gap) { const leftSeg = b.left - gap - left, rightSeg = right - (b.right + gap); if (rightSeg >= leftSeg) left = b.right + gap; else { shift = right - (b.left - gap); right = b.left - gap; } } }
      sh.owned = { size, rows, gap, top: Math.round(rtop * 10) / 10, width: Math.max(size, right - left), shift: Math.max(0, shift), band: Math.round(band * k), px: Math.round(size * k) };
    }
    if ((sh.owned ? JSON.stringify(sh.owned) : '') !== before) { const bar = $('relicBar'); if (bar) bar.dataset.sig = ''; }
    renderRelicBar();
  }
  // BUILD_29 A2: the relic icon is as big as its box allows (SHOP_RELIC_ICON, at most RELIC_ICON_FRAC of the box width, at least 56) and shrinks only until the longest name word fits beside it
  function fitRelicIcons(SH) {
    const shop = $('shop');
    const tiles = [...shop.querySelectorAll('.s22-relic')];
    if (!tiles.length) return;
    const set = (v) => shop.style.setProperty('--shop-relic-icon', v + 'px');
    const k = document.documentElement.classList.contains('compact') ? SH.PHONE_ICON_K : 1; // BUILD_30 B2: a little bigger on phone sizes only (the compact layout); desktop and large sizes are unchanged
    let icon = Math.max(56, Math.min(Math.round(C.hud.SHOP_RELIC_ICON * k), Math.round(Math.min(...tiles.map((t) => t.clientWidth)) * SH.RELIC_ICON_FRAC * k)));
    set(icon);
    while (icon > 56 && tiles.some((t) => { const n = t.querySelector('.rt-name'); return n && n.scrollWidth > n.clientWidth; })) { icon -= 4; set(icon); }
  }
  // BUILD_29 A1: the bottom row (Buy a slot and Reroll, the relics, Remove a card) has the same left and right edges as the five offers above it, at every stage width; Leave shop sits under its middle.
  function alignShopRow() {
    const inner = $('shopInner');
    const bottom = inner && inner.querySelector('.s22-bottom');
    const offers = [...$('offers').querySelectorAll('.offer')];
    if (!bottom || !offers.length) return;
    bottom.style.marginLeft = ''; bottom.style.marginRight = '';
    const b = bottom.stageRect(), a = offers[0].stageRect(), z = offers[offers.length - 1].stageRect();
    bottom.style.marginLeft = Math.max(0, Math.round((a.left - b.left) * 10) / 10) + 'px';
    bottom.style.marginRight = Math.max(0, Math.round((b.right - z.right) * 10) / 10) + 'px';
    // Leave shop sits in the middle of the footer, and the footer has the row's side margins: so it is centred under the row (no offset needed)
    const foot = inner.querySelector('.s22-foot');
    if (foot) { foot.style.marginLeft = bottom.style.marginLeft; foot.style.marginRight = bottom.style.marginRight; }
  }
  // BUILD_24 A6: the Remove tile is a vertical tile: as tall as the bottom row (at least BOTTOM_ROW_H) and narrower than tall. Its width is REMOVE_TILE_W_RATIO of
  // the row height, or wider if its content needs it (the text floor makes the price pill wide on a small screen); then the row is made taller instead, so it stays narrower than tall.
  function fitRemoveTile(SH) {
    const inner = $('shopInner');
    const bottom = inner.querySelector('.s22-bottom');
    const tile = inner.querySelector('.s22-removetile');
    if (!bottom || !tile) return;
    const root = document.documentElement.style;
    // BUILD_26 A5: Buy a slot and Reroll are about a third narrower (name and price only)
    root.setProperty('--svc-w', 'max-content');
    const left = inner.querySelector('.s22-left');
    const natural = left ? left.offsetWidth : 0;
    const rowW = bottom.clientWidth || 0; // BUILD_27 A4: the left column is a share of the row (never narrower than its content needs)
    root.setProperty('--svc-w', natural ? Math.max(Math.round(natural * SH.SVC_COL_SCALE), Math.round(rowW * SH.SVC_COL_FRAC)) + 'px' : 'auto');
    let h = SH.BOTTOM_ROW_H;
    for (let i = 0; i < 5; i++) {
      root.setProperty('--bottom-h', h + 'px');
      root.setProperty('--rm-w', Math.round(h * SH.REMOVE_TILE_W_RATIO) + 'px');
      const cs = getComputedStyle(tile);
      const pad = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight) + 4;
      const what = tile.querySelector('.what');
      if (what && what.textContent !== C.text.shopUI.remove.nameShort) { // the name stays on one line: the short form when the long one cannot fit
        const wide = Math.ceil(what.offsetWidth + pad);
        if (wide > Math.round(h * SH.REMOVE_TILE_W_RATIO) + 2) what.textContent = C.text.shopUI.remove.nameShort;
      }
      const need = Math.ceil(Math.max(...[...tile.children].map((c) => c.scrollWidth)) + pad);
      const rowH = Math.max(bottom.offsetHeight, h);
      const w = Math.max(Math.round(rowH * SH.REMOVE_TILE_W_RATIO), Math.min(Math.round(rowW * SH.REMOVE_TILE_FRAC), rowH - 8), need);
      root.setProperty('--rm-w', w + 'px');
      if (w < rowH - 2) break;
      h = w + 6; // cannot be narrower than tall at this width: the row grows
    }
  }
  // BUILD_21 §1 / BUILD_23 B: nothing tappable in the host badge's corner. The tall Remove tile is never shortened for it: the footer (pile badge,
  // Leave shop) is made as tall as the badge zone instead, so the bottom row ends above it.
  function avoidBadgeShop() {
    const foot = document.querySelector('#shopPanel .s22-foot');
    if (!foot) return;
    if (!C.shop.ROW_AVOIDS_BADGE) return; // BUILD_29 A1: the row is as wide as the card row (alignShopRow); the host badge corner is not kept clear any more
    foot.style.minHeight = '';
    const bottom = document.querySelector('#shopPanel .s22-bottom');
    if (bottom) bottom.style.marginRight = '';
    const rs = getComputedStyle(document.documentElement);
    const zh = parseFloat(rs.getPropertyValue('--bz-h')) || 0, zw = parseFloat(rs.getPropertyValue('--bz-w')) || 0;
    if (!zh) return;
    // BUILD_24: where the bottom row would end inside the badge's corner, the row stops short of the corner (it ends above... no: it stays clear to the left of it)
    // instead of the whole footer being made as tall as the corner, so the cards keep the height.
    const inner = foot.parentElement, panel = $('shopPanel');
    const gap = parseFloat(getComputedStyle(inner).rowGap) || 8, padB = parseFloat(getComputedStyle(inner).paddingBottom);
    const rowBottom = panel.stageRect().bottom - padB - foot.offsetHeight - gap;
    if (bottom && zw && rowBottom > Stage.H - zh - 1) bottom.style.marginRight = Math.ceil(zw + C.hud.ZONE_GAP) + 'px';
    else foot.style.minHeight = Math.ceil(zh + 4 - padB) + 'px';
  }
  window.addEventListener('nr:fit', () => { if (S && S.shop) { placeShop(); fitShop(); } });
  window.addEventListener('nr:fit', () => { if (!$('board').classList.contains('hidden')) fitBanners(); });
  window.addEventListener('nr:hudtop', () => { if (S && S.shop && !$('shop').classList.contains('hidden')) { placeShop(); fitShop(); } });

  function showEnd(quit = false) {
    clearSave(); // the run is over: nothing to continue (win, game over, Quit run)
    if (metaOk) setFlag(MT.FLAGS.runEnded); // BUILD_24 E1: the first run is over: the menu will point at the Perks
    hideAll();
    clockStop();
    S.ended = true;
    S.paused = false;
    document.body.classList.remove('boss-fight');
    if (!quit) Sound.play('gameOver');
    const pay = payShards(); // paid once, here, whatever the ending
    // BUILD_15 Part D: a record run is celebrated; the best is saved once.
    const oldBest = meta.best;
    const record = !S.scored && S.score > meta.best;
    if (!S.scored) { S.scored = true; if (record) { meta.best = S.score; saveMeta(); } }
    S.recordRun = S.recordRun || record;
    const p = $('endPanel');
    const X = C.text.meta;
    const E = C.text.end;
    // BUILD_24 B2: the big final score; "New high score!" when it beats the best; one row of relic and perk icons (names on tap or hover);
    // then best card, highest chain and run time, one clean line each; Play again and Menu as large buttons.
    const perkIds = MT.PERKS.filter((q) => (S.perks[q.id] || perkLevel(q.id) || 0) > 0).map((q) => q.id);
    const perkIcon = (id) => `<span class="perk-ico" data-perk-ico="${id}" tabindex="0" role="img" aria-label="${PERK[id].name}" style="--tc:${MT.PERK_ICON_COLORS[id]}">${PERK_SVG[id] || ''}</span>`;
    const icons = S.relics.map(relicIcon).join('') + perkIds.map(perkIcon).join(''); // BUILD_26 A2: relics (bigger) then perks (smaller round badges), one wrapped row
    const bc = S.stats.bestCard;
    const eline = (k, v, cls = '') => `<div class="end-line ${cls}"><span>${k}</span><b>${v}</b></div>`;
    p.innerHTML = `
      <h2 class="bad end-title">${quit ? E.runEnded : E.gameOver}</h2>
      <div class="end-score${S.recordRun ? ' gold' : ''}" id="summaryCard"><span class="end-score-label">${E.finalScore}</span><b class="end-score-num">${S.score.toLocaleString()}</b><span class="end-rank" id="endRank" role="status"></span><div class="end-note hidden" id="endNote" role="status"><span id="endNoteText"></span><button class="btn btn-small" id="endChoose"></button></div></div>
      ${S.recordRun ? `<div class="hs-banner" id="hsBanner"><span class="hs-crown"></span><b>${C.text.score.newHigh}</b><span class="hs-old">${C.text.score.oldBest(S.oldBest != null ? S.oldBest : oldBest)}</span></div>` : ''}
      ${icons ? `<div class="end-icons" id="endIcons" aria-label="Relics and perks">${icons}</div>` : ''}
      <div class="end-lines">
        ${eline(E.stageReached, S.stage)}
        ${eline(E.highestChain, S.stats.bestChain)}
        ${eline(E.cardsPlayed, (S.stats.cardsPlayed || 0).toLocaleString())}
        ${metaOk && pay.total ? eline(E.shardsEarned, `<span class="shard-amt">${shardIco()}+${pay.total}</span>`, 'sum-shards') : ''}
        ${S.bossPart1 && S.bossPart1.stage === S.stage ? `<div class="end-line end-part1" id="endPart1"><span>${C.text.boss.part1Cleared(S.bossPart1.coins, S.bossPart1.shards)}</span></div>` : ''}
      </div>
      ${S.endBonus ? bonusLineHtml(S.endBonus) : ''}
      <div class="end-actions">
        <button class="btn btn-ghost" id="toHome">${E.menu}</button>
        <button class="btn" id="newRun">${E.playAgain}</button>
      </div>`;
    if (record) S.oldBest = oldBest;
    lbRunEnded(); // BUILD_25 C2: the score goes to the online board (or waits in the queue)
    $('end').classList.remove('hidden');
    fitEndRelics(); // a tall end screen shrinks to fit instead of scrolling; the relic icons are as big as the panel allows without that (BUILD_34 D)
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => refitEnd()); // the pixel font arrives late and changes the row heights
    setTimeout(refitEnd, C.display.END_REFIT_MS);
    $('endChoose').onclick = () => showNameStep(() => { $('end').classList.remove('hidden'); lbSendFromEnd(0); refitEnd(); }, false); // BUILD_28 A5: pick a name, come back to this screen, the score goes up
    $('newRun').onclick = newRun;
    $('toHome').onclick = showHome;
    $('newRun').focus();
  }

  // ---------- Icons: one bold, solid, single-colour set (BUILD_11 §2.3b and §6) ----------
  // Drawn on a 40 × 40 grid. The colour comes from CSS (--tc), the dark outline from .bold-icon.
  const SVG = (inner) => `<svg class="bold-icon" viewBox="0 0 40 40" aria-hidden="true">${inner}</svg>`;
  const HEART_ICON = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/></svg>';
  let deckCancel = null; // what closing the deck viewer does, when it was opened as a picker
  const ICON = {
    fight: '', // the crossed swords come from icons/swords.svg (loaded below)
    boss: SVG('<path d="M20 4.5C12.3 4.5 7.5 9.8 7.5 16.6c0 4.2 1.9 6.9 4.7 8.3V30h15.6v-5.1c2.8-1.4 4.7-4.1 4.7-8.3 0-6.8-4.8-12.1-12.5-12.1z"/><circle class="cut" cx="15.2" cy="17.2" r="3.3"/><circle class="cut" cx="24.8" cy="17.2" r="3.3"/><path class="cut-line" d="M16.4 30v4.4M20 30v4.4M23.6 30v4.4"/>'),
    shop: SVG('<path d="M5 15.5 L8.2 6 H31.8 L35 15.5 Z"/><path d="M5 15.5c0 3.6 2.6 4.8 5 4.8s5-1.2 5-4.8c0 3.6 2.6 4.8 5 4.8s5-1.2 5-4.8c0 3.6 2.6 4.8 5 4.8s5-1.2 5-4.8"/><rect x="8" y="20.6" width="24" height="13.4" rx="1"/><rect class="cut" x="16" y="25.2" width="8" height="8.8"/>'),
    question: SVG('<circle cx="20" cy="20" r="16"/><path class="cut-line" d="M15.4 15.8a4.6 4.6 0 1 1 6.6 4.2c-1.6.8-2.2 1.8-2.2 3.3v.9"/><circle class="cut" cx="19.8" cy="29.6" r="1.9"/>'),
    restrict: SVG('<path d="M20 4.2 L37 34.2 Q37.6 35.6 36 35.6 L4 35.6 Q2.4 35.6 3 34.2 Z" stroke-linejoin="round"/><rect class="cut" x="18.4" y="13.2" width="3.2" height="12.4" rx="1.4"/><circle class="cut" cx="20" cy="29.6" r="2"/>'),
    // The rooms a question room turns into once it is entered
    treasure: SVG('<path d="M5 18 Q5 7 20 7 Q35 7 35 18 V20 H5Z"/><rect x="5" y="20" width="30" height="14" rx="2"/><rect class="cut" x="17.2" y="17" width="5.6" height="8" rx="1.2"/>'),
    exchange: SVG('<path d="M5 13 H26 V7 L36 15.5 L26 24 V18 H5Z"/><path d="M35 27 H14 V21 L4 29.5 L14 38 V32 H35Z"/>'),
    pick: SVG('<rect x="5" y="9" width="17" height="24" rx="3" transform="rotate(-14 13.5 21)"/><rect x="18" y="7" width="17" height="24" rx="3" transform="rotate(12 26.5 19)"/><circle class="cut" cx="26.5" cy="19" r="3.4"/>'),
    // Treasure tiles
    coin: '<span class="coin-icon big"></span>', // the gold coin file (assets/icons/coin.svg), drawn by CSS
    heart: SVG('<path d="M20 35.5C20 35.5 3.5 25.6 3.5 14.2 3.5 8.9 7.6 5.4 12 5.4c3.4 0 6.3 2 8 5.1 1.7-3.1 4.6-5.1 8-5.1 4.4 0 8.5 3.5 8.5 8.8C36.5 25.6 20 35.5 20 35.5z"/>'),
    shard: '<span class="shard-ico"></span>', // BUILD_24 E1: the shard picture (drawn by CSS from the shard file)
    slot: SVG('<rect x="7.5" y="3.5" width="25" height="33" rx="4.5"/><rect class="cut" x="18" y="12" width="4" height="16" rx="1.6"/><rect class="cut" x="12" y="18" width="16" height="4" rx="1.6"/>'),
  };
  const MAP_ICON = ICON;
  // The crossed swords (BUILD_12 §1) are a file, not a drawing: Lucide's "swords" (ISC, see CREDITS.md). Its paths are
  // drawn twice in one colour: a dark outline underneath and the bold coloured stroke on top, like the other icons.
  function lineIcon(svgText) {
    const doc = new DOMParser().parseFromString(svgText, 'image/svg+xml');
    const paths = [...doc.querySelectorAll('path')].map((p) => `<path d="${p.getAttribute('d')}"/>`).join('');
    const I = C.icons.fight;
    return `<svg class="line-icon" viewBox="0 0 24 24" aria-hidden="true" style="--li-stroke:${I.stroke};--li-outline:${I.outline}"><g class="li-outline">${paths}</g><g class="li-main">${paths}</g></svg>`;
  }
  const iconsReady = fetch(C.icons.fight.file)
    .then((r) => (r.ok ? r.text() : Promise.reject(new Error('icon ' + r.status))))
    .then((t) => {
      ICON.fight = lineIcon(t);
      document.querySelectorAll('.mnode.t-fight .mcircle').forEach((el) => { el.innerHTML = ICON.fight; });
    })
    .catch((e) => console.warn('sword icon not loaded', e));
  let pathFinish = null;
  let mapTimer = null;

  // ---------- Stage map (BUILD_07 §B, BUILD_11 §2) ----------
  // Four stages show at once: one behind (faded), the current one (centred, MAP_CURRENT_SCALE× the others, no
  // ring) and two ahead. Completed fights show WIN or LOSS pills. After a stage the lineup slides one node left.
  // A bonus fight's node (a question room that rolled it) is blue, and stays blue with its WIN / LOSS tag.
  // A question room is a plain mystery node until you enter it (BUILD_15 Part B).
  function mapTypeOf(k) {
    const t = typeOf(k);
    const p = S.plan[k];
    if (t !== 'question') return t;
    if (p.bonus) return 'bonus';
    const hidden = C.map.HIDE_QUESTION_ROOMS && !p.entered;
    return hidden ? 'question' : p.room;
  }
  function mapNodeHtml(k) {
    const t = mapTypeOf(k);
    const res = (S.results[k] || []).map((r) => `<span class="mres ${r}">${r === 'win' ? C.text.win : C.text.loss}</span>`).join('');
    const glow = C.map.MAP_GLOW[t] ? ' glow' : '';
    return `<div class="mnode t-${t}${glow}" data-k="${k}">
      <div class="mcircle">${ICON[t === 'bonus' ? 'question' : t === 'question' || ICON[t] ? t : 'question']}</div>
      <div class="mnum">${k}</div>
      <div class="mres-row">${res}</div>
    </div>`;
  }
  // The circle size that fits this window: as large as MAP_NODE_TARGET allows, with the whole row (current stage
  // centred, so room for the far side too) inside the margins, and the labels under the circles inside them too.
  function mapFit() {
    const M = C.map;
    const W = Math.min(Stage.W - 2 * M.MAP_MARGIN_PX, M.MAP_MAX_WIDTH);
    const dW = W / (2 * Math.max(M.AHEAD_VISIBLE, M.PREV_VISIBLE) * M.MAP_SPACING_RATIO + 1);
    const labels = M.MAP_NUM_GAP + M.MAP_NUM_SIZE * 1.1 + M.MAP_PILL_SIZE * 3.4;           // number and pills under a circle, in diameters
    const H = Stage.H - 2 * M.MAP_MARGIN_PX - 130;                                      // minus the title block
    const dH = H / (M.MAP_CURRENT_SCALE * (1 + M.MAP_NUM_GAP) + labels);
    const d = Math.floor(Math.min(M.MAP_NODE_TARGET, dW, dH));
    const root = document.documentElement.style;
    root.setProperty('--map-d', d + 'px');
    root.setProperty('--map-cur', Math.round(d * M.MAP_CURRENT_SCALE) + 'px');
    root.setProperty('--r-num', M.MAP_NUM_SIZE);
    root.setProperty('--r-pill', M.MAP_PILL_SIZE);
    root.setProperty('--r-gap', M.MAP_NUM_GAP);
    root.setProperty('--r-border', M.MAP_BORDER);
    root.setProperty('--r-glow', M.MAP_GLOW.SPREAD / M.MAP_NODE_TARGET);
    return { d, cur: Math.round(d * M.MAP_CURRENT_SCALE), spacing: d * M.MAP_SPACING_RATIO, viewH: Math.round(d * (M.MAP_CURRENT_SCALE * (1 + M.MAP_NUM_GAP) + labels) + 16) };
  }
  // Shows the map centred on stage `to`. From `from` (when given), the lineup slides one node left
  // over SLIDE_MS, then holds for pathMs (or until tapped). Then done().
  function showMap(from, to, done) {
    const M = C.map;
    const fit = mapFit();
    const first = Math.max(1, to - M.PREV_VISIBLE - 1);
    const last = to + M.AHEAD_VISIBLE + 1;
    const ks = [];
    for (let k = first; k <= last; k++) ks.push(k);
    const t = mapTypeOf(to);
    const tag = C.text.mapTag[t];
    $('pathPanel').innerHTML = `
      <div class="map-title">${C.text.mapStage} ${to}${tag ? ` <span class="map-tag t-${t}">${tag}</span>` : ''}</div>
      ${t === 'boss' && phasesFor(to) > 1 ? `<div class="map-note">${C.text.boss.part1Note}</div>` : ''}
      <div class="map-view" style="height:${fit.viewH}px"><div class="map-track" id="mapTrack">${ks.map(mapNodeHtml).join('')}</div></div>`;
    $('path').classList.remove('hidden');

    const track = $('mapTrack');
    const nodes = [...track.querySelectorAll('.mnode')];
    // Position every node relative to the stage in the middle; nodes outside the window fade out.
    // Every circle is centred on the same line; the current one is simply larger.
    const place = (centre) => nodes.forEach((el) => {
      const r = Number(el.dataset.k) - centre;
      const d = r === 0 ? fit.cur : fit.d;
      el.style.left = r * fit.spacing + 'px';
      el.style.top = (fit.cur - d) / 2 + 'px';
      el.style.setProperty('--d', d + 'px');
      el.classList.toggle('out', r < -M.PREV_VISIBLE || r > M.AHEAD_VISIBLE);
      el.classList.toggle('prev', r === -M.PREV_VISIBLE);
      el.classList.toggle('current', r === 0);
    });
    const slide = from != null && from !== to;
    place(slide ? from : to);
    if (slide) {
      void track.offsetWidth; // take the start position before moving
      place(to);
    }
    // Only one map can be showing: a newer one cancels the hold timer of an older one.
    clearTimeout(mapTimer);
    let finished = false;
    mapTimer = setTimeout(() => pathFinish && pathFinish(), (slide ? M.SLIDE_MS : 0) + C.timing.pathMs);
    pathFinish = () => {
      if (finished) return;
      finished = true;
      clearTimeout(mapTimer);
      pathFinish = null;
      $('path').classList.add('hidden');
      done();
    };
  }

  // ---------- Question rooms (BUILD_07 §C, BUILD_11 §1) ----------
  // A room is a full-screen level: the top HUD bar only (no map row), and the content fills everything below it.
  // Rolls a question room type by weight. A bonus fight can't come before BONUS_FIGHT_MIN_STAGE: it is
  // rerolled among the other types by their weights (BUILD_12 §5.2).
  function rollRoom(stage = S ? S.stage : Infinity) {
    const w = { ...C.questionRooms.WEIGHTS };
    if (stage < C.bonus.MIN_STAGE || (S && S.lastBonus != null && stage - S.lastBonus < C.bonus.BONUS_MIN_GAP)) delete w.bonus;
    // BUILD_23 A7: never the same room type twice in a row (normal fights may repeat); the weights decide among the others
    const B = S && C.restrict.NO_REPEAT_BAGS ? (S.bags = S.bags || { rule: [], lastRule: null, lastRoom: null }) : null;
    if (B && B.lastRoom && B.lastRoom !== 'fight') delete w[B.lastRoom];
    let r = Math.random() * Object.values(w).reduce((a, b) => a + b, 0);
    for (const [k, v] of Object.entries(w)) {
      if ((r -= v) < 0) { if (k === 'bonus' && S) S.lastBonus = stage; if (B) B.lastRoom = k; return k; }
    }
    return 'fight';
  }
  function enterQuestion(forced) {
    const type = forced || (S.plan[S.stage] && S.plan[S.stage].room) || rollRoom();
    if (!forced) hint('question');
    if (['treasure', 'pick', 'exchange', 'bonus'].includes(type)) hint(type);
    S.room = { type };
    if (S.plan[S.stage] && !forced) S.plan[S.stage].entered = true; // once entered, the node keeps its real icon
    if (type === 'bonus') {
      if (S.plan[S.stage]) S.plan[S.stage].bonus = true; // the map recolours this node blue (BUILD_11 §2.3)
      S.bonusReward = rollBonusReward();
      startFight(1, { bonus: true });
      S.locked = true; // the fight starts only when Fight is pressed
      return showBonusRoom();
    }
    if (type === 'treasure') return showTreasure();
    if (type === 'exchange') return showExchange();
    if (type === 'pick') return showCardPick();
    return startFight(1);
  }

  // Puts a room on screen: it takes the arena (the hand is hidden). Rooms are built as a heading, a
  // main area that grows to fill the height, and the buttons: so nothing floats in the middle.
  function openRoom(body) {
    const room = $('room');
    room.querySelectorAll('.xpopup').forEach((x) => x.remove());
    room.className = 'room-level';
    $('app').classList.add('room-mode');
    $('roomPanel').innerHTML = `<div class="room-body">${body}</div>`;
    room.classList.remove('hidden');
    syncHudTop(); // the HUD goes on top of the room and its rows to one top row each
    placeRoom();
  }
  // BUILD_24 A1: the room's content starts below the HUD's rows (the HUD draws above the room, so nothing may sit under them)
  function placeRoom() {
    const room = $('room');
    if (!room || room.classList.contains('hidden')) return;
    room.style.setProperty('--room-pad-top', '10px');
    let low = 0;
    // BUILD_34: in the relic and boss offer the HUD's icon rows push the content down only where an icon would really sit on it: on the title, or above a tile (a tile starts right under the title).
    // So a long offer on a short screen keeps its room when relics are owned; icons that reach into the title or a tile's column below the title still reserve the row, as before.
    const offer = !!room.querySelector('.relic-offer');
    const gap = C.hud.ZONE_GAP / 2;
    const title = offer ? room.querySelector('.room-title') : null;
    const tiles = offer ? [...room.querySelectorAll('.relic-offer')].map((e) => e.stageRect()) : [];
    const tl = tiles.length ? Math.min(...tiles.map((t) => t.left)) - gap : 0, tr = tiles.length ? Math.max(...tiles.map((t) => t.right)) + gap : 0;
    const tt = title ? title.stageRect() : null;
    document.querySelectorAll('#hudIcons .perk-ico, #hudIcons .relic-more, #hudIconsR .relic-ico, #hudIconsR .relic-more').forEach((e) => {
      const r = e.stageRect();
      if (!r.width) return;
      if (offer && tt && !((r.right > tt.left - gap && r.left < tt.right + gap && r.bottom > tt.top - gap) || (r.right > tl && r.left < tr && r.bottom > tt.bottom + gap))) return;
      low = Math.max(low, r.bottom);
    });
    const top = room.stageRect().top;
    if (low) room.style.setProperty('--room-pad-top', Math.max(10, Math.ceil(low - top + C.hud.ZONE_GAP / 2)) + 'px');
  }
  window.addEventListener('nr:fit', placeRoom);
  window.addEventListener('nr:hudtop', placeRoom);
  function closeRoom() {
    $('room').querySelectorAll('.xpopup').forEach((x) => x.remove());
    $('room').classList.add('hidden');
    $('app').classList.remove('room-mode');
  }
  const roomButton = (id, cls, html) => `<button class="btn ${cls}" id="${id}">${html}</button>`;
  // A room's last screen: what you got, and Continue to the map.
  function showRoomDone(text, title = '') {
    openRoom(`
      ${title ? `<h2 class="room-title">${title}</h2>` : ''}
      <div class="room-main"><p class="room-big">${text}</p></div>
      <div class="room-actions">${roomButton('roomContinue', '', C.text.continue)}</div>`);
    $('roomContinue').onclick = afterStage;
    $('roomContinue').focus();
  }

  // Treasure (BUILD_11 §6): "Pick one", four big tiles with custom icons, hover glow, no skip.
  // The Card option is greyed when the deck is full.
  function showTreasure() {
    const T = C.treasure;
    const TX = C.text.treasure;
    const coins = magnet(randInt(T.COINS[0], T.COINS[1]));
    const heal = randInt(T.HEAL[0], T.HEAL[1]);
    const card = rollRewardCard(); // rolled fresh on each visit
    const full = S.deck.length >= S.slots;
    const maxed = S.slots >= slotCap();
    const tile = (opt, art, name, sub, off, color) => `
      <button class="room-opt${off ? ' off' : ''}" data-opt="${opt}" ${off ? 'disabled' : ''} style="--tc:${color || '#fff'}">
        <span class="opt-art"${opt === 'card' ? ' id="optCard"' : ''}>${art}</span>
        <span class="opt-name">${name}</span>
        <span class="opt-sub">${sub}</span>
      </button>`;
    openRoom(`
      <h2 class="room-title">${C.text.treasureTitle}</h2>
      <div class="room-main"><div class="room-opts">
        ${tile('card', '', TX.card, full ? TX.full : cardLabel(card), full)}
        ${tile('coins', ICON.coin, TX.coins, `+${coins}`, false, T.ICON_COLORS.coin)}
        ${tile('health', ICON.heart, TX.health, `+${heal} HP`, false, T.ICON_COLORS.heart)}
        ${tile('slot', ICON.slot, TX.slot, maxed ? TX.max : `${S.slots} → ${S.slots + T.SLOT}`, maxed, T.ICON_COLORS.slot)}
      </div></div>`);
    if (!full) {
      const art = $('optCard');
      const el = cardEl(card);
      art.appendChild(el);
      fitOne(art, el, 2.1);
    }
    $('roomPanel').querySelectorAll('[data-opt]').forEach((b) => {
      b.onclick = () => {
        if (b.disabled) return;
        let text;
        if (b.dataset.opt === 'card') { S.deck.push(card); text = `${cardLabel(card)} joins your deck`; }
        else if (b.dataset.opt === 'coins') { S.coins += coins; text = `+${coins} coins`; }
        else if (b.dataset.opt === 'health') { S.health = Math.min(S.maxHealth, S.health + heal); text = `+${heal} HP`; }
        else { S.slots = Math.min(slotCap(), S.slots + T.SLOT); text = 'One more card slot'; }
        renderHud(true);
        showRoomDone(text);
      };
    });
  }

  // Bonus fight (BUILD_11 §7.1): a small "TARGET" label, the big number, "Fight for bonus reward" and
  // "Skip" under it. No heading. Only Fight starts the fight.
  function showBonusRoom() {
    const B = C.text.bonus;
    const rw = S.bonusReward;
    const n = S.fight.number;
    openRoom(`
      <div class="room-main bonus-main">
        <div class="bonus-row">
          <div class="room-enemy">
            <div class="enemy-label">${B.label}</div>
            <div class="enemy-num${n < 0 ? ' neg' : ''}" style="--len:${Math.max(2, String(n).length)}">${fmt(n).replace('−', '-')}</div>
          </div>
          <div class="reward-panel">
            <div class="reward-label">${C.text.bonusReward.room}</div>
            <div class="reward-tile rw-${rw.kind}" id="rewardTile">${rewardArtHtml(rw)}</div>
            ${rw.card ? `<div class="reward-name">${cardName(rw.card)}</div>` : ''}
          </div>
        </div>
        <div class="room-actions stacked">
          ${roomButton('bonusFight', 'btn-grey', B.fight)}
          ${roomButton('bonusSkip', 'btn-grey', B.skip)}
        </div>
      </div>`);
    $('room').classList.add('bonus-room');
    if (rw.card) mountRewardCard($('rewardTile'), rw, 3);
    $('bonusFight').onclick = () => {
      closeRoom();
      S.locked = false;
      updateSurrender();
    };
    $('bonusSkip').onclick = () => {
      if (S.fight) S.fight.over = true;
      S.locked = true;
      afterStage();
    };
  }

  // Exchange (BUILD_11 §4). A face-down pile on the left, an empty card-shaped frame on the right.
  //   1 click the pile         2 a popup shows the whole deck, EXCHANGE_GRID_COLUMNS per row (it may scroll)
  //   3 click a card: it pops up large in the middle with Choose; click another until Choose
  //   4 Choose: the popup closes, the pile goes, the card sits big where the pile was. Final.
  //   5 the right box spins through cards of the same rarity, slows, and stops on one, which takes the frame
  //   6 the trade is applied; Continue.
  // Skip (10 HP) is only there before Choose.
  function showExchange() {
    const X = C.exchange;
    const T = C.text.exchange;
    openRoom(`
      <h2 class="room-title x-heading">${T.heading}</h2>
      <div class="room-main xmain" id="xMain">
        <div class="xbox" id="xLeft"><button class="xpile" id="xPile" aria-label="${C.text.exchange.popupTitle}"></button></div>
        <div class="xbox" id="xRight"><div class="xframe" id="xFrame"></div></div>
      </div>
      <div class="room-actions" id="xActions"></div>
      <button class="btn btn-grey room-skip" id="exSkip">${HEART_ICON}<span>−${X.SKIP_HP_COST}</span> ${T.skip}</button>`);
    // One card size for the pile, the frame and the big cards: as large as the boxes allow.
    const cs = getComputedStyle(document.documentElement);
    const cw0 = parseFloat(cs.getPropertyValue('--cw'));
    const ch0 = parseFloat(cs.getPropertyValue('--ch'));
    const box = $('xLeft');
    const w = Math.min((box.clientWidth - 40) * 0.8, ((box.clientHeight - 40) * cw0) / ch0, cw0 * 2.2);
    const main = $('xMain');
    main.style.setProperty('--xw', w + 'px');
    main.style.setProperty('--xh', (w * ch0) / cw0 + 'px');
    const pile = $('xPile');
    for (let i = 0; i < 4; i++) {
      const back = cardBack('pile-back');
      back.style.setProperty('--i', 3 - i);
      pile.appendChild(back);
    }
    pile.onclick = openXPopup;
    $('exSkip').onclick = () => {
      S.health = Math.max(0, S.health - X.SKIP_HP_COST);
      buzz('damage');
      renderHud(true);
      if (S.health > 0) return afterStage();
      if (!secondWind(afterStage)) showEnd();
    };
  }
  // The deck popup: a grid, 4 per row. A clicked card is shown large in the middle with a Choose button.
  function openXPopup() {
    const X = C.exchange;
    const T = C.text.exchange;
    const pop = document.createElement('div');
    pop.className = 'xpopup';
    pop.id = 'xPopup';
    pop.innerHTML = `
      <div class="xpop-panel">
        <div class="xpop-bar"><h3>${T.popupTitle} · ${S.deck.length}</h3><button class="dv-close" id="xClose" aria-label="${T.close}">✕</button></div>
        <div class="xpop-grid" id="xGrid" style="--cols:${X.GRID_COLUMNS}"></div>
        <div class="xdim hidden" id="xDim"></div>
        <div class="xpreview hidden" id="xPreview"></div>
      </div>`;
    $('room').appendChild(pop);
    const grid = $('xGrid');
    const cs = getComputedStyle(document.documentElement);
    const cw0 = parseFloat(cs.getPropertyValue('--cw'));
    const ch0 = parseFloat(cs.getPropertyValue('--ch'));
    const gap = 14;
    const cellW = Math.min((grid.clientWidth - 24 - gap * (X.GRID_COLUMNS - 1)) / X.GRID_COLUMNS, cw0 * 1.1);
    const els = new Map();
    let chosen = null;
    const preview = $('xPreview');
    // The ✕ and Choose close it for good; a dimmed-background tap or Esc puts the large card away, and a tap on the background with nothing picked also closes it (BUILD_19 §3).
    const onKey = (e) => {
      if (!pop.isConnected) { document.removeEventListener('keydown', onKey, true); return; }
      if (e.key !== 'Escape') return;
      e.stopImmediatePropagation();
      e.preventDefault();
      if (chosen) showPreview(null);
    };
    document.addEventListener('keydown', onKey, true);
    const closePop = () => { document.removeEventListener('keydown', onKey, true); pop.remove(); };
    pop.addEventListener('click', (e) => {
      if (e.target.closest('.card, .xpreview, .dv-close, .xpop-bar')) return;
      if (chosen) return showPreview(null); // a tap on the dim puts the large card away first (BUILD_18 Part 7)...
      if (!e.target.closest('.xpop-panel')) closePop(); // ...and, with nothing picked, a tap on the dimmed background backs out of the popup (BUILD_19 §3)
    });
    const showPreview = (c) => {
      chosen = c;
      $('xDim').classList.toggle('hidden', !c);
      els.forEach((el, card) => el.classList.toggle('picked', card === c));
      preview.classList.toggle('hidden', !c);
      if (!c) return;
      Sound.play('tick');
      const panel = pop.querySelector('.xpop-panel').stageRect();
      const big = Math.min(panel.width * 0.3, ((panel.height - 150) * cw0) / ch0, cw0 * 1.8);
      preview.innerHTML = '';
      const el = cardEl(c, false, { long: true });
      el.style.setProperty('--cw', big + 'px');
      el.style.setProperty('--ch', (big * ch0) / cw0 + 'px');
      preview.appendChild(el);
      preview.insertAdjacentHTML('beforeend', roomButton('xChoose', '', T.choose));
      fitCardText(preview);
      $('xChoose').onclick = () => { closePop(); lockExchange(c); }; // only Choose locks the card in
    };
    S.deck.forEach((c) => {
      const el = cardEl(c);
      el.style.setProperty('--cw', cellW + 'px');
      el.style.setProperty('--ch', (cellW * ch0) / cw0 + 'px');
      el.tabIndex = 0;
      el.onclick = () => showPreview(chosen === c ? null : c);
      els.set(c, el);
      grid.appendChild(el);
    });
    fitCardText(grid);
    $('xClose').onclick = closePop; // back to the room with nothing picked
  }
  // Choose: the card sits big where the pile was (final), Skip goes, and the right box starts spinning.
  function lockExchange(old) {
    const X = C.exchange;
    const T = C.text.exchange;
    $('exSkip').remove();
    $('xActions').innerHTML = '';
    const left = $('xLeft');
    left.innerHTML = '';
    const locked = cardEl(old);
    locked.classList.add('locked', 'x-big');
    left.appendChild(locked);
    fitCardText(left);
    const rar = rarityOf(old);
    const pool = rarityPool(rar);
    const final = offerParse(rewardCardString(rar));
    const frame = $('xFrame');
    const show = (c, landed = false) => {
      frame.innerHTML = '';
      const el = cardEl(c);
      el.classList.add('x-big');
      if (landed) el.classList.add('landed');
      frame.appendChild(el);
      fitCardText(frame);
    };
    let elapsed = 0;
    let step = X.RANDOMIZER_TICK_MS;
    const spin = () => {
      if (elapsed >= X.RANDOMIZER_MS) return reveal();
      show(offerParse(pool[randInt(0, pool.length - 1)]));
      Sound.play('tick');
      const wait = step;
      elapsed += wait;
      step *= X.RANDOMIZER_SLOW;
      setTimeout(spin, wait);
    };
    const reveal = () => {
      const i = S.deck.findIndex((c) => c.id === old.id);
      if (i >= 0) S.deck[i] = final; // the trade is applied
      frame.classList.add('filled');
      show(final, true);
      Sound.play('zero');
      setTimeout(() => {
        $('xActions').innerHTML = `<p class="room-text">${T.became(cardLabel(old), cardLabel(final))}</p>${roomButton('xContinue', '', T.next)}`;
        $('xContinue').onclick = afterStage;
        $('xContinue').focus();
      }, 500);
    };
    spin();
  }
  // Same-rarity cards the randomizer can show (specials trade for specials).
  function rarityPool(rarity) {
    const R = C.cardRewards;
    if (rarity === 'special') return C.specials.KINDS.map((k) => (k === 'gold' ? 'gold' + C.specials.GOLD_VALUES[0] : k));
    const list = rarity === 'uncommon' ? R.UNCOMMON : rarity === 'rare' ? R.RARE : R.COMMON;
    return list.filter((x) => offerAllowed(opOfString(x)));
  }
  // One card, sized to fill its box (up to `max` × the standard card).
  function fitOne(box, el, max = 1) {
    const pad = 24;
    const cs = getComputedStyle(document.documentElement);
    const cw0 = parseFloat(cs.getPropertyValue('--cw'));
    const ch0 = parseFloat(cs.getPropertyValue('--ch'));
    const w = Math.min(cw0 * max, (box.clientWidth - pad) * 0.9, ((box.clientHeight - pad) * cw0) / ch0);
    el.style.setProperty('--cw', w + 'px');
    el.style.setProperty('--ch', (w * ch0) / cw0 + 'px');
    fitCardText(el);
  }
  // Cards in a grid that fills the box with no scrolling: the largest size at which every card fits.
  // If that would be smaller than minW (hard to read), the cards are paged instead, with arrows.
  function fitCards(box, cards, onEach, minW = 0) {
    const cs = getComputedStyle(document.documentElement);
    const cw0 = parseFloat(cs.getPropertyValue('--cw'));
    const ch0 = parseFloat(cs.getPropertyValue('--ch'));
    const gap = 10;
    const W = box.clientWidth - 16;
    const H = box.clientHeight - 16;
    const grid = (w, hh) => {
      const h = (w * ch0) / cw0;
      return { h, cols: Math.max(1, Math.floor((W + gap) / (w + gap))), rows: Math.max(1, Math.floor((hh + gap) / (h + gap))) };
    };
    let w = cw0;
    while (w > 36) {
      const g = grid(w, H);
      if (Math.ceil(cards.length / g.cols) <= g.rows) break;
      w -= 2;
    }
    let paged = false;
    if (minW && w < minW) { w = minW; paged = true; }
    const g = grid(w, paged ? H - 44 : H);
    const perPage = g.cols * g.rows;
    const pages = paged ? Math.max(1, Math.ceil(cards.length / perPage)) : 1;
    let page = 0;
    const render = () => {
      box.innerHTML = '';
      cards.slice(page * perPage, (page + 1) * perPage).forEach((c) => {
        const el = cardEl(c);
        el.style.setProperty('--cw', w + 'px');
        el.style.setProperty('--ch', g.h + 'px');
        if (onEach) onEach(c, el);
        box.appendChild(el);
      });
      if (pages > 1) {
        const pg = document.createElement('div');
        pg.className = 'card-pager';
        pg.innerHTML = `<button class="btn btn-small pg-prev" aria-label="Previous cards" ${page === 0 ? 'disabled' : ''}>‹</button><span>${page + 1} / ${pages}</span><button class="btn btn-small pg-next" aria-label="More cards" ${page === pages - 1 ? 'disabled' : ''}>›</button>`;
        pg.querySelector('.pg-prev').onclick = () => { page = Math.max(0, page - 1); render(); };
        pg.querySelector('.pg-next').onclick = () => { page = Math.min(pages - 1, page + 1); render(); };
        box.appendChild(pg);
      }
      fitCardText(box);
    };
    render();
  }

  // A deck picker inside the room (the deck-full "remove a card" step): every card you own. Pick one, confirm.
  function pickFromDeck(title, sub, onPick, onCancel) {
    let picked = null;
    openRoom(`
      <h2 class="room-title">${title}</h2>
      <p class="room-text">${sub}</p>
      <div class="room-main"><div class="room-grid" id="pickGrid"></div></div>
      <div class="room-actions">
        ${roomButton('pickCancel', 'btn-ghost', 'Cancel')}
        ${roomButton('pickOk', '', 'Pick a card')}
      </div>`);
    const grid = $('pickGrid');
    fitCards(grid, S.deck, (c, el) => {
      el.tabIndex = 0;
      if (c === picked) el.classList.add('picked');
      el.onclick = () => {
        picked = c;
        Sound.play('tick');
        grid.querySelectorAll('.card').forEach((x) => x.classList.toggle('picked', x === el));
        $('pickOk').disabled = false;
        $('pickOk').textContent = `Pick ${cardLabel(c)}`;
      };
    }, C.exchange.MIN_CARD_PX);
    $('pickOk').disabled = true;
    $('pickCancel').onclick = () => (onCancel ? onCancel() : afterStage());
    $('pickOk').onclick = () => { if (picked) onPick(picked); };
  }

  // Card pick (BUILD_11 §5): six different cards in two rows of three.
  // Intro (PICK_INTRO_MS): face-up so you see them, they flip face-down, gather into one pile, and are
  // dealt back out in a random order. Clicks are off until the deal ends. Then pick: the card flips and
  // moves to the centre with a Continue button, the screen dims and the other five show face-up, faded.
  function showCardPick() {
    const cards = [];
    const N = C.pick.COUNT;
    const COLS = C.pick.COLUMNS;
    const ROWS = Math.ceil(N / COLS);
    while (cards.length < N) {
      const c = rollRewardCard();
      if (!cards.some((x) => cardKey(x) === cardKey(c))) cards.push(c);
    }
    openRoom(`
      <h2 class="room-title pick-title">${C.text.pickTitle}</h2>
      <div class="room-main"><div class="pick-stage" id="pickStage"></div></div>
      <div class="room-actions" id="pickActions"></div>`);
    const stage = $('pickStage');
    const cs = getComputedStyle(document.documentElement);
    const cw0 = parseFloat(cs.getPropertyValue('--cw'));
    const ch0 = parseFloat(cs.getPropertyValue('--ch'));
    const gap = 22;
    const W = stage.clientWidth;
    const H = stage.clientHeight;
    const w = Math.min(cw0 * 1.5, (W - (COLS - 1) * gap) / COLS, (((H - (ROWS - 1) * gap) / ROWS) * cw0) / ch0);
    const h = (w * ch0) / cw0;
    const slot = (i) => ({ x: W / 2 - (COLS * w + (COLS - 1) * gap) / 2 + (i % COLS) * (w + gap), y: H / 2 - (ROWS * h + (ROWS - 1) * gap) / 2 + Math.floor(i / COLS) * (h + gap) });
    const pile = { x: W / 2 - w / 2, y: H / 2 - h / 2 };
    // One transform shape for every frame (same functions in the same order), so the 3D flips interpolate cleanly.
    const at = (p, ry = 0, sc = 1, rz = 0) => `perspective(900px) translate(${p.x}px, ${p.y}px) rotateZ(${rz}deg) scale(${sc}) rotateY(${ry}deg)`;
    const items = cards.map((card, i) => {
      const wrap = document.createElement('div');
      wrap.className = 'pk';
      wrap.style.setProperty('--cw', w + 'px');
      wrap.style.setProperty('--ch', h + 'px');
      const front = cardEl(card);
      front.classList.add('pk-front');
      const back = cardBack('pk-back');
      wrap.append(front, back);
      wrap.style.transform = at(slot(i), 0);
      stage.appendChild(wrap);
      return { card, wrap, i, slot: i };
    });
    fitCardText(stage);
    const go = (el, frames, ms, delay = 0) => {
      const a = el.animate(frames, { duration: Math.max(1, ms), delay, easing: 'cubic-bezier(.4, 0, .2, 1)', fill: 'both' });
      return a.finished.then(() => {
        const last = frames[frames.length - 1];
        el.style.transform = last.transform;
        if (last.opacity != null) el.style.opacity = last.opacity;
        a.cancel();
      });
    };
    let ready = false;
    const T = C.pick.INTRO_MS;
    const intro = async () => {
      if (REDUCED_MOTION) {
        const order = shuffle(Array.from({ length: N }, (_, i) => i));
        items.forEach((it, n) => { it.slot = order[n]; it.wrap.style.transform = at(slot(it.slot), 180); });
        return;
      }
      await new Promise((r) => setTimeout(r, T * 0.26));                                              // 1 face-up
      await Promise.all(items.map((it, n) => go(it.wrap, [{ transform: at(slot(it.i), 0) }, { transform: at(slot(it.i), 180) }], T * 0.12, n * T * 0.01))); // 2 flip down
      Sound.play('card');
      await Promise.all(items.map((it, n) => go(it.wrap, [{ transform: at(slot(it.i), 180) }, { transform: at({ x: pile.x + (n - (N - 1) / 2) * 1.5, y: pile.y - n * 1.5 }, 180, 1, (n - (N - 1) / 2) * 2) }], T * 0.2, n * T * 0.01))); // 3 pile
      const order = shuffle(Array.from({ length: N }, (_, i) => i));
      items.forEach((it, n) => { it.slot = order[n]; });
      Sound.play('card');
      await Promise.all(items.map((it, n) => go(it.wrap, [{ transform: at({ x: pile.x + (n - (N - 1) / 2) * 1.5, y: pile.y - n * 1.5 }, 180, 1, (n - (N - 1) / 2) * 2) }, { transform: at(slot(it.slot), 180) }], T * 0.3, n * T * 0.02))); // 4 deal
    };
    intro().then(() => {
      ready = true;
      stage.classList.add('ready');
    });
    items.forEach((it) => {
      it.wrap.onclick = () => {
        if (!ready) return;
        ready = false;
        stage.classList.remove('ready');
        choosePick(it);
      };
    });
    const choosePick = async (picked) => {
      const dim = document.createElement('div');
      dim.className = 'pick-dim';
      stage.appendChild(dim);
      const k = Math.min(1.9, (H - 130) / h, (W * 0.6) / w); // leave room under it for Continue
      const centre = { x: W / 2 - w / 2, y: H / 2 - h / 2 - 28 };
      picked.wrap.classList.add('chosen');
      const fly = C.pick.FLY_MS;
      items.forEach((it) => {
        if (it === picked) return;
        it.wrap.classList.add('other');
        go(it.wrap, [{ transform: at(slot(it.slot), 180), opacity: 1 }, { transform: at(slot(it.slot), 0), opacity: C.pick.OTHERS_OPACITY }], fly);
      });
      await go(picked.wrap, [{ transform: at(slot(picked.slot), 180) }, { transform: at(centre, 0, k) }], fly);
      const by = centre.y + (h * (1 + k)) / 2 + 22;
      // The button sits in a plain wrapper, so the button zoom doesn't shift where it is placed.
      const wrapBtn = document.createElement('div');
      wrapBtn.className = 'pick-continue';
      wrapBtn.style.left = W / 2 + 'px';
      wrapBtn.style.top = by + 'px';
      wrapBtn.innerHTML = roomButton('pickContinue', '', C.text.continue);
      stage.appendChild(wrapBtn);
      const btn = $('pickContinue');
      btn.focus();
      btn.onclick = () => finishPick(picked.card);
    };
    // The chosen card goes into the deck on Continue. With a full deck a card must go to make room.
    const finishPick = (card) => {
      if (S.deck.length < S.slots) {
        S.deck.push(card);
        return afterStage();
      }
      pickFromDeck('REMOVE A CARD', `Your deck is full. Pick a card to remove for ${cardLabel(card)}.`, (removed) => {
        S.deck = S.deck.filter((c) => c !== removed);
        S.deck.push(card);
        showRoomDone(`${cardLabel(removed)} out, ${cardLabel(card)} in`);
      }, () => showRoomDone(`You leave ${cardLabel(card)} behind.`));
    };
  }

  // dev tools: jump straight into a room type on the current stage.
  function godRoom(type) {
    if (!S || S.ended) return;
    markGod();
    endTutorial();
    hideAll();
    S.paused = false;
    S.shop = null;
    S.runEnd = false;
    if (S.fight) S.fight.over = true;
    S.locked = false;
    enterQuestion(type);
    clockStart();
  }

  // dev tools: a restriction level with the chosen rule, on the next fight stage.
  function godRestrict(rule) {
    if (!S || S.ended) return;
    markGod();
    let k = S.stage;
    while (!['fight', 'restrict'].includes(typeOf(k))) k++;
    endTutorial();
    hideAll();
    S.paused = false;
    S.shop = null;
    S.runEnd = false;
    S.room = null;
    if (S.fight) S.fight.over = true;
    S.locked = false;
    S.stage = k;
    S.restrictOverride = rule;
    startFight(1);
    clockStart();
  }

  $('path').addEventListener('click', () => pathFinish && pathFinish());

  // ---------- Guided tour ----------
  // Dims the screen except one spotlighted element, with a speech bubble and Next/Skip.
  // Steps: { target: () => element, title, text, btn? }. The run clock stops while it shows.
  let tour = null;
  function runTour(steps, onDone, opts = {}) {
    hideHint();
    clockStop();
    tour = { steps, i: 0, onDone, forced: !!opts.forced, skipAll: !!opts.skipAll };
    $('coachLayer').classList.remove('hidden');
    showTourStep();
  }
  function showTourStep() {
    const st = tour.steps[tour.i];
    const el = st.target();
    if (!el) return nextTourStep();
    el.scrollIntoView({ block: 'nearest' });
    const last = tour.i === tour.steps.length - 1;
    const b = $('tourBubble');
    b.innerHTML = `
      <div class="bubble-step">${tour.i + 1} / ${tour.steps.length}</div>
      <h4>${st.title}</h4>
      <p>${st.text}</p>
      <div class="bubble-actions">
        ${last || tour.forced ? '' : `<button class="btn btn-small btn-ghost" id="tourSkip">${tour.skipAll ? C.text.tutorial.skipTutorial : 'Skip'}</button>`}
        <button class="btn btn-small" id="tourNext">${st.btn || (last ? 'Got it' : 'Next')}</button>
      </div>`;
    $('tourNext').onclick = nextTourStep;
    if (tour.forced) { // BUILD_33 D: a quick second tap cannot rush through the first tutorial
      const nb = $('tourNext'), t0 = Date.now();
      nb.disabled = true;
      setTimeout(() => { if (tour && tour.i === tour.steps.indexOf(st)) nb.disabled = false; }, C.text.tutorial.STEP_LOCK_MS);
    }
    if (!last && !tour.forced) $('tourSkip').onclick = () => { if (tour.skipAll) { endTour(false); endTutorial(); } else endTour(true); };
    restartAnim(b, 'pop-in');
    placeTour();
    if (!$('tourNext').disabled) $('tourNext').focus();
  }
  function placeTour() {
    if (!tour) return;
    const el = tour.steps[tour.i].target();
    if (!el) return;
    const r = el.stageRect();
    const pad = 10;
    const spot = $('spot');
    Object.assign(spot.style, {
      left: r.left - pad + 'px',
      top: r.top - pad + 'px',
      width: r.width + pad * 2 + 'px',
      height: r.height + pad * 2 + 'px',
    });
    placeBubble($('tourBubble'), r);
  }
  function nextTourStep() {
    Sound.play('click');
    if (++tour.i >= tour.steps.length) endTour(true);
    else showTourStep();
  }
  // finish: run onDone (Skip counts as finishing); cancel: drop it silently.
  function endTour(finish) {
    if (!tour) return;
    const done = tour.onDone;
    tour = null;
    $('coachLayer').classList.add('hidden');
    clockStart();
    if (finish && done) done();
  }

  // Bubble goes below the target if it fits, else above, else over the middle of the screen.
  function placeBubble(b, r) {
    const gap = 16;
    const bw = b.offsetWidth;
    const bh = b.offsetHeight;
    let top;
    let side;
    if (r.bottom + gap + bh < Stage.H - 8) { top = r.bottom + gap; side = 'below'; }
    else if (r.top - gap - bh > 8) { top = r.top - gap - bh; side = 'above'; }
    else { top = Math.max(8, (Stage.H - bh) / 2); side = 'none'; }
    const cx = r.left + r.width / 2;
    const left = Math.min(Math.max(16, cx - bw / 2), Stage.W - bw - 16);
    b.style.left = left + 'px';
    b.style.top = top + 'px';
    b.dataset.side = side;
    b.style.setProperty('--arrow-x', Math.min(Math.max(20, cx - left), bw - 20) + 'px');
  }

  // Non-blocking tip: a bubble pointing at something while the game keeps going.
  let hintFor = null;
  let hintTimer = null;
  function showHint(el, title, text, ms = 0) {
    const b = $('hintBubble');
    b.innerHTML = (title ? `<h4>${title}</h4>` : '') + `<p>${text}</p>`;
    b.classList.remove('hidden');
    hintFor = el;
    placeBubble(b, el.stageRect());
    restartAnim(b, 'pop-in');
    clearTimeout(hintTimer);
    if (ms) hintTimer = setTimeout(hideHint, ms);
  }
  function hideHint() {
    clearTimeout(hintTimer);
    hintFor = null;
    $('hintBubble').classList.add('hidden');
  }
  window.addEventListener('nr:fit', () => {
    placeTour();
    if (hintFor) placeBubble($('hintBubble'), hintFor.stageRect());
  });

  // ---------- Stage-1 tutorial ----------
  // A short tour of the number, the cards and the deck. Then it walks the player to 0 one
  // card at a time: the next card is highlighted and the bubble shows the exact math.
  // If they play something else, it re-plans from the new number.
  let tut = null;
  function startTutorial(opts = {}) {
    endTutorial();
    tut = { step: 0, timers: [], ghost: null, pick: null, forced: !!opts.forced };
    document.body.classList.toggle('tut-forced', tut.forced); // BUILD_33 D: the pause button is hidden while the forced tutorial runs
    const T = C.text.tutorial;
    runTour(T.tour.map((x) => ({ ...x, text: x.text.replace('{n}', C.scoring.perLeftoverCard), target: () => $(x.target) })), () => {
      if (!tut) return;
      if (!tut.forced) { $('tutSkipText').textContent = T.skipTutorial; $('tutSkipBtn').classList.remove('hidden'); } // Replay: Skip tutorial stays on screen
      guideStep();
      ghostLoop();
    }, { forced: tut.forced, skipAll: !tut.forced });
  }

  // Shortest run of the given cards that lands exactly on 0 (without passing 0 earlier).
  function pathToZero(n, keys) {
    const dfs = (v, rem, d) => {
      const seen = new Set();
      for (let i = 0; i < rem.length; i++) {
        const key = rem[i];
        if (seen.has(key)) continue;
        seen.add(key);
        const r = tryApply(v, { op: key[0], v: Number(key.slice(1)) });
        if (!r.ok) continue;
        if (r.value === 0) {
          if (d === 1) return [key];
          continue;
        }
        if (d > 1) {
          const sub = dfs(r.value, rem.slice(0, i).concat(rem.slice(i + 1)), d - 1);
          if (sub) return [key, ...sub];
        }
      }
      return null;
    };
    // Try subtraction first, so the guide reads like "count down to 0" where it can.
    const order = { "-": 0, "÷": 1, "+": 2, "×": 3 };
    keys = keys.slice().sort((a, b) => order[a[0]] - order[b[0]]);
    for (let d = 1; d <= keys.length; d++) {
      const p = dfs(n, keys, d);
      if (p) return p;
    }
    return null;
  }

  // Stage 1: pick a starting number (14-16 if possible) the opening hand can reach in a few
  // plays. Best is 2-3 minus cards; otherwise any route of 2+ plays.
  function tuneFirstTarget() {
    const f = S.fight;
    const keys = f.hand.filter((c) => !c.special).map(cardKey);
    // Stay inside the stage-1 range (EARLY_NUMBER_RANGES), preferring the top of it.
    const r = (C.targets.EARLY_NUMBER_RANGES || []).find((x) => x.from <= 1 && x.to >= 1) || { min: 5, max: 20 };
    const all = Array.from({ length: r.max - r.min + 1 }, (_, i) => r.max - i);
    const candidates = [...shuffle(all.slice(0, 4)), ...all.slice(4)];
    const simple = (p) => p && p.length >= 2 && p.length <= 3 && p.every((k) => k[0] === "-");
    const t = candidates.find((c) => simple(pathToZero(c, keys)))
      ?? candidates.find((c) => (pathToZero(c, keys) || []).length >= 2);
    if (t != null) {
      f.start = f.number = S.targets[1] = t;
      if (S.targetsDone === 1) S.lastNormal = t; // the chain starts from the number this hand was tuned to
    }
  }

  function guideStep() {
    const f = S.fight;
    if (!tut || !f || f.over) return;
    clearPick();
    const plan = pathToZero(f.number, f.hand.filter((c) => !c.special).map(cardKey));
    if (!plan) {
      $('enemy').classList.remove('tut-target');
      showHint($('hand'), C.text.tutorial.stuckTitle, C.text.tutorial.stuckText);
      return;
    }
    const card = f.hand.find((c) => cardKey(c) === plan[0]);
    const el = $('hand').querySelector(`[data-id="${card.id}"]`);
    tut.pick = card.id;
    tut.step++;
    el.classList.add('tut-pick');
    $('enemy').classList.add('tut-target');
    const to = tryApply(f.number, card).value;
    const T = C.text.tutorial;
    const extra = to === 0 ? T.winNote
      : tut.step === 1 ? `<span class="hint-alt">${T.alt}</span>`
      : tut.step === 2 ? `<span class="hint-alt">${T.movesNote}</span>` : '';
    showHint(el, T.stepTitle(tut.step, tut.step - 1 + plan.length),
      `${T.drag(cardLabel(card))}<br><span class="hint-math">${fmt(f.number)} ${opGlyph(card.op)} ${card.v} = ${fmt(to)}</span>${extra}`);
  }
  function clearPick() {
    if (!tut) return;
    tut.pick = null;
    $('hand').querySelectorAll('.tut-pick').forEach((x) => x.classList.remove('tut-pick'));
    if (tut.ghost) tut.ghost.remove();
  }

  // A faded copy of the highlighted card glides onto the number, on repeat.
  function ghostLoop() {
    if (!tut) return;
    const src = tut.pick != null && $('hand').querySelector(`[data-id="${tut.pick}"]`);
    const card = src && S.fight.hand.find((c) => c.id === tut.pick);
    if (card && !S.locked && !S.paused && !tour) {
      const r = src.stageRect();
      const g = cardEl(card);
      g.classList.add('card-fly', 'coach-ghost');
      Object.assign(g.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
      Stage.el.appendChild(g);
      const t = centerOf($('enemyNum'));
      const dx = t.x - (r.left + r.width / 2);
      const dy = t.y - (r.top + r.height / 2);
      tut.ghost = g;
      g.animate(
        [
          { transform: 'translate(0,0) rotate(0) scale(1)', opacity: 0 },
          { transform: 'translate(0,-16px) rotate(-5deg) scale(1.05)', opacity: 0.75, offset: 0.2 },
          { transform: `translate(${dx}px, ${dy}px) rotate(6deg) scale(.6)`, opacity: 0.75, offset: 0.8 },
          { transform: `translate(${dx}px, ${dy}px) scale(.3)`, opacity: 0 },
        ],
        { duration: 1500, easing: 'ease-in-out' }
      ).onfinish = () => g.remove();
    }
    tut.timers.push(setTimeout(ghostLoop, 2200));
  }
  function tutorialPlayed() {
    if (!tut) return;
    clearPick();
    hideHint();
    // Let the card land and the new card arrive, then show the next step.
    tut.timers.push(setTimeout(guideStep, 700));
  }
  function endTutorial() {
    document.body.classList.remove('tut-forced');
    $('tutSkipBtn').classList.add('hidden');
    if (!tut) return;
    tut.timers.forEach(clearTimeout);
    if (tut.ghost) tut.ghost.remove();
    $('enemy').classList.remove('tut-target');
    hideHint();
    if (tour) endTour(false);
    tut = null;
  }

  // Every card you own, grouped by operator then value.
  // mode "view": just look. mode "remove": pick one card and pay to remove it.
  // Deck viewer: every card you own, full size, in a grid. Minus (biggest first), then plus,
  // then ×, then ÷. Close with ✕, Esc or a click outside. "Remove a card" opens the same
  // viewer in select mode: pick a card, confirm, and it's gone.
  function showDeck(mode = 'view') {
    const removing = mode === 'remove';
    const rank = (c) => (c.special ? 4 : { '-': 0, '+': 1, '×': 2, '÷': 3 }[c.op]);
    const sorted = mode === 'left' ? shuffle(S.fight.draw.slice()) : S.deck.slice().sort((a, b) => rank(a) - rank(b) || (a.op === '-' ? b.v - a.v : a.v - b.v));
    const p = $('deckViewPanel');
    p.innerHTML = `
      <div class="dv-bar">
        <h2>${mode === 'left' ? `Cards left · ${sorted.length}` : `Your deck · ${S.deck.length} / ${S.slots}`}</h2>
        <button class="dv-close" id="deckClose" aria-label="Close">✕</button>
      </div>
      ${removing ? `<div class="dv-sub">Pick a card to remove for good · <span class="coin-amt"><span class="coin-icon"></span>${removePrice()}</span></div>` : ''}
      <div class="dv-grid${removing ? ' picking' : ''}" id="deckViewRow"></div>
      ${removing ? `
      <div class="dv-foot">
        <button class="btn btn-ghost" id="deckCancel">Cancel</button>
        <button class="btn btn-danger" id="deckRemove" disabled>Pick a card</button>
      </div>` : ''}`;
    const row = p.querySelector('#deckViewRow');
    let picked = null;
    sorted.forEach((c) => {
      const el = cardEl(c);
      if (removing) {
        el.tabIndex = 0;
        el.onclick = () => {
          picked = c;
          Sound.play('tick');
          row.querySelectorAll('.card').forEach((x) => x.classList.toggle('picked', x === el));
          const b = $('deckRemove');
          b.disabled = false;
          b.innerHTML = `Remove ${cardLabel(c)} · <span class="coin-icon"></span>${removePrice()}`;
        };
      }
      row.appendChild(el);
    });
    $('deckView').classList.remove('hidden');
    fitCardText(row);
    $('deckClose').onclick = hideDeck;
    if (removing) {
      $('deckCancel').onclick = hideDeck;
      $('deckRemove').onclick = () => {
        const rp = removePrice();
        if (!picked || S.deck.length <= C.shop.MIN_DECK_SIZE || !spend(rp)) return renderShop();
        emit('onCardRemoved', { price: rp });
        S.deck = S.deck.filter((c) => c.id !== picked.id);
        S.removals++;
        S.shop.msg = `Removed ${cardLabel(picked)} from your deck.`;
        S.shop.good = true;
        hideDeck();
        renderShop();
        renderHud();
      };
    }
    $('deckClose').focus();
  }
  function hideDeck() {
    $('deckView').classList.add('hidden');
    const cancel = deckCancel;
    deckCancel = null;
    if (cancel) cancel();
  }
  // Click outside the cards (the dim, or the empty space around the grid) closes it.
  $('deckView').addEventListener('click', (e) => {
    if (!e.target.closest('.card, button, .dv-bar, .dv-sub, .dv-foot')) hideDeck();
  });
  $('deckPile').addEventListener('click', () => { if (S && S.fight && !S.fight.over && !S.locked && !S.paused) showDeck('left'); });

  // ---------- Run clock ----------
  // Counts the whole run (fights, shop, path) except while paused or the tab is hidden.
  function clockStart() {
    if (!S || S.ended || S.paused || S.time.since != null) return;
    S.time.since = performance.now();
  }
  function clockStop() {
    if (!S || S.time.since == null) return;
    S.time.ms += performance.now() - S.time.since;
    S.time.since = null;
  }
  const clockMs = () => (S ? S.time.ms + (S.time.since != null ? performance.now() - S.time.since : 0) : 0);
  function fmtTime(ms) {
    const t = Math.floor(ms / 1000);
    const h = Math.floor(t / 3600);
    const mm = String(Math.floor((t % 3600) / 60)).padStart(2, '0');
    const ss = String(t % 60).padStart(2, '0');
    return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
  }
  setInterval(() => { if (S) $('timer').textContent = fmtTime(clockMs()); }, 250);
  document.addEventListener('visibilitychange', () => (document.hidden ? clockStop() : clockStart()));
  // BUILD_19 §4: the rotate screen or a hidden tab holds the game: the timer stops, input is blocked (CSS), animations are frozen (stage.js),
  // and sound is suspended. Everything resumes exactly where it was when the hold ends.
  // a hint holds the game (timer, input) but the music plays on; the rotate screen and a hidden tab silence it
  const silent = () => [...Stage.held].some((w) => w !== 'hint');
  window.addEventListener('nr:hold', () => { clockStop(); if (silent()) Sound.hold && Sound.hold(true); });
  window.addEventListener('nr:unhold', () => { if (!Stage.isHeld()) { clockStart(); Sound.hold && Sound.hold(false); } else if (!silent()) Sound.hold && Sound.hold(false); });

  // ---------- Pause ----------
  function pauseGame() {
    if (!S || S.ended || S.paused || pathFinish || tour || !$('reveal').classList.contains('hidden')) return; // the path slide is too short to pause
    S.paused = true;
    clockStop();
    $('pauseTime').textContent = fmtTime(clockMs());
    renderToggles();
    $('pause').classList.remove('hidden');
    $('resumeBtn').focus();
  }
  // ---------- dev tools (testing) ----------
  // Testing: deal the hand up to n cards (topping up the draw pile with starter cards if short).
  function godHand(n) {
    const f = S && S.fight;
    if (!f || f.over) return;
    markGod();
    f.handSize = n;
    while (f.hand.length + f.draw.length < n) f.draw.push(parseCard('-' + randInt(2, 9)));
    refill();
    renderFight();
    updateSurrender();
  }

  function godGoTo(stage) {
    if (!S || S.ended) return;
    markGod();
    stage = Math.max(1, Math.min(999, Math.floor(stage) || 1));
    endTutorial();
    hideAll();
    S.paused = false;
    S.shop = null;
    S.stage = stage;
    S.runEnd = false;
    enterStage(stage);
    clockStart();
  }

  function resumeGame() {
    if (!S || !S.paused) return;
    S.paused = false;
    $('pause').classList.add('hidden');
    $('quit').classList.add('hidden');
    clockStart();
  }
  // BUILD_23 F: the pause menu's switches. On or off only, no sliders. Music and sound effects are kept by audio.js; vibration and hints are
  // settings of this device; fullscreen follows the browser (the row is hidden where it is not supported).
  const fsOn = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
  // BUILD_26 B2: ONE list of switches, built once and used by the pause menu (ids toggleMusic, toggleSfx...) and by the Settings panel (ids setMusic, setSfx...), so they never differ.
  const SETTING_ROWS = [['music', 'Music'], ['sfx', 'Sfx'], ['vibe', 'Vibe'], ['fs', 'Fs'], ['hints', 'Hints']];
  const settingsRowsHtml = (prefix) => SETTING_ROWS.map(([k, n]) => `<button class="toggle${k === 'fs' ? ' hidden' : ''}" id="${prefix}${n}" data-set="${k}" role="switch"><span></span><b></b></button>`).join('');
  $('pauseRows').innerHTML = settingsRowsHtml('toggle');
  $('settingsRows').innerHTML = settingsRowsHtml('set');
  function renderToggles() {
    const P = C.text.pause;
    const on = { music: Sound.music, sfx: Sound.sfx, vibe: settings.vibration, fs: fsOn(), hints: settings.hints };
    const label = { music: P.music, sfx: P.sfx, vibe: P.vibration, fs: P.fullscreen, hints: P.hints };
    document.querySelectorAll('[data-set]').forEach((b) => {
      const k = b.dataset.set;
      if (k === 'fs') b.classList.toggle('hidden', !Stage.fullscreenSupported);
      b.classList.toggle('on', !!on[k]);
      b.setAttribute('aria-checked', String(!!on[k]));
      b.querySelector('span').textContent = label[k];
      b.querySelector('b').textContent = on[k] ? P.on : P.off;
    });
  }
  function toggleSetting(k) {
    if (k === 'music') { Sound.setMusic(!Sound.music); Sound.play('click'); }
    else if (k === 'sfx') { Sound.setSfx(!Sound.sfx); Sound.play('click'); }
    else if (k === 'vibe') { settings.vibration = !settings.vibration; saveSettings(); if (settings.vibration) buzz('play'); }
    else if (k === 'hints') { settings.hints = !settings.hints; saveSettings(); }
    else if (k === 'fs') return Stage.toggleFullscreen().then(renderToggles);
    renderToggles();
  }
  document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('[data-set]'); if (b) toggleSetting(b.dataset.set); });
  document.addEventListener('fullscreenchange', renderToggles);
  document.addEventListener('webkitfullscreenchange', renderToggles);

  // ---------- Shards, perks and their screens (BUILD_13) ----------
  // The icons are files (config meta.PERK_ICONS / SHARD_ICON): drawn on a 40 × 40 grid, shown as bold icons in one colour.
  const PERK_SVG = {};
  // The coin and the shard (BUILD_14 §7) are full-colour SVG files, set as CSS images (--coin-icon, --shard-icon) so they stay crisp at any size.
  const dataUrl = (text) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(text);
  const boldFromFile = (text) => {
    const doc = new DOMParser().parseFromString(text, 'image/svg+xml');
    if (doc.documentElement.getAttribute('data-style') === 'color') return `<img class="color-icon" alt="" src="${dataUrl(text)}">`; // a full-colour perk icon
    return `<svg class="bold-icon" viewBox="0 0 40 40" aria-hidden="true">${doc.documentElement.innerHTML}</svg>`;
  };
  const loadText = (file) => fetch(file).then((r) => (r.ok ? r.text() : Promise.reject(new Error(file + ' ' + r.status))));
  const perkIconsReady = Promise.all([
    ...Object.entries(MT.PERK_ICONS).map(([id, file]) => loadText(file).then((t) => { PERK_SVG[id] = boldFromFile(t); })),
    loadText(MT.SHARD_ICON).then((t) => document.documentElement.style.setProperty('--shard-icon', `url("${dataUrl(t)}")`)),
    loadText(MT.COIN_ICON).then((t) => document.documentElement.style.setProperty('--coin-icon', `url("${dataUrl(t)}")`)),
  ]).then(() => {
    renderShardBalances();
    if (!$('perks').classList.contains('hidden')) renderPerks();
    renderPerkBar();
  }).catch((e) => console.warn('perk icons not loaded', e));
  const shardIco = (cls = '') => `<span class="shard-ico ${cls}"></span>`;
  function renderShardBalances() {
    document.querySelectorAll('.shard-bal').forEach((el) => { el.innerHTML = `${shardIco()}<span class="shard-num">${meta.shards.toLocaleString()}</span>`; });
    // The Perks button glows, with a dot, while the shards can buy at least one upgrade (BUILD_14 §8.1).
    const can = metaOk && MT.PERKS.some((p) => { const c = perkCost(p.id); return c != null && meta.shards >= c; });
    $('perksBtn').classList.toggle('glow', can);
  }

  // Shards earned this run (BUILD_13 §2.1), paid once when the run ends (§2.2).
  function earnShards(kind, n) {
    n = pipe('modifyShardsEarned', n || 0);
    if (S && n) S.shardsEarned[kind] += n;
    return n || 0;
  }
  const shardTotal = () => S.shardsEarned.stages + S.shardsEarned.boss;
  function payShards() {
    const e = S.shardsEarned;
    const total = e.stages + e.boss;
    if (!S.shardsPaid && meta.lastRunId !== S.runId) { // not twice: same screen shown again, or the same run id seen again
      S.shardsPaid = true;
      if (metaOk) {
        meta.shards += total;
        meta.lastRunId = S.runId;
        saveMeta();
      }
    }
    return { total, stages: e.stages, boss: e.boss, balance: meta.shards };
  }
  // Second Wind (BUILD_13 §3.2): once per run, the first time HP would reach 0, the player is revived with
  // level% of max HP instead. cont() carries on with whatever the death interrupted (the fight, or the stage end).
  function secondWind(cont) {
    if (!S.windLevel || S.windUsed || S.health > 0) return false;
    S.windUsed = true;
    S.locked = true;
    setTimeout(() => {
      if (S.ended) return;
      const hp = Math.min(S.maxHealth, Math.max(1, Math.round((S.maxHealth * S.windLevel) / 100)));
      S.health = hp;
      renderHud(true);
      perkFired('secondWind');
      showWindBanner(hp);
      Sound.play('coin');
      cont();
    }, MT.SECOND_WIND_DELAY_MS);
    return true;
  }
  function showWindBanner(hp) {
    const T = C.text.meta;
    const el = document.createElement('div');
    el.className = 'wind-banner';
    el.style.setProperty('--tc', MT.PERK_ICON_COLORS.secondWind);
    el.innerHTML = `<span class="wb-icon">${PERK_SVG.secondWind || ''}</span><span class="wb-text"><b>${T.secondWindBanner}</b><span>${T.secondWindRevive(hp)}</span></span>`;
    Stage.el.appendChild(el);
    setTimeout(() => el.remove(), MT.SECOND_WIND_BANNER_MS);
  }
  // The perk icons beside the HP bar (BUILD_17 §4): one for every perk owned this run, same size as before. Hover or tap: name, level, what it
  // does. They pulse when the effect happens (restarts, never stacks) and turn grey when a one-time perk is spent (Second Wind, Free Rerolls).
  const perkUsed = (id) => !!S && (id === 'secondWind' ? !!S.windUsed : id === 'freeRerolls' ? S.freeRerollsStart > 0 && S.freeRerolls <= 0 : false);
  function renderPerkBar() {
    const bar = $('perkBar');
    const ids = S ? MT.PERKS.filter((p) => (S.perks[p.id] || 0) > 0).map((p) => p.id) : [];
    const plan = hudPerkPlan(ids.length);
    const sig = ids.map((id) => id + (perkUsed(id) ? '*' : '')).join() + Object.keys(PERK_SVG).length + '|' + plan.shown;
    if (bar.dataset.sig !== sig) {
      bar.dataset.sig = sig;
      bar.innerHTML = ids.slice(0, plan.shown).map((id) => `<span class="perk-ico${perkUsed(id) ? ' used' : ''}" data-perk-ico="${id}" tabindex="0" role="img" aria-label="${PERK[id].name}" style="--tc:${MT.PERK_ICON_COLORS[id]}">${PERK_SVG[id] || ''}</span>`).join('') + (plan.more ? moreChip('perkMore', plan.more, C.text.hud.morePerks) : '');
      const chip = bar.querySelector('#perkMore');
      if (chip) chip.addEventListener('click', () => openIconList(ids.map((id) => `<span class="perk-ico" data-perk-ico="${id}" tabindex="0" role="img" aria-label="${PERK[id].name}" style="--tc:${MT.PERK_ICON_COLORS[id]}">${PERK_SVG[id] || ''}</span>`)));
    }
    bar.classList.toggle('hidden', !ids.length);
    document.documentElement.style.setProperty('--perk-size', C.hud.PERK_ICON + 'px');
  }
  const perkPulses = new Map();
  let perkFrame = 0;
  function perkFired(id) {
    if (!S || !(S.perks[id] > 0)) return;
    document.dispatchEvent(new CustomEvent('perkFired', { detail: { id } }));
    S.perkFires[id] = (S.perkFires[id] || 0) + 1;
    perkPulses.set(id, true);
    if (!perkFrame) perkFrame = requestAnimationFrame(runPerkPulses);
  }
  function runPerkPulses() {
    perkFrame = 0;
    renderPerkBar(); // a one-time perk may have just turned grey
    for (const id of perkPulses.keys()) {
      const el = document.querySelector(`#perkBar [data-perk-ico="${id}"]`);
      if (!el || !el.getClientRects().length) continue;
      restartAnim(el, 'fired');
      const text = C.text.meta.perkFire[id];
      if (text) {
        const r = el.stageRect();
        const old = fireLabels.get('perk-' + id);
        if (old) old.remove();
        fireLabels.set('perk-' + id, floatText(text, r.left + r.width / 2, r.bottom + 16, CR.FIRE_LABEL_COLOR, 'float-label float-small relic-fire-label'));
      }
    }
    perkPulses.clear();
  }

  // The Pocket Card reveal (BUILD_13 §3.2): before stage 1, the bonus card flips in at full size with its label.
  function showPocketReveal(card, done) {
    const T = C.text.meta;
    $('revealPanel').innerHTML = `
      <div class="reveal-title">${T.pocketReveal}</div>
      <div class="reveal-card" id="revealCard"></div>
      <div class="reveal-name">${cardName(card)}</div>
      <button class="btn btn-big" id="revealGo">${T.pocketContinue}</button>`;
    $('reveal').classList.remove('hidden');
    const slot = $('revealCard');
    const el = cardEl(card);
    el.style.opacity = '0';
    slot.appendChild(el);
    fitOne(slot, el, 3);
    Sound.play('card');
    if (REDUCED_MOTION) el.style.opacity = '1';
    else {
      const spin = el.animate([{ transform: 'perspective(900px) rotateY(90deg)', opacity: 0 }, { transform: 'perspective(900px) rotateY(0deg)', opacity: 1 }], { duration: MT.POCKET_REVEAL_FLIP_MS, easing: C.timing.EASE_OUT, fill: 'forwards' });
      spin.onfinish = () => { el.style.opacity = '1'; spin.cancel(); };
    }
    $('revealGo').onclick = done;
    $('revealGo').focus();
  }

  // The Perks screen (BUILD_13 §4, redesigned in BUILD_32 A1): one vertical, scrollable list of wide bars, one perk per bar:
  // icon on the left, then the name, one line of what it does, "current → next" and five pips; the price and Buy sit on the right, inset from the right edge.
  function showPerks() {
    hideAll();
    $('perks').classList.remove('hidden');
    renderShardBalances();
    renderPerks();
    $('perksGrid').scrollTop = 0;
    fitPerks(); requestAnimationFrame(fitPerks); setTimeout(fitPerks, 250); if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitPerks); // again once the fonts and the layout have settled
    $('perksBack').focus();
    hint('perks'); // BUILD_24 E1: the first time the Perks screen opens
  }
  // BUILD_32 A1: sizes the bar list (the Perks screen only; the shop, popups and leaderboard are not touched).
  //  - the list ends above the host badge's top edge (hud.BADGE_SAFE_ZONE, PERKS_BADGE_GAP above it), so nothing tappable or readable sits behind the badge;
  //  - about PERKS_BARS_SHORT bars at a time on a short screen, PERKS_BARS_TALL on a taller one, then half a bar cut by the bottom edge (it says "more below"); a bar is never
  //    shorter than its content (the text floor stays), so a very short phone screen shows a few bars less cleanly;
  //  - price and Buy sit at least PERKS_BUY_INSET screen px from the window's right edge, vertically centred;
  //  - the layout in use is data-layout on the grid: full (name, text, value, pips), tight (the pips beside the name) or drop (price and Buy under the text, beside the icon column).
  let perksInfo = null; // what the last fit chose (read by the tests)
  function fitPerks() {
    const scr = $('perks'), list = $('perksList'), grid = $('perksGrid');
    if (!scr || !list || !grid || scr.classList.contains('hidden')) return;
    const Z = C.hud.BADGE_SAFE_ZONE, sc = Stage.scale || 1;
    const tf = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--tf')) || 11;
    const px = (v) => v.toFixed(1) + 'px';
    const set = (k, v) => grid.style.setProperty(k, v);
    list.style.marginBottom = '';
    if (Z.w && Z.h) {
      const r = list.getBoundingClientRect();
      const over = r.right > window.innerWidth - Z.w ? r.bottom + MT.PERKS_BADGE_GAP * sc - (window.innerHeight - Z.h) : 0;
      if (over > 0) list.style.marginBottom = px(over / sc);
    }
    const H = list.clientHeight, edge = MT.PERKS_EDGE, gap = MT.PERKS_BAR_GAP;
    const N = H >= MT.PERKS_TALL_MIN_H ? MT.PERKS_BARS_TALL : MT.PERKS_BARS_SHORT;
    const hTarget = Math.max(MT.PERKS_BAR_MIN_H, Math.min(MT.PERKS_BAR_MAX_H, (H - edge - N * gap) / (N + 0.5)));
    const u = Math.min(MT.PERKS_FONT_MAX, Math.max(tf, hTarget * MT.PERKS_FONT_K));
    const padY = MT.PERKS_PAD_Y, bw = 6; // the bar's border
    set('--pk-gap', px(gap)); set('--pk-edge', px(edge)); set('--pk-scroll-w', px(MT.PERKS_SCROLL_W)); set('--pk-fade-h', px(MT.PERKS_FADE_H));
    set('--pk-u', px(u)); set('--pk-pady', px(padY)); set('--pk-padx', px(MT.PERKS_PAD_X)); set('--pk-cgap', px(MT.PERKS_COL_GAP)); set('--pk-pip', px(Math.max(MT.PERKS_PIP_MIN, u * MT.PERKS_PIP_K)));
    const iconFor = (hh) => Math.max(0, Math.min(MT.PERKS_ICON_MAX, hh - 2 * padY - bw));
    set('--pk-icon', px(iconFor(hTarget)));
    // price and Buy end PERKS_BUY_INSET screen px from the window's right edge (the badge is 200 px wide)
    const first = grid.querySelector('.perk');
    if (!first) return;
    const barRight = first.getBoundingClientRect().right;
    set('--pk-inset', px(Math.max(0, (MT.PERKS_BUY_INSET - (window.innerWidth - barRight)) / sc)));
    // measure each layout's natural bar height (the icon takes no height while measuring) and whether any text wraps onto a second line
    const wraps = () => [...grid.querySelectorAll('.perk-name, .perk-desc, .perk-eff')].some((e) => e.offsetHeight > parseFloat(getComputedStyle(e).lineHeight) * 1.6);
    const tries = ['full', 'tight', 'drop'].map((layout) => {
      grid.dataset.layout = layout;
      grid.classList.add('measuring');
      const need = Math.max(...[...grid.querySelectorAll('.perk')].map((p) => p.offsetHeight));
      const w = wraps();
      grid.classList.remove('measuring');
      return { layout, need, wraps: w };
    });
    const fits = tries.find((t) => !t.wraps && t.need <= hTarget + 0.5);
    const clean = tries.filter((t) => !t.wraps);
    const pick = fits || (clean.length ? clean.reduce((a, b) => (b.need < a.need ? b : a)) : tries.reduce((a, b) => (b.need < a.need ? b : a)));
    grid.dataset.layout = pick.layout;
    // the bar height: the target, or its content if that is taller; then nudge it so the bar cut by the bottom edge is clearly about half a bar
    let hh = Math.max(pick.need, hTarget);
    const vis = (H - edge + gap) / (hh + gap);
    let n = Math.floor(vis);
    const frac = vis - n;
    if (frac < MT.PERKS_CUT_MIN) n = Math.max(1, n - 1);
    if (frac < MT.PERKS_CUT_MIN || frac > MT.PERKS_CUT_MAX) hh = Math.max(pick.need, (H - edge - n * gap) / (n + 0.5));
    set('--pk-h', px(hh)); set('--pk-icon', px(iconFor(hh)));
    perksInfo = { layout: pick.layout, barH: hh, need: pick.need, listH: H, bars: (H - edge + gap) / (hh + gap) };
    perksScroll();
  }
  // the "more below" marks: a fade over the bottom of the list and a slim scroll marker, both gone once the list is at its end
  function perksScroll() {
    const list = $('perksList'), grid = $('perksGrid'), tr = $('perksTrack');
    if (!list || !grid || !tr) return;
    const total = grid.scrollHeight, view = grid.clientHeight;
    list.classList.toggle('more', total > view + 2 && grid.scrollTop + view < total - 2);
    tr.style.setProperty('--pk-thumb-h', (Math.max(0.08, Math.min(1, view / Math.max(1, total))) * 100).toFixed(1) + '%');
    tr.style.setProperty('--pk-thumb-y', ((grid.scrollTop / Math.max(1, total)) * 100).toFixed(1) + '%');
  }
  $('perksGrid').addEventListener('scroll', perksScroll, { passive: true });
  window.addEventListener('nr:fit', fitPerks);
  window.addEventListener('resize', fitPerks);
  function renderPerks(boughtId = null) {
    const T = C.text.meta, grid = $('perksGrid'), keep = grid.scrollTop;
    grid.innerHTML = MT.PERKS.map((p) => {
      const lvl = perkLevel(p.id);
      const max = lvl >= MT.PERK_MAX_LEVEL;
      const cur = lvl ? p.fmt(p.values[lvl - 1]) : p.none;
      const eff = max ? `<b>${cur}</b>` : `${cur} <i>→</i> <b>${p.fmt(p.values[lvl])}</b>`;
      const cost = perkCost(p.id);
      const can = !max && meta.shards >= cost;
      const pips = Array.from({ length: MT.PERK_MAX_LEVEL }, (_, i) => `<span class="pip${i < lvl ? ' on' : ''}${boughtId === p.id && i === lvl - 1 ? ' fill' : ''}"></span>`).join('');
      return `
        <div class="perk${max ? ' maxed' : ''}" data-perk="${p.id}" style="--tc:${MT.PERK_ICON_COLORS[p.id]}">
          <div class="perk-icon">${PERK_SVG[p.id] || ''}</div>
          <div class="perk-body">
            <div class="perk-name">${p.name}</div>
            <div class="perk-desc">${p.desc}</div>
            <div class="perk-eff"><span>${p.label}</span> ${eff}</div>
            <div class="perk-pips" aria-label="${T.level(lvl, MT.PERK_MAX_LEVEL)}">${pips}</div>
          </div>
          <div class="perk-buy">
            ${max ? '' : `<span class="perk-cost${can ? '' : ' short'}">${shardIco()}${cost}</span>`}
            <button class="btn perk-btn" data-buy="${p.id}" ${can ? '' : 'disabled'}>${max ? T.max : T.buy}</button>
          </div>
        </div>`;
    }).join('');
    grid.scrollTop = keep;
  }
  $('perksGrid').addEventListener('click', (e) => {
    const b = e.target.closest('[data-buy]');
    if (!b || b.disabled) return;
    if (buyPerk(b.dataset.buy)) {
      Sound.play('coin');
      renderShardBalances();
      renderPerks(b.dataset.buy);
      fitPerks();
    } else Sound.play('error');
  });
  $('perksBack').addEventListener('click', () => showHome());
  $('perksBtn').addEventListener('click', () => { Sound.unlock(); if (metaOk) setFlag(MT.FLAGS.perksTapped); showPerks(); }); // the screen redraws the glow: it stays only while an upgrade is affordable
  $('replayBtn').textContent = C.text.meta.replayTutorial;
  $('replayBtn').addEventListener('click', () => { Sound.unlock(); Sound.startMusic(); askNewRun(() => ensureUsername(() => newRun({ replayTutorial: true }))); });

  // dev tools (BUILD_13 §5): shards and perks.
  function godMeta(kind, btn) {
    if (kind === 'add') meta.shards += C.debug.GOD_SHARDS;
    else if (kind === 'max') MT.PERKS.forEach((p) => { meta.perks[p.id] = MT.PERK_MAX_LEVEL; });
    else if (kind === 'reset') { meta.shards = 0; meta.lastRunId = null; MT.PERKS.forEach((p) => { meta.perks[p.id] = 0; }); }
    else if (kind === 'resetPerks') MT.PERKS.forEach((p) => { meta.perks[p.id] = 0; }); // BUILD_16 §11: every perk to level 0 in one tap: no confirmation, no refund
    else if (kind === 'tutorial') meta.flags = {}; // the tutorial and every one-time tip show again
    else if (kind === 'resetBoard') { meta.board = []; }
    else if (kind === 'resetUser') { saveUser(null); try { localStorage.removeItem(LB.QUEUE_KEY); } catch (e) { /* none */ } }
    else if (kind === 'setBest') meta.best = Math.max(0, Math.floor(Number(((btn && btn.closest('.god-row').querySelector('.god-best')) || {}).value) || 0));
    saveMeta();
    renderShardBalances();
    renderBest();
    if (!$('perks').classList.contains('hidden')) renderPerks();
    Sound.play('coin');
  }
  $('perksBtn').firstElementChild.textContent = C.text.meta.perksButton;
  $('perksTitle').textContent = C.text.meta.perksTitle;
  $('perksBack').textContent = C.text.meta.back;

  // ---------- Relic UI (BUILD_15) ----------
  // Icons are SVG files (config relics.RELIC_ICONS), loaded once and used as images.
  const RELIC_URL = {};
  const relicIconsReady = Promise.all(Object.entries(CR.RELIC_ICONS).map(([k, file]) => loadText(file).then((t) => { RELIC_URL[k] = dataUrl(t); })))
    .then(() => { renderRelicBar(); if (S && S.shop && !$('shop').classList.contains('hidden')) renderShop(); })
    .catch((e) => console.warn('relic icons not loaded', e));
  const relicImg = (id) => (RELIC_URL[RELIC[id].icon] ? `<img class="relic-img" alt="" src="${RELIC_URL[RELIC[id].icon]}">` : '<span class="relic-img"></span>');
  // a small badge on the icon for relics that count something (Tidy Deck: removals left); not shown at 0
  const relicBadge = (id) => { const b = RELIC_BEHAVIOUR[id] && RELIC_BEHAVIOUR[id].badge; const n = b && S ? b(S.relicState[id] || {}, RELIC[id]) : null; return n > 0 ? n : null; };
  const relicIcon = (id) => `<span class="relic-ico${relicUsed(id) ? ' used' : ''}" data-relic="${id}" tabindex="0" role="img" aria-label="${RELIC[id].name}">${relicImg(id)}${relicBadge(id) ? `<b class="relic-badge">${relicBadge(id)}</b>` : ''}</span>`;
  const tierText = (id) => CR.TIER_TEXT[RELIC[id].tier];
  // The HUD's relic row: icons are RELIC_ICON big; the row stops left of the reserved center column and wraps downward; with more than
  // maxRows rows the icons shrink to RELIC_ICON_MIN, and past that the last slot is a "+N" chip that opens the full list. In the shop the
  // relics have their own plan (perk size, the right side of the top row).
  // BUILD_24 A1: on every screen that covers the fight (shop, a room, the result popup) the HUD stays on top and its rows go to one top row each
  // (perks left, relics right), so the content below never sits under them. body.hud-top marks those screens.
  const hudRows = (shopRows, fightRows) => (document.body.classList.contains('hud-top') ? shopRows : fightRows);
  const inShop = () => document.body.classList.contains('hud-top');
  function syncHudTop() {
    const on = document.body.classList.contains('shop-open') || ['room', 'result'].some((id) => $(id) && !$(id).classList.contains('hidden'));
    if (document.body.classList.contains('hud-top') === on) return;
    document.body.classList.toggle('hud-top', on);
    if (S) { renderPerkBar(); renderRelicBar(); }
    window.dispatchEvent(new Event('nr:hudtop'));
  }
  ['shop', 'room', 'result'].forEach((id) => new MutationObserver(syncHudTop).observe($(id), { attributes: true, attributeFilter: ['class'] }));
  // BUILD_23 B: in the shop the perks stay on the left and the relics sit on the right of the same top row, mirroring each other; each side has half the width
  const shopSideW = () => Math.max(120, Stage.W / 2 - C.hud.HUD_EDGE_MARGIN - C.hud.ZONE_GAP);
  function hudRelicPlan(n) {
    const H = C.hud;
    if (inShop()) { // perk size, right side, up to MAX_RELIC_ROWS rows, then the "+N" chip
      const gap = H.PERK_GAP, size = H.PERK_ICON;
      const strip = offerStripWidth(); // BUILD_34: in a boss or relic offer: ONE row, to the right of the title
      const ow = !strip && document.body.classList.contains('shop-open') && S && S.shop && S.shop.owned; // BUILD_34 D: the shop's own plan (fitOwnedRelics): big icons in the free band above the card row
      if (ow) { const per = Math.max(1, Math.floor((ow.width + ow.gap) / (ow.size + ow.gap))), cap = per * ow.rows; return n <= cap ? { size: ow.size, shown: n, more: 0, owned: ow } : { size: ow.size, shown: cap - 1, more: n - (cap - 1), owned: ow }; }
      const per = Math.max(1, Math.floor(((strip ? strip - (size + gap) : shopSideW()) + gap) / (size + gap))); // (in an offer's strip, one icon's width is kept for the "+N" chip, which is wider than an icon)
      const cap = per * (strip ? 1 : H.MAX_RELIC_ROWS);
      return n <= cap ? { size, shown: n, more: 0 } : { size, shown: cap - 1, more: n - (cap - 1) };
    }
    const avail = hudLeftW();
    const gap = H.RELIC_GAP;
    const maxRows = H.MAX_RELIC_ROWS;
    const perRow = (s) => Math.max(1, Math.floor((avail + gap) / (s + gap)));
    let size = H.RELIC_ICON;
    while (size - H.RELIC_ICON_STEP >= H.RELIC_ICON_MIN && Math.ceil(n / perRow(size)) > maxRows) size -= H.RELIC_ICON_STEP;
    size = Math.max(H.RELIC_ICON_MIN, size);
    const cap = perRow(size) * maxRows;
    return n <= cap ? { size, shown: n, more: 0 } : { size, shown: cap - 1, more: n - (cap - 1) };
  }
  const moreChip = (id, n, label) => '<button class="relic-more" id="' + id + '" aria-label="' + label + '">+' + n + '</button>';
  // The perk row: PERK_ICON badges; in the shop one row, then a "+N" chip that opens the list.
  function hudPerkPlan(n) {
    const H = C.hud;
    const maxRows = hudRows(H.SHOP_PERK_ROWS, 99);
    const per = Math.max(1, Math.floor(((inShop() ? shopSideW() : hudLeftW()) + H.PERK_GAP) / (H.PERK_ICON + H.PERK_GAP)));
    const cap = per * maxRows;
    return n <= cap ? { shown: n, more: 0 } : { shown: cap - 1, more: n - (cap - 1) };
  }
  // BUILD_34: while the boss or relic offer is open, the HUD's relic icons form ONE strip to the right of the offer's title (smaller icons, then the "+N" chip): they never sit on the title or above a tile,
  // so the offer keeps its whole room however many relics are owned. The width is what is left between the title and the stage edge; 0 means no offer is open (the usual rows apply).
  function offerStripWidth() {
    const room = $('room');
    if (!room || room.classList.contains('hidden') || !room.querySelector('.relic-offer') || !document.body.classList.contains('hud-top')) return 0;
    const t = room.querySelector('.room-title');
    if (!t) return 0;
    return Math.max(0, Stage.W - C.hud.HUD_EDGE_MARGIN - (t.stageRect().right + C.hud.ZONE_GAP));
  }
  function renderRelicBar() {
    const ids = S ? S.relics : [];
    const sig = ids.map((id) => id + (relicUsed(id) ? '*' : '') + (relicBadge(id) || '')).join() + Object.keys(RELIC_URL).length;
    const bar = $('relicBar');
    const host = inShop() ? $('hudIconsR') : $('hudIcons'); // the shop mirrors the perks: relics on the right
    if (host && bar.parentElement !== host) { host.appendChild(bar); bar.dataset.sig = ''; }
    const plan = hudRelicPlan(ids.length);
    const key = sig + '|' + plan.size + '|' + plan.shown + '|' + (plan.owned ? plan.owned.width + ',' + plan.owned.shift + ',' + plan.owned.top : '');
    if (host && host.id === 'hudIconsR') { host.style.top = plan.owned ? plan.owned.top + 'px' : ''; host.style.width = plan.owned ? plan.owned.width + 'px' : ''; host.style.marginRight = plan.owned && plan.owned.shift ? plan.owned.shift + 'px' : ''; }
    bar.style.gap = plan.owned ? plan.owned.gap + 'px' : '';
    if (bar.dataset.sig !== key) {
      bar.dataset.sig = key;
      bar.innerHTML = ids.slice(0, plan.shown).map(relicIcon).join('') + (plan.more ? moreChip('relicMore', plan.more, C.text.hud.moreRelics) : '');
      const chip = bar.querySelector('#relicMore');
      if (chip) chip.addEventListener('click', openRelicList);
    }
    bar.classList.toggle('hidden', !ids.length);
    bar.style.setProperty('--relic-size', plan.size + 'px');
    syncHudH();
  }
  // The full relic list (the "+N" chip): every relic, tap one for its tooltip, tap the dim or the close button to leave.
  function openRelicList() { openIconList(S.relics.map(relicIcon)); }
  function openIconList(items) {
    if ($('relicList')) return;
    const box = document.createElement('div');
    box.id = 'relicList';
    box.className = 'overlay';
    box.innerHTML = '<div class="panel relic-list-panel"><div class="relic-list-grid">' + items.join('') + '</div><button class="btn" id="relicListClose">' + C.text.hud.close + '</button></div>';
    Stage.el.appendChild(box);
    const close = () => { hideTip(); box.remove(); };
    box.addEventListener('click', (e) => { if (e.target === box) close(); });
    $('relicListClose').addEventListener('click', close);
  }
  // BUILD_17 §1: the bar is laid out from the relic list on every add, remove, resize and window change (never patched by position)
  window.addEventListener('nr:fit', () => { if (S) renderRelicBar(); });
  window.addEventListener('orientationchange', () => { if (S) renderRelicBar(); });
  if (window.ResizeObserver) new ResizeObserver(() => { if (S) renderRelicBar(); }).observe($('app'));
  function removeRelic(id) {
    if (!S || !S.relics.includes(id)) return;
    { const b = RELIC_BEHAVIOUR[id]; if (b && b.onRemove) b.onRemove(RELIC[id], S.relicState[id] || {}); }
    S.relics = S.relics.filter((x) => x !== id);
    delete S.relicState[id];
    renderRelicBar();
  }
  // BUILD_16 §5: a relic's effect fired: a short pulse on its icon, and a small label that rises. A pulse that is playing RESTARTS
  // (the animation class is removed and added again), so frequent relics never queue or stack. Pulses wait while a screen is being built.
  let deferPulses = null;
  const flushPulses = () => { const q = deferPulses || []; deferPulses = null; q.forEach(([id, text]) => pulseRelic(id, text)); };
  const fireLabels = new Map();
  // Pulses are gathered per animation frame: however many times a relic fires inside one frame (a shop that boosts five offers, a ÷ played
  // twice), its icon restarts ONCE and one label rises, so nothing queues and a burst costs one layout, not hundreds.
  const pulseQueue = new Map();
  let pulseFrame = 0;
  function pulseRelic(id, text) {
    if (deferPulses) { deferPulses.push([id, text]); return; }
    pulseQueue.set(id, text || pulseQueue.get(id) || '');
    if (!pulseFrame) pulseFrame = requestAnimationFrame(runPulses);
  }
  function runPulses() {
    pulseFrame = 0;
    renderRelicBar(); // a one-time relic may have just turned grey
    for (const [id, text] of pulseQueue) {
      // the icon the player can see: the HUD's, or the shop's own copy while the shop covers the HUD
      const els = [...document.querySelectorAll(`.relic-bar [data-relic="${id}"]`)].filter((el) => {
        const r = el.stageRect();
        if (!r.width) return false;
        const pt = Stage.toScreen(r.left + r.width / 2, r.top + r.height / 2);
        const top = document.elementFromPoint(pt.x, pt.y);
        return !!top && el.contains(top);
      });
      els.forEach((el) => restartAnim(el, 'fired'));
      if (!text || !els.length) continue;
      const r = els[0].stageRect();
      const old = fireLabels.get(id);
      if (old) old.remove();
      fireLabels.set(id, floatText(text, r.left + r.width / 2, r.bottom + 16, CR.FIRE_LABEL_COLOR, 'float-label float-small relic-fire-label'));
    }
    pulseQueue.clear();
  }
  // A short banner (Safety Net!, and the like), the same look as Second Wind's.
  function showBanner(text, color = CR.BANNER_COLOR) {
    const el = document.createElement('div');
    el.className = 'wind-banner';
    el.style.setProperty('--tc', color);
    el.innerHTML = `<span class="wb-text"><b>${text}</b></span>`;
    Stage.el.appendChild(el);
    setTimeout(() => el.remove(), MT.SECOND_WIND_BANNER_MS);
  }
  // Tooltips (BUILD_15 §2.7): hover or tap on anything with data-relic. Name, tier, the exact effect, and its state.
  const tipEl = document.createElement('div');
  tipEl.className = 'relic-tip hidden';
  tipEl.setAttribute('role', 'tooltip');
  Stage.el.appendChild(tipEl);
  let tipFor = null;
  function showTip(el) {
    if (el.dataset.perkIco) return showPerkTip(el);
    const id = el.dataset.relic;
    if (!RELIC[id]) return;
    const d = RELIC[id];
    tipFor = el;
    tipEl.innerHTML = `<div class="rt-name">${d.name}</div><div class="rt-tier rt-${d.tier}">${tierText(id)}</div><div class="rt-text">${d.tooltip(d, S && S.relicState[id])}${relicUsed(id) ? C.text.relic.usedSuffix : ''}</div>`;
    placeTip(el);
  }
  // Perk icons by the health bar (BUILD_17 §4): name, level, what it does at that level; " Used." once a one-time perk is spent.
  function showPerkTip(el) {
    const id = el.dataset.perkIco;
    const p = PERK[id];
    if (!p || !S) return;
    const lvl = S.perks[id] || 0;
    const T = C.text.meta;
    tipFor = el;
    tipEl.innerHTML = `<div class="rt-name">${p.name}</div><div class="rt-tier rt-perk">${T.perkLevelLine(lvl, MT.PERK_MAX_LEVEL)}</div><div class="rt-text">${p.tip(p.values[lvl - 1])}${perkUsed(id) ? T.perkUsed : ''}</div>`;
    placeTip(el);
  }
  function placeTip(el) {
    tipEl.classList.remove('hidden');
    // fully on screen: below the icon, or above it near the bottom edge, or beside it
    const r = el.stageRect();
    const w = tipEl.offsetWidth;
    const h = tipEl.offsetHeight;
    const m = 8;
    let x = r.left + r.width / 2 - w / 2;
    let y = r.bottom + m;
    if (y + h > Stage.H - m) y = r.top - h - m;
    if (y < m) { y = Math.max(m, Math.min(Stage.H - h - m, r.top + r.height / 2 - h / 2)); x = r.right + m + w > Stage.W - m ? r.left - w - m : r.right + m; }
    x = Math.max(m, Math.min(Stage.W - w - m, x));
    tipEl.style.left = x + 'px';
    tipEl.style.top = y + 'px';
  }
  function hideTip() { tipFor = null; tipEl.classList.add('hidden'); }
  const TIP_SEL = '[data-relic], [data-perk-ico]';
  const OWNED_SEL = '.relic-bar [data-relic], .end-icons [data-relic], #relicList [data-relic]'; // BUILD_34 D: the owned relics: a tap opens the info popup
  document.addEventListener('click', (e) => { const el = e.target.closest && e.target.closest(OWNED_SEL); if (el && S && S.relics.includes(el.dataset.relic)) openOwnedRelicInfo(el.dataset.relic); });
  document.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches(OWNED_SEL) && S && S.relics.includes(e.target.dataset.relic)) { e.preventDefault(); openOwnedRelicInfo(e.target.dataset.relic); } });
  // Mouse: hover. Finger or pen (and the mouse in force touch mode): tap to open, tap it again or tap elsewhere to close.
  document.addEventListener('pointerover', (e) => { if (Stage.isTouchEvent(e)) return; const el = e.target.closest && e.target.closest(TIP_SEL); if (el && el !== tipFor) showTip(el); });
  document.addEventListener('pointerout', (e) => { if (Stage.isTouchEvent(e)) return; const el = e.target.closest && e.target.closest(TIP_SEL); if (el && !el.contains(e.relatedTarget)) hideTip(); });
  document.addEventListener('focusin', (e) => { if (Stage.touch) return; const el = e.target.closest && e.target.closest(TIP_SEL); if (el) showTip(el); });
  document.addEventListener('focusout', () => { if (!Stage.touch) hideTip(); });
  document.addEventListener('pointerdown', (e) => {
    if (!Stage.isTouchEvent(e)) return;
    const el = e.target.closest && e.target.closest(TIP_SEL);
    if (!el) return hideTip();
    if (el.matches(OWNED_SEL)) return hideTip(); // BUILD_34 D: an owned relic opens its popup on the click instead of the small tip
    if (tipFor === el) hideTip(); else showTip(el);
  }, { passive: true, capture: true });

  // Mulligan (BUILD_15 §3.4): after the opening hand is dealt and before any play, throw back any cards and draw as many new
  // ones. The new draw can't be the thrown cards; they go into the pile and can be drawn later. The opening hand cap holds.
  function doMulligan(f, ids) {
    const P = C.player;
    const thrown = f.hand.filter((c) => ids.includes(c.id));
    if (!thrown.length) return [];
    const thrownIds = new Set(thrown.map((c) => c.id));
    const keptCards = f.hand.filter((c) => !thrownIds.has(c.id));
    f.draw.push(...thrown);
    shuffle(f.draw);
    const count = (list, fn) => list.filter(fn).length;
    const fits = (c, list) => (c.special ? count(list, (x) => x.special) < P.HAND_MAX_SPECIAL_OPEN : c.op === '÷' ? count(list, (x) => !x.special && x.op === '÷') < P.HAND_MAX_DIVISION_OPEN : true);
    const repl = [];
    const now = keptCards.slice();
    for (let i = 0; i < thrown.length; i++) {
      const j = f.draw.findIndex((c) => !thrownIds.has(c.id) && fits(c, now));
      if (j < 0) break;
      const [c] = f.draw.splice(j, 1);
      repl.push(c);
      now.push(c);
      f.dealt.add(c.id);
    }
    // the new cards take the places of the thrown ones
    let r = 0;
    f.hand = f.hand.map((c) => (thrownIds.has(c.id) ? repl[r++] || null : c)).filter(Boolean);
    return repl;
  }
  function startMulligan(f) {
    const X = C.text.relic.mulligan;
    f.mulligan = { sel: new Set(), wasLocked: S.locked };
    S.locked = true;
    const bar = $('mullBar');
    const draw = () => {
      const n = f.mulligan.sel.size;
      $('mullHint').textContent = X.hint;
      $('mullThrow').textContent = X.throwBack(n);
      $('mullThrow').disabled = n === 0;
      $('mullKeep').textContent = n ? X.keep : X.none;
      $('hand').querySelectorAll('.card').forEach((el) => el.classList.toggle('mull-sel', f.mulligan.sel.has(Number(el.dataset.id))));
    };
    f.mulligan.draw = draw;
    bar.classList.remove('hidden');
    $('hand').classList.add('mull-mode');
    $('mullThrow').onclick = () => finishMulligan(f, [...f.mulligan.sel]);
    $('mullKeep').onclick = () => finishMulligan(f, []);
    draw();
  }
  function finishMulligan(f, ids) {
    if (!f.mulligan) return;
    const was = f.mulligan.wasLocked;
    if (ids.length) { doMulligan(f, ids); relicFired('mulligan', FX.thrown(ids.length)); }
    f.mulligan = null;
    f.holdFreeze = false;
    $('mullBar').classList.add('hidden');
    $('hand').classList.remove('mull-mode');
    S.locked = was;
    refill(); // tops the hand up if the pile ran short (normal draws, thrown cards allowed again)
    renderFight(false, true);
    updateSurrender();
    Sound.play('card');
  }
  $('hand').addEventListener('click', (e) => {
    const f = S && S.fight;
    if (!f || !f.mulligan) return;
    const el = e.target.closest('.card');
    if (!el) return;
    e.stopPropagation();
    const id = Number(el.dataset.id);
    if (f.mulligan.sel.has(id)) f.mulligan.sel.delete(id); else f.mulligan.sel.add(id);
    Sound.play('click');
    f.mulligan.draw();
  }, true);

  // Sharpening Stone (BUILD_15 §3.8): a full-screen picker of the deck, 4 per row. Plus, minus and × cards can be chosen;
  // ÷ and specials are greyed out. The chosen card grows by SHARPEN_FACTOR for good.
  const sharpenable = (c) => !c.special && ['+', '-', '×'].includes(c.op);
  const sharpenValue = (c) => Math.max(halfUp(c.v * RELIC.sharpening_stone.SHARPEN_FACTOR), c.v + 1);
  function openStonePicker(done) {
    const X = C.text.relic.stone;
    const box = $('stonePicker');
    let sel = null;
    const finish = (chosen) => { box.classList.add('hidden'); box.innerHTML = ''; hideTip(); done(chosen === true); };
    box.innerHTML = `
      <div class="stone-panel">
        <h2 class="stone-title">${X.title}</h2>
        <p class="stone-sub">${S.deck.some(sharpenable) ? X.sub : X.noTarget}</p>
        <div class="stone-body">
          <div class="stone-grid" id="stoneGrid"></div>
          <div class="stone-side">
            <div class="stone-preview" id="stonePreview"><span class="stone-hint">${X.pick}</span></div>
            <div class="stone-actions"><button class="btn" id="stoneChoose" disabled>${X.choose}</button></div>
          </div>
        </div>
      </div>`;
    box.classList.remove('hidden');
    const grid = $('stoneGrid');
    const cols = C.exchange.GRID_COLUMNS;
    const gap = 14;
    const avail = Math.min(Stage.W * 0.52, 640);
    const cw0 = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--cw'));
    const ch0 = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ch'));
    const rows = Math.ceil(S.deck.length / cols);
    const w = Math.min(cw0 * 1.25, (avail - gap * (cols - 1)) / cols, ((Stage.H * 0.66 - gap * (Math.min(rows, 3) - 1)) / Math.min(rows, 3)) * (cw0 / ch0));
    grid.style.gridTemplateColumns = `repeat(${cols}, ${w}px)`;
    grid.style.gap = gap + 'px';
    S.deck.forEach((c) => {
      const el = cardEl(c);
      el.style.setProperty('--cw', w + 'px');
      el.style.setProperty('--ch', (w * ch0) / cw0 + 'px');
      el.classList.add('stone-card');
      const ok = sharpenable(c);
      el.classList.toggle('off', !ok);
      if (ok) el.onclick = () => {
        sel = c;
        grid.querySelectorAll('.stone-card').forEach((x) => x.classList.remove('sel'));
        el.classList.add('sel');
        const nv = sharpenValue(c);
        const pv = $('stonePreview');
        pv.innerHTML = '<div class="sp-old"></div><span class="sp-arrow">→</span><div class="sp-new"></div>';
        const a = cardEl(c);
        const b = cardEl(restyled(c, c.op, nv));
        [a, b].forEach((x) => { x.style.setProperty('--cw', w * 1.05 + 'px'); x.style.setProperty('--ch', (w * 1.05 * ch0) / cw0 + 'px'); });
        pv.querySelector('.sp-old').appendChild(a);
        pv.querySelector('.sp-new').appendChild(b);
        fitCardText(pv);
        $('stoneChoose').disabled = false;
        Sound.play('tick');
      };
      grid.appendChild(el);
    });
    fitCardText(grid);
    $('stoneChoose').onclick = () => {
      if (!sel) return;
      const i = S.deck.findIndex((x) => x.id === sel.id);
      if (i >= 0) S.deck[i] = restyled(sel, sel.op, sharpenValue(sel));
      if (sel.pocket) S.deck[i].pocket = true;
      S.stoneDone = true;
      Sound.play('coin');
      finish(true);
    };
    if (!S.deck.some(sharpenable)) { $('stoneChoose').textContent = X.close; $('stoneChoose').disabled = false; $('stoneChoose').onclick = () => finish(false); }
  }

  // Fresh Ink (BUILD_15 §3.5): after a purchase that arrived stronger, "Fresh Ink: +4 became +5" with the card before and after.
  function showInkPopup(from, to) {
    const el = document.createElement('div');
    el.className = 'ink-pop';
    el.innerHTML = `<div class="ink-title">${C.text.relic.freshInk(cardLabel(from), cardLabel(to))}</div><div class="ink-cards"><div class="ink-from"></div><span class="ink-arrow">→</span><div class="ink-to"></div></div>`;
    Stage.el.appendChild(el);
    const ch0 = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ch'));
    const cw0 = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--cw'));
    [['.ink-from', from], ['.ink-to', to]].forEach(([sel, c]) => {
      const x = cardEl(c);
      x.style.setProperty('--cw', cw0 * 1.2 + 'px');
      x.style.setProperty('--ch', ch0 * 1.2 + 'px');
      el.querySelector(sel).appendChild(x);
    });
    fitCardText(el);
    const close = () => el.remove();
    el.onclick = close;
    setTimeout(close, CR.INK_POPUP_MS);
  }

  // Offers (BUILD_15 §2.4 and Part C): a full-screen room with the relics laid out, their tooltip text on show.
  const unownedOf = (tier, exclude = []) => CR.RELICS.filter((r) => r.tier === tier && !owns(r.id) && !exclude.includes(r.id));
  function takeRelic(tier, exclude, tiers = [tier, ...CR.TIER_FALLBACK[tier]]) {
    for (const t of tiers) {
      const list = unownedOf(t, exclude);
      if (list.length) return list[randInt(0, list.length - 1)].id;
    }
    return null;
  }
  function heirloomOptions(recipe) {
    const picked = [];
    for (const slot of recipe.slots) {
      const tier = typeof slot === 'string' ? slot : Math.random() < CR[slot.chance] ? 'rare' : 'common';
      const id = takeRelic(tier, picked);
      if (id) picked.push(id);
    }
    return picked;
  }
  function bossOptions() {
    const picked = [];
    for (const tier of ['boss', 'rare', 'common']) {
      const list = shuffle(unownedOf(tier));
      while (list.length && picked.length < CR.BOSS_OFFER_RELICS) picked.push(list.pop().id);
    }
    // BUILD_33 C: Boss Bounty makes the coins and the HP bigger (rounded); Coin Magnet then applies to the coins as before
    const bounty = 1 + ((S && S.bossBounty) || 0) / 100;
    const alt = Math.random() < 0.5
      ? { kind: 'coins', coins: magnet(Math.round(randInt(CR.BOSS_ALT_COINS[0], CR.BOSS_ALT_COINS[1]) * bounty)) }
      : { kind: 'heal', hp: Math.round(CR.BOSS_ALT_HEAL * bounty) };
    if (bounty > 1) perkFired('bossBounty');
    return { relics: picked, alt };
  }
  function showRelicOffer({ title, relics, alt, onPick, onAlt }) {
    const X = C.text.relic;
    const col = C.treasure.ICON_COLORS;
    const tile = (id) => `
      <button class="relic-offer" data-pick="${id}">
        <span class="ro-icon" data-relic="${id}">${relicImg(id)}</span>
        <b class="ro-name">${RELIC[id].name}</b>
        <i class="ro-tier rt-${RELIC[id].tier}">${tierText(id)}</i>
        <span class="ro-text">${RELIC[id].tooltip(RELIC[id])}</span>
      </button>`;
    const altTile = alt ? `
      <button class="relic-offer alt" data-alt="1">
        <span class="ro-label">${X.altLabel}</span>
        ${alt.kind === 'coins' ? '<span class="coin-icon big"></span>' : `<span class="rw-ico" style="--tc:${col.heart}">${ICON.heart}</span>`}
        <b class="ro-name">${alt.kind === 'coins' ? X.altCoins(alt.coins) : X.altHeal(alt.hp)}</b>
      </button>` : '';
    openRoom(`
      <h2 class="room-title">${title}</h2>
      <div class="room-main"><div class="offer-row">${relics.map(tile).join('')}${altTile}</div></div>`);
    sizeRewardBoxes();
    $('roomPanel').querySelectorAll('[data-pick]').forEach((b) => { b.onclick = () => { hideTip(); onPick(b.dataset.pick); }; });
    const ab = $('roomPanel').querySelector('[data-alt]');
    if (ab) ab.onclick = () => { hideTip(); onAlt(alt); };
    Sound.play('card');
  }
  // BUILD_24 A10: the boxes are REWARD_BOX_H_SCALE taller than before (same width), as far as the room's height allows; the icon grows with them
  function sizeRewardBoxes() {
    const panel = $('roomPanel');
    const main = panel && panel.querySelector('.room-main');
    if (!main || !main.querySelector('.relic-offer')) return;
    const H = C.hud;
    panel.style.setProperty('--ro-h', '0px');
    panel.style.setProperty('--ro-icon', H.REWARD_ICON_MIN + 'px'); // measure the boxes with the smallest icon
    const boxes = [...main.querySelectorAll('.relic-offer')];
    const natural = Math.max(...boxes.map((b) => b.offsetHeight));
    let avail = main.clientHeight - 6;
    let limited = false;
    // the host's badge corner: no tappable box may reach into it, so the boxes end above it where they stand over it (never shorter than their own content)
    const Z = H.BADGE_SAFE_ZONE, sc = Stage.scale || 1;
    if (Z.w && Z.h) {
      const zl = window.innerWidth - Z.w, zt = window.innerHeight - Z.h;
      const right = Math.max(...boxes.map((b) => b.getBoundingClientRect().right));
      const mr = main.stageRect();
      limited = right > zl;
      // where the boxes stand over the corner they are put at the top of the room's main area and end above it
      if (limited) avail = Math.min(avail, (zt - Stage.oy) / sc - mr.top - 6);
    }
    main.classList.toggle('zone-limited', limited);
    const h = Math.max(natural, Math.min(H.REWARD_BOX_BASE_H * H.REWARD_BOX_H_SCALE, avail));
    panel.style.setProperty('--ro-h', Math.round(h) + 'px');
    panel.style.setProperty('--ro-icon', Math.round(Math.max(H.REWARD_ICON_MIN, Math.min(H.REWARD_ICON_MAX, H.REWARD_ICON_MIN + (h - natural) - 6))) + 'px'); // the spare height goes to the icon
  }
  window.addEventListener('nr:fit', sizeRewardBoxes);
  window.addEventListener('nr:hudtop', sizeRewardBoxes);
  function bossRelicOffer(done) {
    const { relics, alt } = bossOptions();
    showRelicOffer({
      title: C.text.relic.offerTitle,
      relics,
      alt,
      onPick: (id) => { closeRoom(); gainRelic(id, done); },
      onAlt: (a) => {
        if (a.kind === 'coins') { S.coins += a.coins; Sound.play('coin'); } else healBy(a.hp);
        renderHud(true);
        closeRoom();
        done();
      },
    });
  }
  function heirloomPick(done, level = perkValue('heirloom')) {
    if (!level) return done();
    const ids = heirloomOptions(level);
    if (!ids.length) return done();
    showRelicOffer({ title: C.text.relic.heirloomTitle, relics: ids, onPick: (id) => { closeRoom(); gainRelic(id, done); } });
  }

  // The shop's relic row (BUILD_15 §2.5): one Common and one Rare, never Boss, never owned; if a tier has none left, the other fills in.
  function rollShopRelics() {
    const out = [];
    const tiers = CR.SHOP_RELIC_TIERS;
    for (let i = 0; i < C.shop.SHOP_RELIC_COUNT; i++) {
      // the first two are one Common and one Rare; a third is a random Common or Rare (never Boss, never owned, never twice)
      const tier = i < tiers.length ? tiers[i] : tiers[randInt(0, tiers.length - 1)];
      const id = takeRelic(tier, out.map((t) => t.id), [tier, ...tiers.filter((x) => x !== tier)]);
      if (!id) continue;
      const range = RELIC[id].tier === 'rare' ? CR.RELIC_PRICE_RARE : CR.RELIC_PRICE_COMMON;
      out.push({ id, base: randInt(range[0], range[1]), sold: false });
    }
    return out;
  }
  function buyRelic(i) {
    const t = S.shop.relics[i];
    if (!t || t.sold) return;
    const price = relicPriceOf(t);
    if (S.coins < price) { Sound.play('error'); return; }
    const before = priceMap(); // the prices on the shelf right now
    spend(price);
    t.sold = true;
    renderShop();
    renderHud();
    gainRelic(t.id, () => {
      if (!S.shop) return renderHud();
      renderShop(before, priceRelicIds().filter((id) => id === t.id)); // Bargain Bin or Shard Magnet bought here: every price ticks to its new value, no re-entry needed (BUILD_16 §4)
      renderHud();
      emit('onShopShown', { shop: S.shop, only: t.id });
    });
  }
  // BUILD_18 §2.2: the tile shows the tooltip sentence without its bracket example (the example stays in the hover tooltip)
  const relicShopText = (d) => (d.shopText ? d.shopText(d) : d.tooltip(d).replace(/\s*\([^()]*\)\s*$/, ''));
  // BUILD_22 C: the relics for sale are tiles with an icon, a name, a rarity tag and a price. No sentence: a tap opens the popup.
  function relicShelfHtml() {
    const X = C.text.relic;
    const rs = S.shop.relics;
    if (!rs.length) return '<div class="s22-mid empty" id="relicShelf"></div>';
    return `
      <div class="s22-mid" id="relicShelf" data-count="${rs.length}">
        ${rs.map((t, i) => {
          const d = RELIC[t.id];
          const price = relicPriceOf(t);
          const can = !t.sold && S.coins >= price;
          return `
          <button class="s22-relic${t.sold ? ' sold' : ''}${can ? '' : ' cant'}" data-ri="${i}" aria-label="${d.name}: ${tierText(t.id)}">
            <span class="rt-icon">${relicImg(t.id)}</span>
            <span class="rt-text"><span class="rt-name">${d.name}</span><i class="rt-tierline rt-${d.tier}">${tierText(t.id)}</i></span>
            <span class="rt-pricebox"><span class="rt-price">${t.sold ? X.owned : `<span class="coin-icon"></span><span data-pk="relic${i}">${price}</span>`}</span></span>
          </button>`;
        }).join('')}
      </div>`;
  }

  // ---------- High score and the local leaderboard (BUILD_15 Part D) ----------
  // The board sits behind a small provider interface (top, qualifies, submit, reset) so an online one can replace the local one.
  const HS = C.highscore;
  const HS_TROPHY = () => HS.TROPHY_ICON;
  const HS_CROWN = () => HS.CROWN_ICON;
  // BUILD_16 §10: one entry per player and names are unique (capitals and spaces at the ends don't count: Sam = "sam ").
  const cleanName = (n) => String(n || '').trim().replace(/\s+/g, ' ').slice(0, HS.NAME_MAX);
  const nameKey = (n) => cleanName(n).toLowerCase();
  const LocalBoard = {
    top: () => Promise.resolve(meta.board.slice(0, HS.LEADERBOARD_SIZE)),
    qualifies: (score) => Promise.resolve(score > 0 && (meta.board.length < HS.LEADERBOARD_SIZE || score > meta.board[HS.LEADERBOARD_SIZE - 1].score)),
    find: (name) => Promise.resolve(meta.board.find((e) => nameKey(e.name) === nameKey(name)) || null),
    isTaken: (name) => Promise.resolve(meta.board.some((e) => nameKey(e.name) === nameKey(name))),
    // A name that is already on the board is the same player: their entry is updated in place, and only their best score is kept.
    submit: (entry) => {
      const i = meta.board.findIndex((e) => nameKey(e.name) === nameKey(entry.name));
      if (i < 0) meta.board.push(entry);
      else if (entry.score > meta.board[i].score) meta.board[i] = { ...entry, name: meta.board[i].name };
      else entry.id = meta.board[i].id;
      meta.board.sort((a, b) => b.score - a.score || a.date - b.date);
      meta.board = meta.board.slice(0, HS.LEADERBOARD_SIZE);
      saveMeta();
      return Promise.resolve(meta.board.findIndex((e) => e.id === entry.id) + 1);
    },
    reset: () => { meta.board = []; saveMeta(); return Promise.resolve(); },
  };
  let boardProvider = LocalBoard;
  const fmtDate = (t) => (t ? new Date(t).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : '');
  function renderBest() {
    document.querySelectorAll('.best-num').forEach((el) => { el.textContent = meta.best.toLocaleString(); });
  }
  // ---------- Online leaderboard (BUILD_25 C) ----------
  // Everything the page knows is public: the board is read through three small functions, and a score or a name is only ever written by the
  // submit-score Edge Function, which checks the player's secret. If the network is down the game goes on; the score waits in a local queue.
  const LB = C.leaderboard;
  const LT = C.text.lb;
  const lbBoard = () => (location.hostname === LB.LIVE_HOST ? 'live' : 'test');
  let lbUser = null;
  try { lbUser = JSON.parse(localStorage.getItem(LB.USER_KEY) || 'null'); } catch (e) { lbUser = null; }
  if (!lbUser || !lbUser.username || !lbUser.secret) lbUser = null;
  function saveUser(u) {
    lbUser = u;
    try { if (u) localStorage.setItem(LB.USER_KEY, JSON.stringify(u)); else localStorage.removeItem(LB.USER_KEY); } catch (e) { /* no storage: asked again next time */ }
  }
  async function lbHttp(path, body) {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), LB.NET_TIMEOUT_MS);
    try {
      const r = await fetch(LB.SUPABASE_URL + path, { method: 'POST', signal: ctl.signal, headers: { 'Content-Type': 'application/json', apikey: LB.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + LB.SUPABASE_ANON_KEY }, body: JSON.stringify(body) });
      return await r.json();
    } finally { clearTimeout(t); }
  }
  const lbRpc = (name, args) => lbHttp('/rest/v1/rpc/' + name, args);
  const lbFn = (body) => lbHttp('/functions/v1/' + LB.FUNCTION, body);

  // Name rules (the server checks them again): length, characters, and a basic rude-name filter that ignores spaces and common symbol swaps.
  const NAME_RE = new RegExp(LB.NAME_PATTERN);
  const SWAP = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b' };
  const normName = (n, one = 'i') => n.toLowerCase().replace(/[\s_-]+/g, '').replace(/[0134578]/g, (ch) => (ch === '1' ? one : SWAP[ch]));
  function lbNameProblem(raw) {
    const t = String(raw == null ? '' : raw).trim();
    if (t.length < LB.NAME_MIN && NAME_RE.test(t)) return 'short';
    if (t.length < LB.NAME_MIN || t.length > LB.NAME_MAX || !NAME_RE.test(t) || /\s{2,}/.test(t)) return 'bad';
    const a = normName(t), b = normName(t, 'l');
    return LB.BLOCKLIST.some((w) => a.includes(w) || b.includes(w)) ? 'rude' : null;
  }

  // C1: the username, asked once, before the first run.
  let nameGo = null, nameTimer = 0, nameSeq = 0;
  const setNameStatus = (text, cls = '') => { const e = $('nsStatus'); e.textContent = text; e.className = 'ns-status ' + cls; };
  let nameFlush = true, renameMode = false;
  function showNameStep(go, flushAfter = true, rename = false) { // rename: BUILD_29 B4, the same step used to change an existing name (it can be cancelled)
    nameGo = go;
    nameFlush = flushAfter;
    renameMode = rename;
    hideAll();
    $('nsCancel').textContent = LT.cancel;
    $('nsCancel').classList.toggle('hidden', !rename);
    $('nsTitle').textContent = rename ? LT.renameTitle : LT.nameTitle;
    $('nsConfirm').textContent = LT.confirm;
    $('nsHint').textContent = LT.nameHint;
    $('nsSkip').textContent = LT.playNow; // BUILD_28 A4: there is no "Not now": this button only appears when the server cannot be reached
    $('nsSkip').classList.add('hidden');
    $('nsInput').placeholder = LT.placeholder;
    $('nsInput').value = '';
    $('nsConfirm').disabled = true;
    setNameStatus('');
    $('nameStep').classList.remove('hidden');
    $('nsInput').focus();
  }
  const ensureUsername = (go) => (lbUser ? go() : showNameStep(go));
  function nameDone() { const go = nameGo; nameGo = null; $('nameStep').classList.add('hidden'); if (go) go(); }
  $('nsInput').addEventListener('input', () => {
    clearTimeout(nameTimer);
    const seq = ++nameSeq;
    const v = $('nsInput').value;
    $('nsConfirm').disabled = true;
    $('nsSkip').classList.add('hidden');
    if (!v.trim()) return setNameStatus('');
    const prob = lbNameProblem(v);
    if (prob) return setNameStatus(prob === 'short' ? LT.lenProblem : LT.bad, 'bad'); // (one line for every other kind of refusal: no hint about what is blocked)
    setNameStatus('');
    nameTimer = setTimeout(async () => {
      try {
        const free = await lbRpc('username_free', { p_name: v.trim() });
        if (seq !== nameSeq) return;
        if (free === true) { setNameStatus(''); $('nsConfirm').disabled = false; } else setNameStatus(LT.taken, 'bad'); // a fine name shows nothing: Confirm just becomes active
      } catch (e) { if (seq === nameSeq) { if (renameMode) { setNameStatus(LT.renameOffline); $('nsConfirm').disabled = false; return; } setNameStatus(LT.offline); $('nsSkip').classList.remove('hidden'); $('nsConfirm').disabled = false; } } // BUILD_28 A4: can't reach the server: say so, let the player start the run (a name is asked again at the next Play); Confirm still tries
    }, LB.NAME_DEBOUNCE_MS);
  });
  $('nsInput').addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter' && !$('nsConfirm').disabled) $('nsConfirm').click(); });
  $('nsConfirm').addEventListener('click', async () => {
    const v = $('nsInput').value.trim();
    const pr = lbNameProblem(v);
    if (pr) return setNameStatus(pr === 'short' ? LT.lenProblem : LT.bad, 'bad');
    $('nsConfirm').disabled = true;
    setNameStatus(LT.saving);
    if (renameMode) { // BUILD_29 B4: the server checks the player's secret, the rules, the unique name and the rate limit; the old name is kept on any failure
      try {
        const res = await lbFn({ action: 'rename', username: lbUser.username, secret: lbUser.secret, new_username: v });
        if (res && res.ok) { saveUser({ username: res.username, secret: lbUser.secret }); return nameDone(); }
        const er = res && res.error;
        if (er === 'auth') { saveUser(null); return setNameStatus(LT.renameAuth, 'bad'); }
        setNameStatus(er === 'taken' ? LT.taken : er === 'rate' ? LT.renameRate : LT.bad, 'bad');
      } catch (e) { setNameStatus(LT.renameOffline, 'bad'); }
      $('nsConfirm').disabled = !lbUser;
      return;
    }
    try {
      const res = await lbFn({ action: 'register', username: v });
      if (res && res.ok) { saveUser({ username: res.username, secret: res.secret }); if (nameFlush && lbPending()) lbFlush(); return nameDone(); } // a score waiting for a name goes up now
      setNameStatus(res && res.error === 'taken' ? LT.taken : LT.bad, 'bad');
    } catch (e) {
      setNameStatus(LT.offline, 'bad');
      $('nsSkip').classList.remove('hidden'); // the game never waits for the network: play now, choose a name next time
      $('nsConfirm').disabled = false;
    }
  });
  $('nsSkip').addEventListener('click', nameDone);
  $('nsCancel').addEventListener('click', nameDone); // a cancelled change just goes back (the name is unchanged)

  // C2: uploading. The run is queued first (only the best score per board matters), then sent; anything that cannot be sent waits for the next try.
  const readQueue = () => { try { const q = JSON.parse(localStorage.getItem(LB.QUEUE_KEY) || '[]'); return Array.isArray(q) ? q : []; } catch (e) { return []; } };
  const writeQueue = (q) => { try { localStorage.setItem(LB.QUEUE_KEY, JSON.stringify(q)); } catch (e) { /* no storage */ } };
  function lbQueueScore(entry) {
    const q = readQueue();
    const same = (x) => x.board === entry.board && x.board_version === entry.board_version && !x.refused; // BUILD_33: a refused run waits under its own flag (see markRefused) and never blocks a new one
    const old = q.find(same);
    if (old && old.score >= entry.score) return;
    writeQueue(q.filter((x) => !same(x)).concat(entry));
  }
  // BUILD_33: the server refused this run "for good" (no valid record, over the ceiling, ...). It is NOT dropped: it stays in the queue with the reason (and the server's detail), is tried again
  // later (the server may have been wrong, or fixed) up to REFUSED_MAX_TRIES times, REFUSED_RETRY_MS apart, and at most REFUSED_KEEP of them are kept. A refused run never blocks a new one.
  const refusedDue = (e) => !!e.refused && (e.tries || 0) < LB.REFUSED_MAX_TRIES && Date.now() - (e.lastTry || 0) >= LB.REFUSED_RETRY_MS;
  function markRefused(e, res) {
    const q = readQueue().map((x) => (x.at === e.at ? Object.assign({}, x, { refused: String(res.error || 'rejected'), detail: String(res.detail || ''), tries: (x.tries || 0) + 1, lastTry: Date.now() }) : x));
    const kept = q.filter((x) => x.refused).sort((a, b) => b.score - a.score).slice(0, LB.REFUSED_KEEP);
    writeQueue(q.filter((x) => !x.refused).concat(kept));
  }
  let lbBusy = false;
  async function lbFlush(retry = false) {
    if (!lbUser || lbBusy) return null;
    lbBusy = true;
    let last = null;
    try {
      for (const e of readQueue()) {
        if (e.refused && !(retry && refusedDue(e))) continue; // refused before: only the periodic retry (the menu) sends it again
        let res;
        try { res = await lbFn({ action: 'submit', username: lbUser.username, secret: lbUser.secret, board: e.board, board_version: e.board_version, game_version: e.game_version, best_chain: e.best_chain, score: e.score, stage: e.stage, run_seconds: e.run_seconds, record: e.record }); } catch (err) { last = { net: true }; break; }
        if (res && res.ok) { writeQueue(readQueue().filter((x) => x.at !== e.at)); last = res; } // sent
        else if (res && res.error === 'rate') { last = { rate: true }; break; }                   // too soon after the last one: try again in a moment
        else if (!res || res.error === 'server') { last = { net: true }; break; }                  // the server had a problem: keep it
        else if (res.error === 'auth') { saveUser(null); last = { auth: true }; break; }           // this device's saved name/secret is not in the database (players were wiped, or the secret is wrong): keep the score, drop the dead login so the name step comes up at the next Play, and the score goes out after that
        else { markRefused(e, res); last = res; }                                                   // refused for good (no valid record, over the ceiling...): kept with the reason, tried again later, and the Game Over screen says so
      }
    } finally { lbBusy = false; }
    return last;
  }
  // BUILD_28 A5: the Game Over screen says so when the score is not on the board yet (and only then): waiting for a name or login, no network, or refused by the server.
  function setEndNote(kind, res) {
    const box = $('endNote');
    if (!box) return;
    if (kind) {
      $('endNoteText').textContent = LT.note[kind] + (kind === 'rejected' && res && res.error ? ' ' + LT.noteReason(res.error) : '');
      $('endChoose').textContent = LT.chooseName;
      $('endChoose').classList.toggle('hidden', kind !== 'setup' || !!lbUser);
    }
    box.classList.toggle('hidden', !kind);
    refitEnd();
  }
  function lbSendFromEnd(attempt) {
    if (!lbUser) return setEndNote('setup');
    lbFlush().then((res) => {
      const el = $('endRank');
      if (!el) return;
      if (res && res.ok) { el.textContent = res.improved ? LT.rank(res.rank) : ''; setEndNote(null); }
      else if (res && res.rate && attempt < 3) setTimeout(() => lbSendFromEnd(attempt + 1), (LB.SUBMIT_COOLDOWN_S + 1) * 1000);
      else if (res && res.auth) setEndNote('setup');      // the saved login was dead: it is gone, the score waits for a new name
      else if (res && (res.net || res.rate)) setEndNote('net');
      else if (res) setEndNote('rejected', res);
    });
  }
  const lbBestRun = () => { try { return JSON.parse(localStorage.getItem(LB.BEST_RUN_KEY) || 'null'); } catch (e) { return null; } };
  // the best run of this board, kept with its record so it can be sent again (see lbEnsureBest); a run that used a God tool is never kept
  function lbKeepBest(e) {
    if (S && S.godUsed) return;
    if (!e.record || !Array.isArray(e.record.stages)) return;
    const old = lbBestRun();
    if (old && old.board === e.board && old.board_version === e.board_version && old.score >= e.score) return;
    try { localStorage.setItem(LB.BEST_RUN_KEY, JSON.stringify(e)); } catch (x) { /* no storage */ }
  }
  // BUILD_28 A5: if the server has no row for this player (a wiped board), the best run kept here is sent again through the same validated path. No valid record: nothing happens.
  let bestChecked = '';
  async function lbEnsureBest() {
    if (!lbUser) return;
    const b = lbBestRun();
    if (!b || b.board !== lbBoard() || b.board_version !== LB.BOARD_VERSION || !b.record || !Array.isArray(b.record.stages) || !(b.score > 0)) return;
    const key = lbUser.username + '|' + b.score;
    if (bestChecked === key) return;
    bestChecked = key;
    try {
      const me = await lbRpc('leaderboard_me', { p_board: b.board, p_version: b.board_version, p_name: lbUser.username });
      if (!Array.isArray(me)) return; // unknown answer
      // BUILD_33: no row, or a row with a LOWER score than the best run kept here (that run was refused or lost before): send it again, at most BEST_RESEND_MAX times
      const lower = me.length && Number(me[0].score) < b.score && (b.resends || 0) < LB.BEST_RESEND_MAX;
      if (me.length && !lower) return;
      if (readQueue().some((x) => x.board === b.board && x.board_version === b.board_version && x.score >= b.score)) return; // already waiting (or refused and being retried)
      if (lower) { try { localStorage.setItem(LB.BEST_RUN_KEY, JSON.stringify(Object.assign({}, b, { resends: (b.resends || 0) + 1 }))); } catch (x) { /* no storage */ } }
      const send = Object.assign({}, b, { at: Date.now() }); delete send.resends;
      lbQueueScore(send);
      lbFlush();
    } catch (e) { bestChecked = ''; /* offline: try at the next menu */ }
  }
  function lbRunEnded() {
    if (!S || S.score <= 0) return;
    const entry = { best_chain: S.stats.bestChain, score: S.score, stage: S.stage, run_seconds: Math.round(clockMs() / 1000), record: S.runRecord || null, game_version: LB.GAME_VERSION, board: lbBoard(), board_version: LB.BOARD_VERSION, at: Date.now() };
    lbQueueScore(entry); // queued even with no login: it goes up once a name exists
    lbKeepBest(entry);
    lbSendFromEnd(0);
  }
  // BUILD_29 C1: dev tools's "Reset local data": after a confirm, everything this game keeps on this device (the best score, the saved run, the name and secret, queued scores, hints, settings,
  // perks and shards) is cleared, and the page reloads to the main menu. Only the God unlock itself stays (so dev tools does not need unlocking again).
  function resetLocalData() {
    try {
      const keep = C.debug.GOD_STORAGE_KEY;
      Object.keys(localStorage).filter((k) => /^numrush/.test(k) && k !== keep).forEach((k) => localStorage.removeItem(k));
    } catch (e) { /* no storage: nothing to clear */ }
    location.reload();
  }
  function askResetLocal() {
    const A = C.text.god.resetLocalAsk;
    $('askTitle').textContent = A.title; $('askText').textContent = A.text; $('askKeep').textContent = A.cancel; $('askStart').textContent = A.ok;
    $('newRunAsk').classList.remove('hidden');
    oneLineButtons($('newRunAsk').querySelector('.panel'), true);
    $('askKeep').focus();
    $('askStart').onclick = () => { $('newRunAsk').classList.add('hidden'); resetLocalData(); };
  }
  // BUILD_28 A6: dev tools only, and only ever to the TEST board: a made-up run (every fight a one-card win) with a record the server accepts. Impossible on the live host.
  const lbIsLive = () => location.hostname === LB.LIVE_HOST;
  async function godSubmitTest() {
    if (lbIsLive() || lbBoard() !== 'test') return { ok: false, error: 'live' }; // never on the live host: nothing is sent
    if (!lbUser) return { ok: false, error: 'no name' };
    const TS = LB.TEST_SCORE, sc = C.scoring;
    const n = randInt(TS.STAGES_MIN, TS.STAGES_MAX);
    const stages = []; let total = 0;
    for (let i = 1; i <= n; i++) {
      const start = randInt(TS.START_MIN, TS.START_MAX), left = randInt(0, TS.LEFTOVER_MAX);
      const base = sc.fightBase + sc.fightBasePerStage * (i - 1), m = Math.min(sc.CHAIN_MAX, sc.CHAIN_START + sc.CHAIN_STEP * (i - 1));
      const pts = Math.round((base + left * sc.perLeftoverCard) * m);
      total += pts;
      stages.push({ n: i, k: 'fight', plays: [['-', start, 0, start, 0]], pts, base, left, m });
    }
    let res;
    try { res = await lbFn({ action: 'submit', username: lbUser.username, secret: lbUser.secret, board: 'test', board_version: LB.BOARD_VERSION, game_version: LB.GAME_VERSION, best_chain: n, score: total, stage: n, run_seconds: n * TS.SECONDS_PER_STAGE, record: { v: 1, stages } }); } catch (e) { return { ok: false, error: 'network' }; }
    return Object.assign({ score: total }, res);
  }
  const lbPending = () => readQueue().some((x) => !x.refused);
  const lbRefusedDue = () => readQueue().some(refusedDue);

  // C3 / BUILD_26 D2: the leaderboard screen. A fixed header, the top three as three banners (rank 2, a bigger rank 1, rank 3), then slim rows for the rest that scroll
  // inside their own area (more load as you reach the end, up to LEADERBOARD_MAX_ROWS in pages of PAGE_SIZE). Your own row is pinned at the bottom, in cyan, with your real rank.
  const escHtml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  let boardRows = [], boardMe = null, boardToken = 0, boardMore = true, boardLoading = false;
  const isMe = (e) => !!lbUser && e && String(e.name).toLowerCase() === lbUser.username.toLowerCase();
  const chainText = (e) => (e.best_chain == null ? LT.noChain : String(e.best_chain));
  const fmtRun = (s) => fmtTime((Number(s) || 0) * 1000);
  // BUILD_27 B2-B4 / BUILD_29 B3: a banner is a clean metal plate with an embossed rank number fully inside its left edge, small stars under it, and the text stack
  // (name, score, one small line) to the right. The plate clips the gloss and the shine.
  const STAR_SVG = '<svg class="bn-star" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.4l2.9 6.2 6.7.8-5 4.6 1.4 6.6L12 17.2l-6 3.4 1.4-6.6-5-4.6 6.7-.8z"/></svg>';
  const bannerHtml = (e, slot, ph) => { // slot: 1, 2 or 3 (the position on the podium)
    const stars = STAR_SVG.repeat(LB.STARS[slot]);
    const body = !e || ph ? `<div class="bn-name">${ph || LT.noScoreYet}</div>` : `<div class="bn-name">${escHtml(e.name)}</div><div class="bn-score">${Number(e.score).toLocaleString()}</div><div class="bn-meta">${LT.stage(e.stage)} · ${LT.chain(chainText(e))}</div>`;
    return `<div class="bd-banner b${slot}${!e || ph ? ' empty' : ''}${e && !ph && isMe(e) ? ' me' : ''}"${e && !ph ? ` data-rank="${e.rank}"` : ''}><div class="bn-plate"><span class="bn-gloss"></span><span class="bn-sweep"></span></div><div class="bn-rank"><b class="bn-num">${slot}</b><span class="bn-stars">${stars}</span></div><div class="bn-text">${body}</div></div>`;
  };
  // Name and score shrink to fit the room beside the number (never under the text floor).
  function fitBanners() {
    const floor = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--tf')) || 11;
    document.querySelectorAll('#boardPodium .bd-banner').forEach((b) => {
      const box = b.querySelector('.bn-text');
      ['.bn-name', '.bn-score', '.bn-meta'].forEach((sel) => {
        const el = b.querySelector(sel);
        if (!el) return;
        el.style.fontSize = '';
        let fs = parseFloat(getComputedStyle(el).fontSize);
        while (el.scrollWidth > box.clientWidth - 2 && fs > floor) { fs = Math.max(floor, fs - 0.5); el.style.fontSize = fs + 'px'; } // BUILD_28 D1: strict (a 1 px overflow still draws an ellipsis)
      });
    });
  }
  const listRowHtml = (e, mine) => `<div class="bd-row${mine ? ' me' : ''}"><span class="bd-rank">${e.rank}</span><span class="bd-name">${escHtml(e.name)}</span><span class="bd-stage">${e.stage}</span><span class="bd-chain">${chainText(e)}</span><span class="bd-score">${Number(e.score).toLocaleString()}</span></div>`;
  function renderBoard() {
    const top = boardRows.slice(0, 3), rest = boardRows.slice(3);
    $('boardPodium').innerHTML = bannerHtml(top[1], 2) + bannerHtml(top[0], 1) + bannerHtml(top[2], 3);
    $('boardHead').innerHTML = `<span>${LT.colRank}</span><span>${LT.colName}</span><span>${LT.colStage}</span><span>${LT.colChain}</span><span>${LT.colScore}</span>`;
    fitBanners(); requestAnimationFrame(fitBanners); if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitBanners); // again once the fonts and the layout have settled
    const list = $('boardList');
    list.innerHTML = !boardRows.length ? `<div class="bd-empty">${LT.beFirst}</div>` : rest.map((e) => listRowHtml(e, isMe(e))).join('');
    $('boardPin').innerHTML = boardMe ? listRowHtml(boardMe, true) : '';
    updatePin(); requestAnimationFrame(updatePin); if (document.fonts && document.fonts.ready) document.fonts.ready.then(updatePin);
  }
  // BUILD_30 A2: the cyan pinned row is only there when your own row is NOT on screen: in the top three your banner is outlined, and a row that is in view in the list is highlighted in place.
  // It follows the scrolling. Hiding it gives its room to the list; a row that is fully in view stays in view, so this does not flicker.
  function updatePin() {
    const pin = $('boardPin'), list = $('boardList');
    if (!pin || !list || $('board').classList.contains('hidden')) return;
    let need = !!boardMe && boardMe.rank > 3;
    if (need) {
      const row = list.querySelector('.bd-row.me');
      if (row) { const a = row.getBoundingClientRect(), b = list.getBoundingClientRect(); if (a.top >= b.top - 1 && a.bottom <= b.bottom + 1) need = false; }
    }
    pin.classList.toggle('off', !need);
    liftPin();
  }
  // BUILD_30 A1: on the leaderboard only, the pinned row (full width) is lifted so its whole height, ring included, ends above the host badge's top edge (hud.BADGE_SAFE_ZONE) where it stands over the badge's corner.
  function liftPin() {
    const pin = $('boardPin');
    pin.style.marginBottom = '';
    const row = pin.firstElementChild, Z = C.hud.BADGE_SAFE_ZONE;
    if (!row || pin.classList.contains('off') || !Z.w || !Z.h) return;
    const sc = Stage.scale || 1, r = row.getBoundingClientRect();
    const ring = LB.PIN_RING_PX * sc, gap = LB.PIN_BADGE_GAP * sc;
    if (r.right + ring <= window.innerWidth - Z.w) return; // clear of the corner sideways: nothing to lift
    const over = r.bottom + ring + gap - (window.innerHeight - Z.h);
    if (over > 0) pin.style.marginBottom = (over / sc).toFixed(1) + 'px';
  }
  window.addEventListener('nr:fit', updatePin);
  window.addEventListener('resize', updatePin);
  async function loadBoard(append = false) {
    const token = ++boardToken;
    if (boardLoading && append) return;
    boardLoading = true;
    if (!append) { $('boardPodium').innerHTML = [2, 1, 3].map((s) => bannerHtml(null, s, LT.loading)).join(''); $('boardList').innerHTML = ''; $('boardPin').innerHTML = ''; }
    try {
      const offset = append ? boardRows.length : 0;
      const args = { p_board: lbBoard(), p_version: LB.BOARD_VERSION };
      const [rows, me] = await Promise.all([lbRpc('leaderboard', { ...args, p_limit: LB.PAGE_SIZE, p_offset: offset }), !append && lbUser ? lbRpc('leaderboard_me', { ...args, p_name: lbUser.username }) : Promise.resolve(null)]);
      if (token !== boardToken) return;
      if (!Array.isArray(rows)) throw new Error('bad answer');
      boardRows = append ? boardRows.concat(rows) : rows;
      boardMore = rows.length === LB.PAGE_SIZE && boardRows.length < LB.LEADERBOARD_MAX_ROWS;
      if (!append) boardMe = Array.isArray(me) && me[0] ? me[0] : null;
      renderBoard();
      const list = $('boardList'); if (append) list.scrollTop = list.scrollTop; // (keeps the place)
    } catch (e) {
      if (token !== boardToken) return;
      $('boardList').innerHTML = `<div class="bd-empty"><span>${LT.noReach}</span><button class="btn btn-small" id="boardRetry">${LT.retry}</button></div>`;
      $('boardRetry').onclick = () => loadBoard();
    } finally { if (token === boardToken) boardLoading = false; }
  }
  // more rows load as the list is scrolled to its end
  $('boardList').addEventListener('scroll', () => { updatePin(); const l = $('boardList'); if (boardMore && !boardLoading && l.scrollTop + l.clientHeight >= l.scrollHeight - 80) loadBoard(true); });
  function showBoard() {
    hideAll();
    $('board').classList.remove('hidden');
    $('boardTitle').textContent = C.text.score.boardTitle;
    $('boardBack').textContent = C.text.meta.back;
    boardRows = []; boardMe = null; boardMore = true; boardLoading = false;
    loadBoard();
    $('boardBack').focus();
  }
  $('boardBack').addEventListener('click', () => showHome());
  $('boardBtn').addEventListener('click', () => { Sound.unlock(); showBoard(); });
  // BUILD_26 B1: the book and the gear; the rank badge on the trophy shows the player's rank when it is known (hidden offline or with no score yet)
  $('bookBtn').addEventListener('click', () => { Sound.unlock(); showCollection(); });
  $('gearBtn').addEventListener('click', () => { Sound.unlock(); showSettings(); });
  function showSettings() {
    hideAll();
    $('settingsTitle').textContent = C.text.settingsUI.title;
    $('settingsBack').textContent = C.text.settingsUI.back;
    $('settings').classList.remove('hidden');
    $('changeNameBtn').textContent = C.text.settingsUI.changeName;
    $('changeNameBtn').classList.toggle('hidden', !lbUser); // only for a player who has a name
    renderToggles();
    oneLineButtons($('settings').querySelector('.panel'), true); // the panel is as wide as its buttons need (every label on one line)
    $('settingsBack').focus();
  }
  $('settingsBack').addEventListener('click', () => showHome());
  $('changeNameBtn').addEventListener('click', () => showNameStep(() => showSettings(), false, true));
  let rankToken = 0;
  async function refreshMenuRank() {
    const el = $('menuRank'), token = ++rankToken;
    el.classList.add('hidden');
    if (!lbUser) return;
    try {
      const me = await lbRpc('leaderboard_me', { p_board: lbBoard(), p_version: LB.BOARD_VERSION, p_name: lbUser.username });
      if (token !== rankToken || !Array.isArray(me) || !me[0]) return;
      el.textContent = C.text.menuUI.rankBadge(me[0].rank);
      el.classList.remove('hidden');
    } catch (e) { /* offline: no badge */ }
  }
  // a short label on hover, focus, or a press and hold on a touch screen
  document.querySelectorAll('.menu-ico').forEach((b) => {
    let t = 0;
    b.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') return; clearTimeout(t); t = setTimeout(() => { b.classList.add('show-label'); setTimeout(() => b.classList.remove('show-label'), C.menu.LABEL_SHOW_MS); }, C.menu.LABEL_HOLD_MS); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => b.addEventListener(ev, () => clearTimeout(t)));
  });

  // ---------- The Collection book (BUILD_26 C) ----------
  // Everything in the game, from the same data the game uses (config cards, specials, relics, perks), so something new appears here by itself. Nothing is locked.
  const CO = C.collection, CT = C.text.collection;
  function collectionData() {
    const card = (str, name, line, text, rarity) => ({ kind: 'card', card: parseCard(str), name, line, text, rarity });
    const cards = { common: [], uncommon: [], rare: [], special: [] };
    for (const g of C.cards) {
      for (const v of g.values) {
        const str = g.op + v;
        if (g.op === '-') cards[g.rarity].push(card(str, g.name, CT.shortMinus(v), CT.minus(v), g.rarity));
        else if (g.op === '+') cards[g.rarity].push(card(str, g.name, CT.shortPlus(v), CT.plus(v), g.rarity));
        else if (g.op === '÷') cards[g.rarity].push(card('÷' + v, g.name, CT.shortDiv(v), CT.div(v), g.rarity));
        else cards[g.rarity].push(card('x' + v, g.name, CT.shortMul, CT.mul(v), g.rarity));
      }
    }
    for (const kind of C.specials.KINDS) {
      const gold = kind === 'gold';
      const [a, b] = C.specials.GOLD_VALUES;
      const text = CT.special[kind] || (C.cardText.CARD_TEXT_LONG[kind] || []).join(' ');
      cards.special.push({ kind: 'card', card: parseCard(gold ? 'gold-' + a : kind), name: gold ? 'Gold ' + CT.goldRange(a, b) : C.text.cardNames[kind] || kind, line: C.cardText.CARD_LABEL[kind] || '', text, rarity: 'special' });
    }
    const relics = CR.RELICS.map((r) => ({ kind: 'relic', id: r.id, name: r.name, tier: r.tier, line: CT.relicTiers[r.tier], text: r.tooltip(r, {}) }));
    const perks = MT.PERKS.map((p) => ({ kind: 'perk', id: p.id, name: p.name, line: p.desc, text: p.desc, perk: p }));
    const tab = (id, sections) => ({ id, sections });
    return [
      tab('common', [{ head: CT.tabs.common, items: cards.common }]), tab('uncommon', [{ head: CT.tabs.uncommon, items: cards.uncommon }]),
      tab('rare', [{ head: CT.tabs.rare, items: cards.rare }]), tab('special', [{ head: CT.tabs.special, items: cards.special }]),
      tab('relics', ['common', 'rare', 'boss'].map((t) => ({ head: CT.relicTiers[t], items: relics.filter((r) => r.tier === t) })).filter((s) => s.items.length)),
      tab('perks', [{ head: CT.tabs.perks, items: perks }]),
    ];
  }
  const TAB_ICON = {
    common: '<svg viewBox="0 0 24 24"><rect x="5" y="3" width="14" height="18" rx="2.5"/><circle cx="12" cy="12" r="2.2" class="fill"/></svg>',
    uncommon: '<svg viewBox="0 0 24 24"><rect x="5" y="3" width="14" height="18" rx="2.5"/><circle cx="9.5" cy="12" r="2" class="fill"/><circle cx="14.5" cy="12" r="2" class="fill"/></svg>',
    rare: '<svg viewBox="0 0 24 24"><rect x="5" y="3" width="14" height="18" rx="2.5"/><circle cx="12" cy="8.5" r="1.9" class="fill"/><circle cx="8.8" cy="14.5" r="1.9" class="fill"/><circle cx="15.2" cy="14.5" r="1.9" class="fill"/></svg>',
    special: '<svg viewBox="0 0 24 24"><path class="fill" d="M12 2.5l2.8 6 6.4.8-4.7 4.4 1.2 6.4L12 17l-5.7 3.1 1.2-6.4L2.8 9.3l6.4-.8z"/></svg>',
    relics: '<svg viewBox="0 0 24 24"><path class="fill" d="M12 2.5l8 5.5-3.2 12H7.2L4 8z"/><path d="M4 8h16M9 8l3 12M15 8l-3 12"/></svg>',
    perks: '<svg viewBox="0 0 24 24"><path class="fill" d="M12 2l3.2 6.8L22 12l-6.8 3.2L12 22l-3.2-6.8L2 12l6.8-3.2z"/></svg>',
  };
  const tabColor = (id) => (C.rarityColors[id] ? C.rarityColors[id].base : CO.TAB_COLORS[id]);
  let coTab = 'common';
  function coArt(it) {
    if (it.kind === 'card') return '<span class="co-art co-card"></span>';
    if (it.kind === 'relic') return `<span class="co-art co-icon" data-relic-art="${it.id}">${relicImg(it.id)}</span>`;
    return `<span class="co-art co-icon" style="--tc:${MT.PERK_ICON_COLORS[it.id]}">${PERK_SVG[it.id] || ''}</span>`;
  }
  function renderCollection(tab = coTab) {
    coTab = tab;
    const data = collectionData();
    const root = $('collection');
    root.innerHTML = `
      <div class="book" style="--paper:${CO.PAPER};--paper-line:${CO.PAPER_LINE};--wood:${CO.WOOD};--wood-dark:${CO.WOOD_DARK};--ink:${CO.INK};--tab:${tabColor(tab)}">
        <div class="book-rings" aria-hidden="true">${'<i></i>'.repeat(6)}</div>
        <div class="book-ribbon" aria-hidden="true"></div>
        <button class="book-close" id="bookClose" aria-label="${CT.close}">✕</button>
        <div class="book-tabs" role="tablist">${data.map((t) => `<button class="book-tab${t.id === tab ? ' on' : ''}" role="tab" aria-selected="${t.id === tab}" data-tab="${t.id}" style="--tc:${tabColor(t.id)}"><span class="bt-ico">${TAB_ICON[t.id]}</span><span class="bt-name">${CT.tabs[t.id]}</span></button>`).join('')}</div>
        <div class="book-page" id="bookPage">
          ${data.find((t) => t.id === tab).sections.map((s, si) => `<h3 class="book-h">${s.head} <span>${CT.count(s.items.length)}</span></h3><div class="book-grid">${s.items.map((it, i) => `<button class="co-tile" data-s="${si}" data-i="${i}">${coArt(it)}<b class="co-name">${it.name}</b><i class="co-line">${it.line}</i></button>`).join('')}</div>`).join('')}
        </div>
        <div class="book-pop hidden" id="bookPop"></div>
      </div>`;
    const sections = data.find((t) => t.id === tab).sections;
    root.querySelectorAll('.co-tile').forEach((b) => {
      const it = sections[Number(b.dataset.s)].items[Number(b.dataset.i)];
      if (it.kind === 'card') { const el = cardEl(it.card); el.style.setProperty('--cw', CO.CARD_W + 'px'); el.style.setProperty('--ch', Math.round(CO.CARD_W * 1.4) + 'px'); b.querySelector('.co-card').appendChild(el); fitCardText(el); }
      b.onclick = () => openCollectionPop(it);
    });
    root.querySelectorAll('.book-tab').forEach((b) => { b.onclick = () => renderCollection(b.dataset.tab); });
    $('bookClose').onclick = () => showHome();
    requestAnimationFrame(() => { if (root.getClientRects().length) fitCardText(root); }); // BUILD_33: every card type has a label now; fit them once the screen is shown (the first fit ran while it was still hidden)
  }
  function openCollectionPop(it) {
    const pop = $('bookPop');
    let art = '', sub = '', extra = '';
    if (it.kind === 'card') art = '<span class="co-card pop"></span>';
    else if (it.kind === 'relic') { art = `<span class="co-icon big">${relicImg(it.id)}</span>`; sub = `<i class="rt-${it.tier}">${CT.relicTiers[it.tier]}</i>`; }
    else { art = `<span class="co-icon big" style="--tc:${MT.PERK_ICON_COLORS[it.id]}">${PERK_SVG[it.id] || ''}</span>`; sub = `<i>${CT.perkMax}</i>`; extra = `<p class="pop-levels">${CT.perkLevels(it.perk.label, it.perk.values.map((v) => it.perk.fmt(v)).join(' → '))}</p>`; }
    if (it.kind === 'card') sub = `<i class="rt-${it.rarity}">${C.text.rarityNames[it.rarity]}</i>`;
    pop.innerHTML = `<div class="pop-box" role="dialog" aria-label="${it.name}">${art}<b class="pop-name">${it.name}</b>${sub}<p class="pop-text">${it.text}</p>${extra}<button class="btn" id="popClose">${CT.close}</button></div>`;
    if (it.kind === 'card') { const el = cardEl(it.card); el.style.setProperty('--cw', CO.POPUP_CARD_W + 'px'); el.style.setProperty('--ch', Math.round(CO.POPUP_CARD_W * 1.4) + 'px'); pop.querySelector('.co-card').appendChild(el); fitCardText(el); }
    pop.classList.remove('hidden');
    const close = () => pop.classList.add('hidden');
    $('popClose').onclick = close;
    pop.onclick = (e) => { if (e.target === pop) close(); };
    $('popClose').focus();
  }
  const showCollection = () => { hideAll(); renderCollection('common'); $('collection').classList.remove('hidden'); };
  const collectionCounts = () => Object.fromEntries(collectionData().map((t) => [t.id, t.sections.reduce((a, s) => a + s.items.length, 0)]));

  // dev tools (BUILD_15 Part E): add any relic, open the boss reward screen, open the Heirloom pick.
  function openGodRelics() {
    markGod();
    const X = C.text.relic;
    const box = $('godRelics');
    box.innerHTML = `<div class="gr-panel"><h2>${X.godTitle}</h2><div class="gr-grid">${CR.RELICS.map((r) => `<button class="gr-item${owns(r.id) ? ' owned' : ''}" data-add="${r.id}"><span data-relic="${r.id}">${relicImg(r.id)}</span><b>${r.name}</b><i class="rt-${r.tier}">${tierText(r.id)}</i></button>`).join('')}</div><button class="btn" id="grClose">${X.godClose}</button></div>`;
    box.classList.remove('hidden');
    box.querySelectorAll('[data-add]').forEach((b) => { b.onclick = () => { gainRelic(b.dataset.add, () => { renderHud(); if (!box.classList.contains('hidden')) openGodRelics(); }); }; });
    $('grClose').onclick = () => { box.classList.add('hidden'); hideTip(); };
  }
  function godOffer(kind) {
    if (!S || S.ended) return;
    markGod();
    endTutorial();
    hideAll();
    $('godRelics').classList.add('hidden');
    S.paused = false;
    S.shop = null;
    S.runEnd = false;
    if (S.fight) S.fight.over = true;
    S.locked = true;
    clockStart();
    if (kind === 'boss') bossRelicOffer(afterStage);
    else heirloomPick(afterStage, PERK.heirloom.values[Math.max(1, perkLevel('heirloom')) - 1]);
  }
  const RX = C.text.relic;
  $('bestLabel').textContent = C.text.score.best;
  loadText(HS_TROPHY()).then((t) => document.documentElement.style.setProperty('--trophy-icon', `url("${dataUrl(t)}")`)).catch(() => {});
  loadText(HS_CROWN()).then((t) => document.documentElement.style.setProperty('--crown-icon', `url("${dataUrl(t)}")`)).catch(() => {});
  document.documentElement.style.setProperty('--gold', C.highscore.GOLD);
  document.documentElement.style.setProperty('--gold-glow', C.highscore.GOLD_GLOW);
  document.documentElement.style.setProperty('--banner-ms', C.highscore.BANNER_MS + 'ms');

  // ---------- Home ----------
  function renderHomeButtons() {
    const sv = readSave();
    $('continueBtn').classList.toggle('hidden', !sv);
    if (sv) $('continueBtn').textContent = C.text.save.continue(sv.stage);
    $('playBtn').textContent = sv ? C.text.save.newRun : 'Play';
    $('playBtn').classList.toggle('btn-newrun', !!sv); // BUILD_29 B1: with a save the Play button is "New run", an outlined button of the same size
  }
  // BUILD_29 B1: Continue, New run (the Play button with a save) and Perks are all as wide as the Play button. Continue's label is "Continue · Stage N" on ONE line: its text shrinks to fit.
  function syncMenuButtons() {
    const H = C.home;
    const play = $('playBtn'), cont = $('continueBtn'), perks = $('perksBtn');
    const shown = [cont, play, perks].filter((x) => x.getClientRects().length);
    shown.forEach((x) => { x.style.width = ''; x.style.minHeight = ''; x.style.fontSize = ''; x.style.paddingLeft = ''; x.style.paddingRight = ''; });
    if (!shown.length) return;
    const probe = document.createElement('button'); // the Play button's own width: the label "Play" with the normal padding
    probe.className = 'btn btn-big'; probe.textContent = 'Play'; probe.style.cssText = 'position:absolute;visibility:hidden;width:auto';
    play.parentNode.appendChild(probe);
    const playW = probe.offsetWidth, playH = probe.offsetHeight;
    probe.remove();
    let W = playW;
    if (cont.getClientRects().length) {
      const fs0 = parseFloat(getComputedStyle(cont).fontSize);
      cont.style.fontSize = 'var(--tf, 11px)'; const floor = parseFloat(getComputedStyle(cont).fontSize); cont.style.fontSize = '';
      const fmin = Math.min(fs0, Math.max(floor, fs0 * H.CONTINUE_MIN_FONT_FRAC));
      const natural = (fs) => { cont.style.fontSize = fs + 'px'; cont.style.width = 'max-content'; cont.style.paddingLeft = cont.style.paddingRight = H.LABEL_PAD_X + 'px'; const w = cont.offsetWidth; cont.style.width = ''; return w; };
      W = Math.max(playW, Math.ceil(natural(fmin)));
      let fs = fs0;
      while (fs > fmin && natural(fs) > W) fs = Math.max(fmin, fs - 0.5);
      cont.style.fontSize = fs + 'px';
    }
    shown.forEach((x) => { x.style.width = W + 'px'; x.style.minHeight = playH + 'px'; }); // all three are Play-sized in height too
  }
  window.addEventListener('nr:fit', () => { if (!$('home').classList.contains('hidden')) syncMenuButtons(); });
  function showHome() {
    hideAll();
    document.body.classList.remove('boss-fight');
    $('home').classList.remove('hidden');
    $('perksRow').classList.toggle('hidden', !metaOk); // no storage, no perks
    renderHomeButtons();
    syncMenuButtons();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (!$('home').classList.contains('hidden')) syncMenuButtons(); });
    renderShardBalances();
    renderBest();
    refreshMenuRank(); // BUILD_26 B1
    if (lbPending() || lbRefusedDue()) lbFlush(true); // BUILD_25 C2: a score that could not be sent is tried again whenever the menu opens (BUILD_33: refused runs too, a few times)
    lbEnsureBest(); // BUILD_28 A5
    // BUILD_24 E1: after the first run has ended, once: "You earned shards..."; the Perks button glows softly until it is tapped
    const nudge = metaOk && flagSeen(MT.FLAGS.runEnded) && meta.shards > 0 && !flagSeen(MT.FLAGS.perksTapped) && settings.hints;
    if (nudge) { $('perksBtn').classList.add('glow'); hint('shards'); } // (it also glows, as before, while the shards can buy an upgrade)
    $('playBtn').focus();
  }
  $('playBtn').addEventListener('click', () => {
    Stage.enterFullscreen(); // BUILD_23 C2: fullscreen (and the landscape lock) at this very tap, where the browser allows it
    Sound.unlock(); // browsers only allow audio after a click
    Sound.startMusic();
    askNewRun(() => ensureUsername(() => newRun())); // BUILD_25 C1: a name is asked once, before the first run
  });
  $('continueBtn').addEventListener('click', () => {
    Stage.enterFullscreen(); // Continue starts fullscreen too
    Sound.unlock();
    Sound.startMusic();
    if (!continueRun()) renderHomeButtons();
  });
  $('askKeep').addEventListener('click', () => $('newRunAsk').classList.add('hidden'));

  function hideAll() {
    if (nearAnim) updateNearZero(0);
    $('app').classList.remove('room-mode');
    ['result', 'shop', 'deckView', 'path', 'pause', 'quit', 'skipAsk', 'newRunAsk', 'nameStep', 'settings', 'collection', 'home', 'end', 'room', 'perks', 'reveal', 'board', 'stonePicker'].forEach((id) => $(id).classList.add('hidden'));
    $('mult').classList.remove('lift');
    $('coins').classList.remove('lift');
    document.body.classList.remove('shop-open');
    ['relicPopup', 'relicList'].forEach((id) => { const e = $(id); if (e) e.remove(); });
    syncHudTop();
    if (S) { renderRelicBar(); renderPerkBar(); } // back to the fight's rows
  }

  // ---------- Effects ----------
  function restartAnim(el, cls) {
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
  }
  function popup(text) {
    const el = $('popup');
    el.textContent = text;
    restartAnim(el, 'show');
  }

  const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Colours come from the CSS tokens in style.css (:root), so they're defined in one place.
  const css = getComputedStyle(document.documentElement);
  const token = (name) => css.getPropertyValue(name).trim();
  const OP_FX_COLOR = { '+': token('--op-add'), '-': token('--op-sub'), '×': token('--op-mul'), '÷': token('--op-div'), flip: token('--rar-special-light'), double: token('--rar-special-light') };
  const COLOR = { gold: token('--accent'), bad: token('--bad') };
  const vignette = document.createElement('div');
  vignette.className = 'vignette';
  Stage.el.appendChild(vignette);
  let fxToken = 0; // bumped when the number is redrawn, so stale tweens stop

  function centerOf(el) {
    const r = el.stageRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, r };
  }
  function fxEl(cls, x, y) {
    const el = document.createElement('div');
    el.className = cls;
    el.style.left = x + 'px';
    el.style.top = y + 'px';
    Stage.el.appendChild(el);
    return el;
  }
  const rand = (lo, hi) => lo + Math.random() * (hi - lo);

  const fxShare = () => (Stage.touch ? C.display.MOBILE_FX.SPARK_SHARE : 1); // touch devices: fewer particles
  function sparks(x, y, color, count, spread) {
    count = Math.max(1, Math.round(count * fxShare()));
    for (let i = 0; i < count; i++) {
      const s = fxEl('spark', x, y);
      s.style.background = color;
      const a = rand(0, Math.PI * 2);
      const d = rand(spread * 0.4, spread);
      s.animate(
        [
          { transform: 'translate(0,0) scale(1)', opacity: 1 },
          { transform: `translate(${Math.cos(a) * d}px, ${Math.sin(a) * d}px) scale(.2)`, opacity: 0 },
        ],
        { duration: rand(380, 620), easing: 'cubic-bezier(.2,.8,.3,1)' }
      ).onfinish = () => s.remove();
    }
  }
  function ring(x, y, color, scale = 5) {
    const r = fxEl('ring', x, y);
    r.style.borderColor = color;
    r.animate(
      [{ transform: 'scale(.6)', opacity: 0.9 }, { transform: `scale(${scale})`, opacity: 0 }],
      { duration: 450, easing: 'ease-out' }
    ).onfinish = () => r.remove();
  }
  function floatText(text, x, y, color, cls = 'float-label') {
    const t = fxEl(cls, x, y);
    t.textContent = text;
    t.style.color = color;
    { // BUILD_34: a label wider than the room beside its icon (at the stage's edge) is moved inside the stage edge, whole, even at its biggest (scale 1.15)
      const m = C.hud.FLOAT_LABEL_MARGIN, half = (t.offsetWidth * 1.15) / 2;
      const nx = Math.max(m + half, Math.min(Stage.W - m - half, x));
      if (nx !== x) t.style.left = nx + 'px';
    }
    t.animate(
      REDUCED_MOTION
        ? [{ transform: 'translate(-50%,-50%)', opacity: 0 }, { transform: 'translate(-50%,-50%)', opacity: 1, offset: 0.2 }, { transform: 'translate(-50%,-50%)', opacity: 0 }]
        : [
          { transform: 'translate(-50%,-50%) scale(.6)', opacity: 0 },
          { transform: 'translate(-50%,-90%) scale(1.15)', opacity: 1, offset: 0.2 },
          { transform: 'translate(-50%,-220%) scale(1)', opacity: 0 },
        ],
      { duration: 900, easing: 'ease-out' }
    ).onfinish = () => t.remove();
    return t;
  }
  // Small grey puff where a card lands.
  function puff(x, y) {
    const p = fxEl('puff', x, y);
    p.animate([{ transform: 'translate(-50%,-50%) scale(.4)', opacity: 0.8 }, { transform: 'translate(-50%,-50%) scale(1.6)', opacity: 0 }],
      { duration: T.BASE, easing: T.EASE_OUT }).onfinish = () => p.remove();
  }
  function flashVignette() {
    vignette.animate([{ opacity: 0 }, { opacity: 1, offset: 0.35 }, { opacity: 0 }], { duration: 150 * 1.5, easing: 'linear' });
  }

  // Card flies into the number, the number reacts (squash when it drops, swell when it
  // grows), sparks burst in the card's colour and the value counts to its new total.
  // Card flies in (FAST) and puffs; the number punches (1.15, or 1.25 for ×) and rolls to its
  // new value (BASE); a popup in the card's colour rises. A × card also counts the
  // multiplier badge up at the same moment. Zero squashes and bursts instead.
  // stepMs (surrender cascade): shrink the fly-in and roll to fit one card's slot.
  function impact(from, to, card, fromRect, boost = null, stepMs = null) {
    const token = ++fxToken;
    const flyMs = stepMs ? Math.min(T.FAST, stepMs * 0.5) : T.FAST;
    const rollMs = stepMs ? Math.min(T.BASE, stepMs * 0.6) : T.BASE;
    const numEl = $('enemyNum');
    numEl.classList.remove('shatter');
    const color = OP_FX_COLOR[card.op];
    const boostFx = () => {
      if (!boost) return;
      animateMult(boost.from, boost.to, 'boost');
      const b = centerOf($('mult'));
      floatText(cardLabel(card), b.x, b.r.top, color, 'float-label float-small');
    };
    if (REDUCED_MOTION) {
      setNumber(to);
      restartAnim(numEl, 'rm-fade');
      const c = centerOf(numEl);
      floatText(cardLabel(card), c.x, c.r.top + 10, color);
      if (to === 0) floatText('ZERO!', c.x, c.y, COLOR.gold, 'float-label float-big');
      boostFx();
      return;
    }
    setNumber(from);

    const land = () => {
      if (token !== fxToken) return; // a newer play or a new fight took over
      const c = centerOf(numEl);
      puff(c.x, c.y);
      restartAnim(numEl, to === 0 ? 'squash' : card.op === '×' ? 'punch-big' : 'punch');
      Sound.play(to === 0 ? 'zero' : to > from ? 'hitUp' : 'hitDown');
      if (to === 0) {
        zeroMoment(); // BUILD_24 C
        sparks(c.x, c.y, COLOR.gold, 26, 210);
        ring(c.x, c.y, COLOR.gold, 7);
      } else {
        sparks(c.x, c.y, color, 8, 90);
      }
      floatText(cardLabel(card), c.x, c.r.top + 10, color);
      if (to === 0) floatText('ZERO!', c.x, c.y, COLOR.gold, 'float-label float-big');
      boostFx();

      const start = performance.now();
      const dur = rollMs;
      const step = (now) => {
        if (token !== fxToken) return;
        const t = Math.min(1, (now - start) / dur);
        const e = 1 - Math.pow(1 - t, 3);
        setNumber(t < 1 ? Math.round(from + (to - from) * e) : to);
        if (t < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    };

    if (!fromRect) return land();
    const ghost = cardEl(card);
    ghost.classList.add('card-fly');
    Object.assign(ghost.style, {
      left: fromRect.left + 'px',
      top: fromRect.top + 'px',
      width: fromRect.width + 'px',
      height: fromRect.height + 'px',
    });
    Stage.el.appendChild(ghost);
    const target = centerOf(numEl);
    const dx = target.x - (fromRect.left + fromRect.width / 2);
    const dy = target.y - (fromRect.top + fromRect.height / 2);
    ghost.animate(
      [
        { transform: 'translate(0,0) rotate(0deg) scale(1)', opacity: 1 },
        { transform: `translate(${dx}px, ${dy}px) rotate(${dx > 0 ? 12 : -12}deg) scale(.35)`, opacity: 0.4 },
      ],
      { duration: flyMs, easing: 'cubic-bezier(.5,0,.9,.5)' }
    ).onfinish = () => {
      ghost.remove();
      land();
    };
  }

  // Orb values for a leftover, tiered (ORB_TIERS): 1s up to 10, 5s up to 50, 10s above.
  // The last orb carries any remainder: 43 → eight orbs of 5, then one of 3.
  function orbValues(abs) {
    const tier = C.damageFx.ORB_TIERS.find((t) => t.upTo == null || abs <= t.upTo);
    const out = Array(Math.floor(abs / tier.per)).fill(tier.per);
    if (abs % tier.per) out.push(abs % tier.per);
    return out;
  }

  // One full-screen canvas for spark trails: hundreds of sparks without hundreds of elements.
  let sparkCanvas = null;
  let sparkStats = null; // last damage sequence, for testing
  function sparkLayer() {
    if (!sparkCanvas) {
      sparkCanvas = document.createElement('canvas');
      sparkCanvas.className = 'spark-layer';
      Stage.el.appendChild(sparkCanvas);
    }
    const dpr = Math.min(C.display.MAX_DPR, Stage.scale * (window.devicePixelRatio || 1)); // buffer pixels per stage unit
    sparkCanvas.width = Math.round(Stage.W * dpr);
    sparkCanvas.height = Math.round(Stage.H * dpr);
    sparkCanvas.style.width = Stage.W + 'px';
    sparkCanvas.style.height = Stage.H + 'px';
    const ctx = sparkCanvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return ctx;
  }

  // A lost fight: the leftover counts down to 0 while orbs fly from it into the health bar.
  // Each landing takes the orb's value off the number and the same share off the health,
  // so the two always agree. Orbs trail sparks; more leftover = a thicker shower.
  // A negative leftover counts up to 0 the same way.
  function damageSequence(leftover, hpBefore, dmg, done) {
    const D = C.damageFx;
    const abs = Math.abs(leftover);
    const sign = Math.sign(leftover);
    const numEl = $('enemyNum');
    const bar = $('healthFill').parentElement;
    fxToken++; // stop any number tween still running
    numEl.classList.remove('shatter', 'punch', 'punch-big', 'squash', 'rm-fade');
    setNumber(leftover);
    if (!abs) return done();
    const hpAfterPoints = (pts) => Math.max(0, hpBefore - Math.round((dmg * pts) / abs));
    const finish = () => {
      numEl.classList.add('drained');
      setNumber(0);
      setHealthDisplay(hpAfterPoints(abs));
    };

    if (REDUCED_MOTION) {
      const start = performance.now();
      const tick = (now) => {
        const t = Math.min(1, (now - start) / D.REDUCED_MS);
        const pts = Math.round(abs * t);
        setNumber(leftover - sign * pts);
        setHealthDisplay(hpAfterPoints(pts));
        if (t < 1) return requestAnimationFrame(tick);
        finish();
        if (dmg > 0) {
          const hb = bar.stageRect();
          floatText('-' + dmg, hb.left + hb.width / 2, hb.top + hb.height / 2, COLOR.bad, 'float-label float-dmg');
        }
        setTimeout(done, 400);
      };
      requestAnimationFrame(tick);
      return;
    }

    const values = orbValues(abs);
    const total = Math.min(D.MAX_MS, D.MIN_MS + abs * D.PER_POINT_MS);
    const flight = D.ORB_FLIGHT_MS;
    const gap = values.length > 1 ? (total - flight) / (values.length - 1) : 0;
    const sparkTotal = Math.round(Math.max(D.SPARKS_MIN, Math.min(D.SPARKS_MAX, abs * D.SPARKS_PER_POINT)) * fxShare());
    const perOrb = sparkTotal / values.length;
    const src = numEl.stageRect();
    const hb = bar.stageRect();
    const ctx = sparkLayer();
    const sparkColors = ['#fff3c4', '#ffb347', '#ff6a3d', '#e0291f'];
    const live = [];
    const stats = (sparkStats = { orbs: values.length, emitted: 0, peak: 0, frames: [] });
    let cum = 0;
    let landed = 0;
    Sound.play('shatter');

    const t0 = performance.now();
    let before = 0;
    const orbs = values.map((v, i) => {
      // Each orb aims at the slice of health it takes away.
      const frac = (hpAfterPoints(before) + hpAfterPoints(before + v)) / 2 / S.maxHealth;
      before += v;
      const sx = rand(src.left + src.width * 0.2, src.right - src.width * 0.2);
      const sy = rand(src.top + src.height * 0.3, src.bottom - src.height * 0.3);
      const tx = hb.left + hb.width * Math.max(0.02, frac);
      const ty = hb.top + hb.height / 2;
      return {
        v, start: t0 + i * gap, sx, sy, tx, ty,
        cx: (sx + tx) / 2 + rand(-140, 140), cy: Math.min(sy, ty) - rand(40, 150),
        el: null, emitted: 0, done: false, x: sx, y: sy,
      };
    });

    const land = (o) => {
      cum += o.v;
      landed++;
      const last = landed === orbs.length;
      if (last) finish();
      else {
        setNumber(leftover - sign * cum);
        setHealthDisplay(hpAfterPoints(cum));
      }
      restartAnim(numEl, 'drain-tick');
      restartAnim(bar, 'hurt');
      Sound.play('orb', landed);
      const hit = hpAfterPoints(cum - o.v) - hpAfterPoints(cum);
      if (hit > 0) floatText('-' + hit, o.tx + rand(-10, 10), hb.bottom + 16 + (landed % 2) * 16, COLOR.bad, 'float-label float-dmg float-dmg-sm');
      if (last) {
        Sound.play('hurt');
        shakeScreen();
        flashVignette();
        setTimeout(done, 550);
      }
    };

    let prev = t0;
    const frame = (now) => {
      const dt = Math.max(0.001, Math.min(50, now - prev) / 1000);
      prev = now;
      for (const o of orbs) {
        if (o.done || now < o.start) continue;
        if (!o.el) o.el = fxEl('orb', 0, 0);
        const p = Math.min(1, (now - o.start) / flight);
        const e = p * p * (0.35 + 0.65 * p); // eases in: slow lift-off, fast hit
        const u = 1 - e;
        const x = u * u * o.sx + 2 * u * e * o.cx + e * e * o.tx;
        const y = u * u * o.sy + 2 * u * e * o.cy + e * e * o.ty;
        o.el.style.transform = 'translate(' + x + 'px, ' + y + 'px) scale(' + (0.6 + 0.6 * Math.sin(Math.PI * Math.min(1, p * 1.2))).toFixed(2) + ')';
        // Comet tail: release sparks along the path, pushed back the way the orb came.
        const want = Math.floor(perOrb * p);
        const vx = (x - o.x) / dt;
        const vy = (y - o.y) / dt;
        while (o.emitted < want) {
          o.emitted++;
          if (live.length >= Math.round(D.SPARKS_LIVE_CAP * fxShare())) continue;
          stats.emitted++;
          const k = Math.random();
          live.push({
            x: o.x + (x - o.x) * k + rand(-3, 3), y: o.y + (y - o.y) * k + rand(-3, 3),
            vx: -vx * rand(0.04, 0.14) + rand(-60, 60), vy: -vy * rand(0.04, 0.14) + rand(-60, 60),
            life: 0, max: rand(0.28, 0.6), size: rand(2, 4.5),
            color: sparkColors[(Math.random() * sparkColors.length) | 0],
          });
        }
        o.x = x;
        o.y = y;
        if (p >= 1) {
          o.done = true;
          o.el.remove();
          land(o);
        }
      }
      ctx.clearRect(0, 0, Stage.W, Stage.H);
      for (let i = live.length - 1; i >= 0; i--) {
        const sp = live[i];
        sp.life += dt;
        if (sp.life >= sp.max) { live.splice(i, 1); continue; }
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.vy += 220 * dt;
        ctx.globalAlpha = 1 - sp.life / sp.max;
        ctx.fillStyle = sp.color;
        ctx.fillRect(sp.x - sp.size / 2, sp.y - sp.size / 2, sp.size, sp.size);
      }
      ctx.globalAlpha = 1;
      stats.peak = Math.max(stats.peak, live.length);
      stats.frames.push(now);
      if (landed < orbs.length || live.length) requestAnimationFrame(frame);
      else ctx.clearRect(0, 0, Stage.W, Stage.H);
    };
    requestAnimationFrame(frame);
  }
  function shakeCard(id) {
    const el = $('hand').querySelector(`[data-id="${id}"]`);
    if (el) restartAnim(el, 'shake');
  }
  function shakeScreen() {
    if (REDUCED_MOTION) return;
    $('app').animate(
      [{ transform: 'translate(0,0)' }, { transform: 'translate(-5px,2px)' }, { transform: 'translate(4px,-2px)' }, { transform: 'translate(0,0)' }],
      { duration: T.BASE + 60 }
    );
  }

  // ---------- Input ----------
  // Everything here uses Pointer Events (mouse, finger, pen) and stage units: Stage.pt() turns screen coordinates into stage units.
  function overEnemy(x, y, touch) {
    const D = C.display;
    const r = $('enemy').stageRect();
    const pad = touch ? D.TOUCH_DROP_PAD_PX : D.DROP_PAD_PX; // the drop target is bigger on touch...
    return x >= r.left - pad && x <= r.right + pad && y >= r.top - pad && y <= r.bottom; // ...but never toward the hand (BUILD_23 A6: no accidental plays)
  }

  // BUILD_22 B2: the full sentence of a card is a small bubble above it. A mouse resting on a card (HOVER_BUBBLE_MS), or a finger held on it
  // (HOLD_MS), shows it; leaving or letting go hides it. It never plays or selects anything.
  let cardBubble = null;
  function showCardBubble(el) {
    hideCardBubble();
    if (!el || !el.isConnected || !el.dataset.long) return;
    const b = document.createElement('div');
    b.className = 'card-bubble';
    b.innerHTML = (el.dataset.ctlabel ? `<b class="cb-label">${el.dataset.ctlabel}</b><br>` : '') + el.dataset.long; // the label and the full sentence (BUILD_27 A3)
    Stage.el.appendChild(b);
    const r = el.stageRect();
    const w = b.offsetWidth;
    const h = b.offsetHeight;
    const above = r.top - h - 10 >= 8;
    b.style.left = Math.max(8, Math.min(Stage.W - w - 8, r.left + r.width / 2 - w / 2)) + 'px';
    b.style.top = (above ? r.top - h - 10 : Math.min(Stage.H - h - 8, r.bottom + 10)) + 'px';
    cardBubble = { el: b, src: el };
  }
  function hideCardBubble() {
    if (!cardBubble) return;
    cardBubble.el.remove();
    cardBubble = null;
  }
  { // the same bubble for cards anywhere else (shop, deck viewer, rewards, Exchange): mouse hover, or a held finger
    const D = C.display;
    const SEL = '.card[data-long]';
    let timer = 0;
    let down = null;
    let held = false;
    let suppress = 0;
    const clear = () => { clearTimeout(timer); timer = 0; };
    document.addEventListener('pointerover', (e) => {
      if (Stage.isTouchEvent(e)) return;
      const c = e.target.closest && e.target.closest(SEL);
      if (!c || c.classList.contains('mini')) return;
      clear();
      timer = setTimeout(() => showCardBubble(c), C.cardText.HOVER_BUBBLE_MS);
    });
    document.addEventListener('pointerout', (e) => {
      if (Stage.isTouchEvent(e)) return;
      const c = e.target.closest && e.target.closest(SEL);
      if (!c || c.contains(e.relatedTarget)) return;
      clear();
      hideCardBubble();
    });
    document.addEventListener('pointerdown', (e) => {
      if (!Stage.isTouchEvent(e)) return;
      const c = e.target.closest && e.target.closest(SEL);
      if (!c || c.closest('#hand') || c.classList.contains('mini')) return; // the hand has its own press logic
      held = false;
      down = { x: e.clientX, y: e.clientY };
      clear();
      timer = setTimeout(() => { held = true; showCardBubble(c); }, D.HOLD_MS);
    }, true);
    document.addEventListener('pointermove', (e) => { if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > D.DRAG_START_PX) { clear(); down = null; } }, true);
    const up = () => { clear(); down = null; if (held) { held = false; suppress = performance.now() + 500; hideCardBubble(); } };
    document.addEventListener('pointerup', up, true);
    document.addEventListener('pointercancel', up, true);
    document.addEventListener('click', (e) => { if (performance.now() < suppress) { e.stopPropagation(); e.preventDefault(); } }, true); // a hold is not a tap
  }

  let activeDrag = null; // the drag in progress, so a window change can cancel it (BUILD_19 §1)
  Stage.setDragCancel(() => { if (activeDrag) activeDrag.cancel(); });

  function attachDrag(el, card) {
    el.addEventListener('pointerdown', (e) => {
      if ((e.pointerType === 'mouse' && e.button !== 0) || S.locked || S.paused || S.fight.over || Stage.isHeld()) return;
      e.preventDefault();
      // Flip is waiting: a click picks the card to flip (only + and − cards can be picked).
      if (S.fight.flipping) {
        if (isFlippable(card)) doFlip(card);
        return;
      }
      if (activeDrag) activeDrag.cancel();
      const D = C.display;
      const touch = Stage.isTouchEvent(e);
      const lift = touch ? D.TOUCH_DRAG_LIFT_PX : 0; // a finger would hide the card: it rides above the fingertip
      try { el.setPointerCapture(e.pointerId); } catch (err) { /* the pointer is already gone */ }
      const sx = e.clientX;
      const sy = e.clientY;
      const p0 = Stage.pt(e);
      let moved = false;
      let held = false;
      if (touch) el.classList.add('pressing'); // lifts and grows at once, like a hover
      let holdTimer = touch ? setTimeout(() => { if (!moved && activeDrag) { held = true; showCardBubble(el); } }, D.HOLD_MS) : 0;

      const cleanup = () => {
        clearTimeout(holdTimer);
        el.removeEventListener('pointermove', move);
        el.removeEventListener('pointerup', up);
        el.removeEventListener('pointercancel', up);
        try { el.releasePointerCapture(e.pointerId); } catch (err) { /* already released */ }
        document.body.classList.remove('dragging');
        $('enemy').classList.remove('drop-hover');
        hideCardBubble();
        el.classList.remove('pressing');
        activeDrag = null;
      };
      const snapBack = () => { el.classList.remove('dragging'); el.style.transform = ''; };
      const move = (ev) => {
        const p = Stage.pt(ev);
        const dx = p.x - p0.x;
        const dy = p.y - p0.y;
        if (!moved && Math.hypot(ev.clientX - sx, ev.clientY - sy) > D.DRAG_START_PX) { // the threshold is in screen pixels
          moved = true;
          clearTimeout(holdTimer);
          hideCardBubble();
        el.classList.remove('pressing');
          el.classList.add('dragging');
          el.classList.remove('selected');
          S.selectedId = null;
          document.body.classList.add('dragging');
        }
        if (moved) {
          // The card straightens and follows the pointer (above the fingertip on touch).
          el.style.transform = `translate(${dx}px, ${dy - lift}px) rotate(0deg) scale(1.08)`;
          $('enemy').classList.toggle('drop-hover', overEnemy(p.x, p.y - lift, touch));
        }
      };
      const up = (ev) => {
        const wasHeld = held;
        const p = Stage.pt(ev);
        cleanup();
        if (!moved) {
          if (!wasHeld) select(card.id); // a quick tap selects; a hold only previews
          return;
        }
        const dropped = ev.type === 'pointerup' && overEnemy(p.x, p.y - lift, touch);
        if (dropped && playCard(card.id)) return; // hand re-rendered
        snapBack(); // snap back to the hand
      };
      activeDrag = { cancel: () => { cleanup(); snapBack(); } };
      el.addEventListener('pointermove', move);
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
    });
  }

  function select(id) {
    if (S.fight && S.fight.frozen.has(id)) return shakeCard(id); // a frozen card can't be selected
    Sound.play('tick');
    S.selectedId = S.selectedId === id ? null : id;
    $('hand').querySelectorAll('.card').forEach((el) => el.classList.toggle('selected', Number(el.dataset.id) === S.selectedId));
    $('enemy').classList.toggle('armed', S.selectedId != null);
  }

  document.addEventListener('pointerdown', (e) => { // tap empty space: the selection clears
    if (!S || S.selectedId == null || !S.fight || e.target.closest('.card, #enemy, .hold-preview, #flipPrompt')) return;
    select(S.selectedId);
  }, true);
  $('enemy').addEventListener('click', () => {
    if (S.selectedId == null || (S.fight && S.fight.flipping)) return;
    const id = S.selectedId;
    if (!playCard(id)) select(id); // illegal: keep the card in hand, deselect
  });

  $('surrenderBtn').addEventListener('click', surrender);
  $('surrenderTip').innerHTML = C.text.surrenderHover.join('<br>');
  $('flipPromptText').textContent = C.text.flipPrompt;
  $('doubleTag').textContent = C.text.doubleTag;
  $('pauseBtn').addEventListener('click', () => { if (tut && tut.forced) return; if (S && S.paused) resumeGame(); else pauseGame(); });
  $('resumeBtn').addEventListener('click', resumeGame);
  { const P = C.text.pause; $('pauseSaveExit').textContent = P.saveExit; $('pauseGiveUp').textContent = P.giveUp; $('quitTitle').textContent = P.giveUpTitle; $('quitText').textContent = P.giveUpText; $('quitNo').textContent = P.giveUpKeep; $('quitYes').textContent = P.giveUpEnd; }
  $('pauseSaveExit').addEventListener('click', saveAndExit);
  $('pauseGiveUp').addEventListener('click', askGiveUp);
  $('quitNo').addEventListener('click', () => $('quit').classList.add('hidden'));
  $('quitYes').addEventListener('click', giveUp);
  { const K = C.text.relic.skip; $('skipBtnText').textContent = K.button; $('skipTitle').textContent = K.title; $('skipText').textContent = K.text; $('skipNo').textContent = K.cancel; $('skipYes').textContent = K.ok; }
  $('skipBtn').addEventListener('click', askSkip);
  $('tutSkipBtn').addEventListener('click', () => { if (tut && !tut.forced) endTutorial(); });
  $('skipNo').addEventListener('click', () => $('skipAsk').classList.add('hidden'));
  $('skipYes').addEventListener('click', skipFight);

  document.addEventListener('keydown', (e) => {
    const open = (id) => !$(id).classList.contains('hidden');
    if (tour) return; // the guided tour has its own buttons
    if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
      if (tut && tut.forced) return; // BUILD_33 D: the first tutorial cannot be paused or closed
      if (open('perks')) return showHome();
      if ($('relicPopup')) return closeRelicPopup();
      if (open('deckView')) return hideDeck();
      if (open('newRunAsk')) return $('newRunAsk').classList.add('hidden');
      if (open('skipAsk')) return $('skipAsk').classList.add('hidden');
      if (open('quit')) return $('quit').classList.add('hidden');
      if (open('shop') && !$('shopZoom').classList.contains('hidden')) return closeZoom();
    if (S && S.paused) return resumeGame();
      return pauseGame();
    }
    if (!S || S.paused) return;
    if (pathFinish && (e.key === 'Enter' || e.key === ' ')) return pathFinish();
  });

  // Expose for console balancing / testing.
  const NR_API = { get state() { return S; }, get tutorial() { return tut; }, slotCap, updateSkip, askSkip, skipFight, skipAllowed, handMods, valueInfo, collectionData, collectionCounts, renderCollection, showSettings, showCollection, planSurrender, toggleSetting, renderToggles, refreshMenuRank, lbBoard, get lbUser() { return lbUser; }, saveUser, lbFlush, lbQueueScore, askResetLocal, resetLocalData, lbEnsureBest, lbBestRun, godSubmitTest, lbIsLive, setEndNote, lbPending, readQueue, lbNameProblem, showNameStep, ensureUsername, loadBoard, surrender, nearZeroWindow, zeroMoment, setNumber, buzz, readSave, hasSave, clearSave, continueRun, saveRun, withSeed, hint, closeHint, get hintOpen() { return hintOpen; }, settings, hintsSeen: () => hintsSeen, clockMs: () => clockMs(), ruleDamage, drawSpecialRule, ruleText, cardLimitFor, openingHandSize, removeRelic, RELIC, RB: RELIC_BEHAVIOUR, FX, relicFired, adjustNumber, effective, shownCard, CR, owns, gainRelic, emit, pipe, startNumber, relicDamage, shopPrice, doMulligan, startMulligan, finishMulligan, offerParse, offerAllowed, rarityFromTable, mapTypeOf, heirloomOptions, bossOptions, rollShopRelics, buyRelic, openStonePicker, sharpenValue, showInkPopup, showRelicOffer, bossRelicOffer, heirloomPick, showBoard, boardApi: () => boardProvider, godOffer, openGodRelics, relicPriceOf, offerPrice, slotPrice, rerollPrice, removePrice, healPrice, beginFight, tierText, relicUsed, showTip, hideTip, healBy, renderRelicBar, relicIconsReady, restyled, iconsReady, flagSeen, setFlag, rollBonusReward, payBonus, clearFightState, shardTotal, showBonusRoom, ICON, get meta() { return meta; }, get metaOk() { return metaOk; }, loadMeta, saveMeta, perkLevel, perkValue, buyPerk, magnet, showPerks, renderPerks, fitPerks, get perksInfo() { return perksInfo; }, godMeta, payShards, earnShards, secondWind, showEnd, showPocketReveal, perkIconsReady, PERK_SVG, giveUp, saveAndExit, showHome, cardName, targetFor, godGoTo, godHand, godRestrict, freezeHand, capOpeningHand, dealOpeningHand, rarityPool, newRun, showMap, enterQuestion, enterStage, godRoom, rollRoom, rollRewardCard, drawCard, divChance, hasWinningChain, updateSurrender, rarityOf, rarityColor, srChance, slotPrice, pickSaleIndex, addDraw, closeRoom, pickFromDeck, planAt, typeOf, rewardCardString, showRoomDone, hideAll, makeStarterDeck, cardEl, renderPile, doFlip, bossNumber, priceFor, buyOffer, openZoom, closeZoom, showDeck, hideDeck, rerenderShop: () => renderShop(), orbValues, damageSequence, layoutHand, genTarget, get sparkStats() { return sparkStats; }, fightMult: () => fightMult(S.fight),
    rollShop: (isReroll) => { S.shop = S.shop || { offers: [], saleIdx: 0 }; return rollShop(isReroll); }, openShop, playCard, tryApply, parseCard, pauseGame, resumeGame, planSurrender, renderHud, renderPerkBar, fitCardText };

  // ---------- dev tools (BUILD_20): locked by default ----------
  // When locked there is no God markup in the page, god.js is never fetched, and window.NumRush (the test and cheat handle) does not exist.
  // Unlock: tap the logo on the main menu GOD_TAPS times within GOD_TAP_WINDOW_MS, then enter GOD_PASSCODE. The unlock is remembered on this
  // device. This is a light lock, not security: the code is in the page source.
  const GD = C.debug;
  const godHasCode = () => typeof GD.GOD_PASSCODE === 'string' && GD.GOD_PASSCODE.length > 0; // BUILD_36: no passcode (the production build, or a dev build without one) = dev tools is locked for good
  const godStored = () => { try { return godHasCode() && localStorage.getItem(GD.GOD_STORAGE_KEY) === '1'; } catch (e) { return false; } };
  const godStore = (on) => { try { if (on) localStorage.setItem(GD.GOD_STORAGE_KEY, '1'); else localStorage.removeItem(GD.GOD_STORAGE_KEY); } catch (e) { /* no storage: the unlock just lasts for this page */ } };
  function bindGod() {
    const RX = C.text.relic;
    $('godPlayLog').textContent = C.text.relic.check.toggle;
    $('godPlayLog').addEventListener('click', () => { if (S) { S.playPanel = !playLogOn(); renderPlayLog(); } });
    $('godStageInfo').textContent = C.text.display.godStageInfo;
    $('godForceTouch').textContent = C.text.display.godForceTouch;
    $('godStageInfo').addEventListener('click', () => { const on = Stage.toggleInfo(); $('godStageInfo').classList.toggle('on', on); });
    $('godForceTouch').addEventListener('click', () => { Stage.setForceTouch(!Stage.force); $('godForceTouch').classList.toggle('on', Stage.force); });
    $('godGo').addEventListener('click', () => godGoTo(Number($('godStage').value)));
    $('godStage').addEventListener('keydown', (e) => { if (e.key === 'Enter') godGoTo(Number($('godStage').value)); });
    { // BUILD_28 A6: hidden on the live host
      const gb = $('godSubmitTest'), GT = C.text.god;
      gb.textContent = GT.submitTest;
      if (lbIsLive()) gb.classList.add('hidden');
      gb.addEventListener('click', async () => {
        if (lbIsLive()) return;
        gb.disabled = true;
        const r = await godSubmitTest();
        gb.textContent = r.ok ? GT.submitTestOk(r.score, r.rank) : GT.submitTestFail(r.error);
        setTimeout(() => { gb.textContent = GT.submitTest; gb.disabled = false; }, LB.TEST_SCORE.SHOW_RESULT_MS);
      });
    }
    { // BUILD_29 C1 / BUILD_30 A3: shown on the live host too (it only clears this device's own storage and reloads; it never calls the server). The leaderboard tools stay hidden there.
      const rb = $('godResetLocal');
      rb.textContent = C.text.god.resetLocal;
      rb.addEventListener('click', () => askResetLocal());
    }
    $('godCoins').addEventListener('click', () => { if (S) { markGod(); S.coins += 100; Sound.play('coin'); renderHud(); } });
    $('godHeal').addEventListener('click', () => { if (S) { markGod(); S.health = S.maxHealth; renderHud(); } });
    document.querySelectorAll('[data-god-hand]').forEach((b) => b.addEventListener('click', () => { resumeGame(); godHand(Number(b.dataset.godHand)); }));
    document.querySelectorAll('[data-god-room]').forEach((b) => b.addEventListener('click', () => { resumeGame(); godRoom(b.dataset.godRoom); }));
    document.querySelectorAll('[data-god-restrict]').forEach((b) => b.addEventListener('click', () => { resumeGame(); godRestrict(b.dataset.godRestrict); }));
    document.querySelectorAll('[data-god-meta]').forEach((b) => {
      b.textContent = { add: C.text.meta.godAddShards, max: C.text.meta.godMaxPerks, reset: C.text.meta.godResetMeta, resetPerks: C.text.meta.godResetPerks, tutorial: C.text.meta.godResetTutorial, resetBoard: RX.godResetBoard, resetUser: RX.godResetUser, setBest: RX.godSetBest }[b.dataset.godMeta];
      b.addEventListener('click', () => godMeta(b.dataset.godMeta, b));
    });
    $('godAddRelic').addEventListener('click', openGodRelics);
    $('godBossRelics').addEventListener('click', () => godOffer('boss'));
    $('godHeirloom').addEventListener('click', () => godOffer('heirloom'));
    $('godAddRelic').textContent = RX.godAdd;
    $('godBossRelics').textContent = RX.godBoss;
    $('godHeirloom').textContent = RX.godHeirloom;
    document.querySelectorAll('.god-best').forEach((el) => { el.value = GD.GOD_BEST_DEFAULT; });
    $('godTab').addEventListener('click', () => { const open = $('godWrap').classList.toggle('open'); $('godTab').setAttribute('aria-expanded', String(open)); });
    $('godLock').addEventListener('click', lockGod);
  }
  function buildGodPanel() {
    if (!godOn || $('godWrap')) return;
    const wrap = document.createElement('div');
    wrap.id = 'godWrap'; // outside the stage: it takes no layout space; collapsed it is one small tab
    wrap.innerHTML = window.NumRushGod.html(C);
    document.body.appendChild(wrap);
    const rel = document.createElement('div');
    rel.className = 'overlay hidden';
    rel.id = 'godRelics';
    Stage.el.appendChild(rel);
    bindGod();
  }
  function installGod() {
    if (godOn || !godHasCode()) return;
    godOn = true;
    window.NumRush = NR_API;
    if (window.NumRushGod) return buildGodPanel();
    const s = document.createElement('script');
    s.src = GD.GOD_SCRIPT;
    s.id = 'godScript';
    s.onload = buildGodPanel;
    document.head.appendChild(s);
  }
  function lockGod() {
    godOn = false;
    godStore(false);
    Stage.setForceTouch(false);
    Stage.toggleInfo(false);
    ['godWrap', 'godRelics', 'godScript', 'godCode', 'nrInfo'].forEach((id) => { const el = $(id); if (el) el.remove(); });
    delete window.NumRush;
    delete window.NumRushGod;
    if (S && S.playPanel) { S.playPanel = false; renderPlayLog(); }
    document.querySelectorAll('.dev-warn, .play-log').forEach((el) => el.remove());
  }
  function openGodCode() {
    if ($('godCode')) return;
    const box = document.createElement('div');
    box.id = 'godCode';
    box.innerHTML = '<input type="text" inputmode="numeric" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="12" aria-label=""><button class="btn btn-small">' + C.text.god.codeOk + '</button>';
    document.body.appendChild(box);
    const input = box.querySelector('input');
    const ok = box.querySelector('button');
    let tries = 0;
    const outside = (e) => { if (!box.contains(e.target)) close(); };
    const close = () => { document.removeEventListener('pointerdown', outside, true); box.remove(); };
    setTimeout(() => document.addEventListener('pointerdown', outside, true), 0);
    const submit = () => {
      if (box.classList.contains('locked')) return;
      if (godHasCode() && input.value.trim() === GD.GOD_PASSCODE) { godStore(true); close(); installGod(); return; }
      input.value = '';
      box.classList.remove('shake');
      void box.offsetWidth;
      box.classList.add('shake'); // no message and no hint
      if (++tries >= GD.GOD_MAX_TRIES) {
        box.classList.add('locked');
        input.disabled = true;
        ok.disabled = true;
        setTimeout(() => { box.classList.remove('locked'); input.disabled = false; ok.disabled = false; tries = 0; input.focus(); }, GD.GOD_LOCK_MS);
      }
    };
    ok.addEventListener('click', submit);
    input.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') submit(); });
    input.focus();
  }
  if (godHasCode()) { // the logo: GOD_TAPS taps within GOD_TAP_WINDOW_MS. No cursor, no hover, no hint. (Without a passcode nothing is bound at all.)
    let taps = [];
    document.querySelector('.home .logo').addEventListener('pointerdown', () => {
      if (godOn) return;
      const now = performance.now();
      taps = taps.filter((t) => now - t < GD.GOD_TAP_WINDOW_MS);
      taps.push(now);
      if (taps.length >= GD.GOD_TAPS) { taps = []; openGodCode(); }
    });
  }
  if (godStored()) installGod();


  // Browsers only allow sound after the first click or key press on the page, so the music
  // starts on that (from the home screen), or right away if the browser already allows it.
  function startSound() {
    Sound.unlock();
    Sound.startMusic();
  }
  // BUILD_19: phones only allow audio from touchend or click, so every gesture tries until it works.
  const SOUND_EVENTS = ['pointerdown', 'pointerup', 'touchstart', 'touchend', 'click', 'keydown'];
  const onFirstGesture = () => { startSound(); if (Sound.running) SOUND_EVENTS.forEach((ev) => document.removeEventListener(ev, onFirstGesture, true)); };
  SOUND_EVENTS.forEach((ev) => document.addEventListener(ev, onFirstGesture, { capture: true }));
  startSound();

  showHome();
  Stage.ready();
})();
