# Num Rush — Game Spec

Oct 8, 2026 · @Sandeep

## Overview

Num Rush is a roguelike card game where you play arithmetic cards on an enemy number to bring it to exactly zero. It teaches mental math, factors and divisibility through play rather than drills.

- **Audience:** young adults building confidence with everyday math.
- **Platform:** browser first; mobile apps later.
- **Feel:** dark background, chunky pixel numbers for the enemy, hand-drawn white cards.
- **References:** Balatro (rule-bending jokers, scoring multipliers) and Slay the Spire (run map, deck building, pick-a-card rewards).

## Core loop and combat rules

Each fight shows one enemy number; you win the fight by bringing it to exactly 0 with cards from your hand.

1. A fight starts with a target number (example: 30) and a hand drawn from your deck.
2. Drag a card onto the number to apply it. Cards are an operator plus a value: +, −, ×, ÷ (example: −5, ÷2, ×3, −9).
3. After playing a card, draw a replacement from the deck.
4. Reach exactly 0 → fight won, move to the next number.
5. Run out of cards before reaching 0 → you take damage equal to the size of the number left over.

**Rules**

- **No remainders:** a ÷ card is legal only if it divides the current number exactly. An illegal card snaps back to the hand with a short pop-up ("Not divisible").
- **Multiplication** is always legal.
- **Negatives allowed:** the number can go below zero (3 − 9 = −6). Play continues from there.
- **No hints:** the game never suggests a move. Getting stuck (for example a prime with only ÷ cards) is a risk the player manages.
- **Health:** a health bar (starts at 100) drops with damage; at 0 the run ends.

## Scoring

Score rewards clean streaks and efficient finishes; both feed one payout per fight.

- **Chain multiplier:** starts at x1.00 and rises each time you zero a number in a row.
- **Full reset:** any slip (failing to reach 0 and taking damage) drops the multiplier straight back to x1.00.
- **Leftover-card bonus:** each card still in hand when you hit 0 is worth a fixed base amount.
- **Payout:** fight score = (fight base + leftover cards × per-card value) × current multiplier.

```latex
\text{fight score} = (B + n \cdot c) \times m
```

B = fight base, n = cards left in hand, c = value per leftover card, m = chain multiplier. Starting values for B, c and the multiplier step are open (see Open questions).

## Deck, slots and starter set

You start every run with 8–10 simple cards in 10 card slots, and grow from there.

- **Slots:** 10 to start. Each extra slot is bought in the shop (15 coins in the mock-up).
- **Starter deck:** mostly dependable − and + cards plus a ÷2, for example +2, −5, −9, ÷2, −3.
- **First numbers:** small and solvable in several ways, around 14–16. Example for 14 with that set: −5 → 9, −9 → 0 (two cards, big leftover bonus), or +2 → 16, ÷2 → 8, −5 → 3, −3 → 0 (four cards).
- **Difficulty curve:** numbers grow level by level; big multipliers and special cards come from the shop and rewards, not the starter deck.

## Economy and shop

You earn coins for every fight won and spend them at the shop; the shop is in the first playable so the economy can be tuned from day one.

| Shop item | Price in mock-up | What it does |
| --- | --- | --- |
| Card for sale (3 offered) | $14–$26 | Adds that card to your deck |
| Extra slot | $15 | +1 card slot |
| Reroll | $12 | New set of cards for sale |
| Heal | $45 | Restores health |

- The shop previews the **next goal** number so the player can shop with a plan.
- A **Continue** button leaves the shop for the next fight.
- Prices above are placeholders from the mock-up, not balanced values.

## Run structure

A run is a climb through numbered stages that grow harder, with a shop every 7–8 stages and a boss every 10.

- **Stages:** Stage 1, 2, 3… each a single number that grows larger and harder to solve.
- **Shop:** every 7–8 stages.
- **Boss:** every 10th stage. A boss has 2–3 numbers fought back to back (example: 50, then 80, then 100), shown as phase dots (Stage 10 (1/3)).
- **Boss reward:** pick one or two cards from a small offered set, Slay the Spire style.
- **Run map:** a vertical track on the left shows stages, the shop (green diamond) and the boss (red star).

## Special cards (not decided)

Special cards are planned but none are chosen yet; they come after the first playable proves the core math is fun.

**Leaning:** consumable one-shots for rule-benders, permanent cards for scoring jokers. Start with permanent scoring jokers since they build on the chain.

**Idea menu**

- *Rule-benders (one-shot):* next ÷ ignores the no-remainder rule; a wildcard that becomes any value you need.
- *Chain protectors:* a shield that saves the multiplier from one slip.
- *Hand manipulators:* add 3 random cards to your hand; draw 2 extra each draw this stage; one extra card this stage.
- *Risk-reward jokers (permanent):* double the leftover bonus if you finish with no overshoot; bonus coins for every exact zero.
- *Sources to mine:* Balatro jokers, Slay the Spire relics and potions, other roguelike deck builders.

## First playable slice

Build the smallest browser version that answers one question: is zeroing out numbers fun, and does the chain make you sweat?

**In scope**

- Combat screen: enemy number, hand of cards, health bar, score, multiplier.
- Drag-to-play cards with all four operators and the no-remainder rule.
- Starter deck, draw-after-play, damage on failure, game over at 0 health.
- Chain multiplier with full reset, leftover-card bonus.
- A short run of about 10 stages with a shop partway through.
- Shop: 3 cards for sale, buy slot, reroll, heal, next-goal preview, coins.

**Out of scope for now:** special cards, bosses, run map, mobile apps, art polish, sound, save data.

**Acceptance checks**

- [ ] Playing −5 on 30 shows 25 and a new card is drawn.
- [ ] Playing ÷4 on 30 snaps the card back with a "Not divisible" pop-up; nothing changes.
- [ ] Playing −9 on 3 shows −6 and play continues.
- [ ] Hitting exactly 0 wins the fight, raises the multiplier and pays leftover bonus × multiplier.
- [ ] Running out of cards deals damage equal to the leftover number and resets the multiplier to x1.00.
- [ ] The shop deducts coins for each purchase and blocks purchases you can't afford.
- [ ] Health reaching 0 ends the run and shows the final score.

## Open questions

- [ ] Hand size: how many cards are in hand at once, and is it the same as the 10 slots?
- [ ] Coin payout per fight, and how it scales with stage and multiplier.
- [ ] Starting values: per-leftover-card value, fight base score, multiplier step per clean zero.
- [ ] Number curve: how fast targets grow from \~14 to boss values like 100.
- [ ] Deck exhaustion: what happens if the deck runs out mid-run (reshuffle or not)?
- [ ] Dead ends: is getting stuck on a prime acceptable, or should deck design always leave an out?
- [ ] Do damage and the multiplier reset also apply on overshoot, or only on failing to reach 0?
- [ ] Which special cards ship first.

## Decisions so far (8 Oct 2026)

- Name: Num Rush. Browser first, apps later.
- Exact zero wins; leftover becomes damage; negatives allowed.
- ÷ only when it divides exactly; illegal cards snap back with a pop-up; no move hints.
- Starter deck of 8–10 simple cards, first numbers around 14–16.
- 10 starting slots, more bought in the shop.
- Chain multiplier with a full reset; leftover cards × fixed value × multiplier.
- Shop every 7–8 stages, boss every 10 with 2–3 phases, card pick after bosses.
- Special cards deferred until the core is tested; shop kept in the first playable.

## Claude Code kickoff prompt

Paste this into Claude Code to start building:

```markdown
Build the first playable slice of "Num Rush", a browser math card roguelike, as a
single-page web app (HTML, CSS, vanilla JS or a light framework).

Core: an enemy number; a hand of cards (operator + value: +, -, x, ÷); drag a card
onto the number to apply it, then draw a replacement. Reach exactly 0 to win the
fight. Negatives are allowed. ÷ is legal only with no remainder; otherwise the card
snaps back with a "Not divisible" pop-up. If the hand runs out, take damage equal
to the leftover number's absolute value. Health starts at 100; 0 ends the run.

Scoring: chain multiplier starts at x1.00, rises per consecutive clean zero, resets
fully on failure. Fight score = (base + leftover cards x per-card value) x multiplier.

Run: ~10 stages, starting around 14-16 and growing. Starter deck e.g. +2, -5, -9,
÷2, -3 (8-10 cards). 10 card slots. Coins earned per fight.

Shop partway through: 3 cards for sale, buy +1 slot, reroll, heal, next-goal
preview, continue button. Put all tunable numbers (prices, payouts, curve) in one
config object so I can balance them.

Look: dark background, big pixel-font enemy number, white hand-drawn-style cards,
health bar, score + multiplier at top, coins in a corner.

Out of scope: special cards, bosses, run map, sound, saves.
```
