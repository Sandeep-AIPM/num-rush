# Num Rush

Num Rush is a math card roguelike for the browser. You get a hand of number cards and an enemy number. Play plus, minus, times and divide cards to bring the enemy number to exactly zero. Win fights to climb a map of shops, rooms and bosses, collect relics and perks, and see how far one run takes you. There is nothing to install: it runs in a desktop browser and on a phone held in landscape.

**Play now: https://num-rush.netlify.app**

![A fight in Num Rush: the enemy number, the move log and a fanned hand of cards](docs/img/hero.webp)

## How to play

**The goal.** Bring the enemy number to exactly **0**. Tap a card, then tap the enemy number (or drag the card onto it). If you run out of cards before 0, you lose HP equal to the enemy number that is left. A run starts with 100 HP and usually ends when your HP reaches 0.

![A fight on a phone in landscape](docs/img/fight-phone.webp)

**Cards.**

- **Plus** and **minus** cards raise and lower the enemy number.
- **Times** cards multiply the enemy number, and also your multiplier for that fight. The extra score only counts if you win the fight.
- **Divide** cards divide the enemy number. They only play if the result is a whole number.
- Special cards do more: **Flip** changes a plus card to a minus card (or back), **Double** doubles your next card, **Add 3** gives you three random cards, **Recycle** shuffles your hand back and deals a new one, and **Gold** minus cards pay extra coins when they finish the fight.

**A run.** Each stage is a fight, a shop, a question room or a special level with its own rule (Multiples of 5, Frozen cards, Card limit, Stay positive). The first boss comes at stage 10. From the third boss on, a boss has two parts: part 1 scores nothing, part 2 scores the fight.

![The stage map](docs/img/map-phone.webp)

**The shop.** Spend coins on cards, relics, an extra deck slot, a reroll, a heal or removing a card from your deck.

![The shop with owned relics](docs/img/shop-phone.webp)

**Score.** Every fight you win is scored like this:

| Row | What it is |
|---|---|
| **Stage N** | The stage's points: 50, plus 10 for each stage after the first (a boss stage counts double) |
| **Cards left** | Cards still in your hand when you win, each worth 15 points |
| **Subtotal** | Stage points plus the cards bonus |
| **Multiplier** | Your win streak multiplier, times any times cards you played in the fight |
| **Fight score** | Subtotal × Multiplier |

Your **win streak** multiplier starts at ×1.00 and rises by 0.25 for every fight you win, up to ×5.00. A lost fight halves it (never below ×1.00).

![The win receipt with a times card](docs/img/receipt-win-phone.webp)

**Coins and shards.** Winning a fight pays coins, which you spend in the shop. It also pays **shards**, which you keep between runs and spend on perks. A boss pays more of both, and a two-part boss pays part 1's reward the moment you clear it:

![Boss part 1 cleared](docs/img/boss-part1-phone.webp)

A global leaderboard ranks the best runs.

<details>
<summary>More screens</summary>

| | |
|---|---|
| ![The loss receipt](docs/img/receipt-loss-phone.webp) | ![The end screen](docs/img/game-over-phone.webp) |
| ![The leaderboard](docs/img/leaderboard-phone.webp) | ![The perks list](docs/img/perks-phone.webp) |
| ![The collection](docs/img/collection-phone.webp) | ![The four basic card types](docs/img/card-types.webp) |

</details>

## Relics and perks

**Relics** change the rules for the rest of a run. You find them in shops and after bosses. There are <!-- counts:relics -->31 of them: common, rare and boss relics.

![All the relic icons](docs/img/relic-sheet.webp)

<!-- relics:start -->
| | Relic | Rarity | What it does |
|---|---|---|---|
| <img src="assets/relics/lucky-coin.svg" width="36" height="36" alt="Lucky Coin"> | **Lucky Coin** | Common | The first reroll in every shop is free. It adds to the free rerolls from your Free Rerolls perk. |
| <img src="assets/relics/hoarder.svg" width="36" height="36" alt="Hoarder"> | **Hoarder** | Common | After you win a fight, you earn 1 extra coin for each card you did not play, up to 5 extra coins. |
| <img src="assets/relics/thick-skin.svg" width="36" height="36" alt="Thick Skin"> | **Thick Skin** | Common | Whenever you take damage, you take 2 less, but never less than 1. |
| <img src="assets/relics/warm-hearth.svg" width="36" height="36" alt="Warm Hearth"> | **Warm Hearth** | Common | At the start of every fight, you heal 2 HP. |
| <img src="assets/relics/tidy-deck.svg" width="36" height="36" alt="Tidy Deck"> | **Tidy Deck** | Common | The first 3 times you remove a card in a shop, it is free. |
| <img src="assets/relics/loose-change.svg" width="36" height="36" alt="Loose Change"> | **Loose Change** | Common | After every fight you win, you earn 4 more coins. |
| <img src="assets/relics/calm-mind.svg" width="36" height="36" alt="Calm Mind"> | **Calm Mind** | Common | On a Stay positive level, you lose half as much HP (rounded up) when the enemy number first goes below 0. |
| <img src="assets/relics/division-dividend.svg" width="36" height="36" alt="Division Dividend"> | **Division Dividend** | Common | Whenever you play a divide card, you heal 1 HP. |
| <img src="assets/relics/breathing-room.svg" width="36" height="36" alt="Breathing Room"> | **Breathing Room** | Common | After you beat a boss fight, the enemy number in your next fight is 20% lower. |
| <img src="assets/relics/meal-ticket.svg" width="36" height="36" alt="Meal Ticket"> | **Meal Ticket** | Common | Whenever you enter a shop, you heal 5 HP. |
| <img src="assets/relics/rubber-band.svg" width="36" height="36" alt="Rubber Band"> | **Rubber Band** | Common | Once per run, when a card takes the enemy number down to −30 or lower, the enemy number jumps back up to +20. |
| <img src="assets/relics/light-hand.svg" width="36" height="36" alt="Light Hand"> | **Light Hand** | Common | When you win a fight using 5 cards or fewer, you earn double the coins from that fight. |
| <img src="assets/relics/bargain-bin.svg" width="36" height="36" alt="Bargain Bin"> | **Bargain Bin** | Rare | Everything in the shop costs 10% less. |
| <img src="assets/relics/mulligan.svg" width="36" height="36" alt="Mulligan"> | **Mulligan** | Rare | At the start of every fight, you may swap any cards in your hand for new ones. |
| <img src="assets/relics/growth-ring.svg" width="36" height="36" alt="Growth Ring"> | **Growth Ring** | Rare | After you beat a boss fight, you gain 7 max HP and heal 7 HP. |
| <img src="assets/relics/minus-mender.svg" width="36" height="36" alt="Minus Mender"> | **Minus Mender** | Rare | After every fight, you earn 1 extra coin for each minus card you played, up to 5 extra coins. |
| <img src="assets/relics/rule-breaker.svg" width="36" height="36" alt="Rule Breaker"> | **Rule Breaker** | Rare | Whenever a special level's rule hurts you, you take 1 less damage, but never less than 1. |
| <img src="assets/relics/ice-breaker.svg" width="36" height="36" alt="Ice Breaker"> | **Ice Breaker** | Rare | On a Frozen cards level, only 1 of your cards is frozen each turn, not 2. |
| <img src="assets/relics/lantern.svg" width="36" height="36" alt="Lantern"> | **Lantern** | Rare | At the start of every fight, you draw 1 extra card. |
| <img src="assets/relics/fresh-ink.svg" width="36" height="36" alt="Fresh Ink"> | **Fresh Ink** | Rare | Each plus, minus or times card you buy has a 30% chance to arrive with a value 1 higher. |
| <img src="assets/relics/safety-net.svg" width="36" height="36" alt="Safety Net"> | **Safety Net** | Rare | The first time you lose a fight in a run, you take no damage. Damage from a special level's rule still hurts. |
| <img src="assets/relics/patch-job.svg" width="36" height="36" alt="Patch Job"> | **Patch Job** | Rare | Once per fight, after you play 3 plus cards, the enemy number drops by 10% of its starting value. It never drops below 1. |
| <img src="assets/relics/sharpening-stone.svg" width="36" height="36" alt="Sharpening Stone"> | **Sharpening Stone** | Rare | When you take it, you pick 1 card in your deck. That card's value grows by 50% for good. |
| <img src="assets/relics/express-ticket.svg" width="36" height="36" alt="Express Ticket"> | **Express Ticket** | Rare | Once per run, before you play your first card in a fight, you can skip that fight. You earn no score, coins or shards for it. Boss fights cannot be skipped. |
| <img src="assets/relics/yin-yang.svg" width="36" height="36" alt="Yin and Yang"> | **Yin and Yang** | Boss | Every fight starts with an enemy number 25% lower, but you take 25% more damage. |
| <img src="assets/relics/negative-space.svg" width="36" height="36" alt="Negative Space"> | **Negative Space** | Boss | Shops and rewards never offer plus cards, and every minus card they offer is 20% stronger. |
| <img src="assets/relics/shard-magnet.svg" width="36" height="36" alt="Shard Magnet"> | **Shard Magnet** | Boss | You earn double shards, but everything in the shop costs 25% more. |
| <img src="assets/relics/glass-cannon.svg" width="36" height="36" alt="Glass Cannon"> | **Glass Cannon** | Boss | Your plus and minus cards hit 20% harder. Your max HP is 25% lower. Times and divide cards don't change. |
| <img src="assets/relics/coin-collector.svg" width="36" height="36" alt="Coin Collector"> | **Coin Collector** | Boss | You earn 30% more coins from rewards. If you also have Coin Magnet, the bonuses add together. You cannot pay to reroll, but free rerolls still work. |
| <img src="assets/relics/deep-deck.svg" width="36" height="36" alt="Deep Deck"> | **Deep Deck** | Boss | You get 2 more deck slots now, and your maximum deck size is 2 higher. Your hand holds 1 fewer card in every fight, but never fewer than 3. |
| <img src="assets/relics/steady-hand.svg" width="36" height="36" alt="Steady Hand"> | **Steady Hand** | Boss | In every fight, the first plus or minus card you play counts double. Times cards, divide cards and special cards don't count for this. |
<!-- relics:end -->

**Perks** are permanent upgrades. You buy them between runs with shards, and each has five levels. There are <!-- counts:perks -->10 of them.

![All the perk icons](docs/img/perk-sheet.webp)

<!-- perks:start -->
| | Perk | Levels | What it does (level 1) |
|---|---|---|---|
| <img src="assets/perks/tough-start.svg" width="36" height="36" alt="Tough Start"> | **Tough Start** | 5 | You start every run with 20 more max HP. |
| <img src="assets/perks/pocket-change.svg" width="36" height="36" alt="Pocket Change"> | **Pocket Change** | 5 | You start every run with 10 extra coins. |
| <img src="assets/perks/extra-slot.svg" width="36" height="36" alt="Extra Slot"> | **Extra Slot** | 5 | You start every run with 1 extra deck slot. |
| <img src="assets/perks/second-wind.svg" width="36" height="36" alt="Second Wind"> | **Second Wind** | 5 | Once per run, when your HP reaches 0, you come back with 20% of your max HP. |
| <img src="assets/perks/free-rerolls.svg" width="36" height="36" alt="Free Rerolls"> | **Free Rerolls** | 5 | You get 1 free shop reroll to use in any shops during the run. They add to Lucky Coin's free reroll. |
| <img src="assets/perks/coin-magnet.svg" width="36" height="36" alt="Coin Magnet"> | **Coin Magnet** | 5 | You earn 10% more coins from fights and rewards, on top of the normal amount. Shop trades and refunds are not boosted. |
| <img src="assets/perks/haggler.svg" width="36" height="36" alt="Haggler"> | **Haggler** | 5 | Everything in the shop costs 5% less. It adds to Bargain Bin and Shard Magnet, and the total never goes below −50%. |
| <img src="assets/perks/boss-bounty.svg" width="36" height="36" alt="Boss Bounty"> | **Boss Bounty** | 5 | When you take coins or HP instead of a boss relic, you get 10% more. |
| <img src="assets/perks/pocket-card.svg" width="36" height="36" alt="Pocket Card"> | **Pocket Card** | 5 | You start every run with 1 bonus card in its own deck slot. Its rarity is Common. |
| <img src="assets/relics/heirloom-chest.svg" width="36" height="36" alt="Heirloom"> | **Heirloom** | 5 | Pick 1 of 3 starting relics. All 3 are Common. |
<!-- perks:end -->

## How it was made

Num Rush was built with [Claude Code](https://claude.com/claude-code) from numbered spec files, one per build, over more than 35 builds. Each build says what to change, what must not change and how to check it. The game is plain JavaScript with no framework, every number and line of text lives in one config file, and a Playwright test suite plays real runs in a headless browser. A Supabase function keeps the global leaderboard and Netlify hosts the game. [How it was made](docs/how-it-was-made.md) has a few short excerpts from the specs.

## Run locally

You need Node.js 18 or newer.

```
npm install
npm start
```

Then open http://localhost:8123. The global leaderboard needs a private server, so it is off in a local copy and the game says it cannot reach it.

## Credits and licence

- The crossed swords icon on the map is the `swords` icon from [Lucide](https://lucide.dev) (ISC licence), see [CREDITS.md](CREDITS.md).
- The art was created with AI assistance. No third-party game art is used.
- Fonts: Patrick Hand, Press Start 2P and Rubik, from Google Fonts (SIL Open Font License).
- © 2026 Sandeep. All rights reserved, see [LICENSE](LICENSE). The source is public for viewing; please do not redistribute or sell.
