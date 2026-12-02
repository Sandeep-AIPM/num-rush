# Num Rush text style (BUILD_33)

One vocabulary for every line the player reads: relics, perks, cards, special levels, popups, hints, the tutorial and the Collection. Later builds follow it.

## Words

| Say | Means | Never say |
|---|---|---|
| **fight** | one stage, from the first card until the enemy number reaches 0 (or you lose it) | "stage" where a fight is meant, "level" for a normal fight |
| **run** | the whole attempt, from stage 1 until you die or give up | |
| **once per run** | once in the whole attempt | |
| **once per fight** | once in each fight | |
| **the enemy number** | the number you bring to 0 | "your number", or just "the number" where it could mean HP or score |
| **HP** | your health | "health points", "life" |
| **score** | your score; **score multiplier** is the chain multiplier | |
| **boss fight** | a boss | "boss stage" |
| **special level** | one of the four special rules, always named: **Multiples of 5**, **Frozen cards**, **Card limit**, **Stay positive** | "restriction level", "rule level" |
| **plus, minus, times, divide cards** | the cards, named for their symbols + − × ÷ | "add card", "subtract card", "multiply card", "× card" or "÷ card" in a sentence |
| **multiplier** | the ×N number applied to a fight's score | anything else called a multiplier |
| **result receipt** | the one popup style for a win, a boss win, a loss and Surrender: label left, number right, nothing under 14 px. Win rows: **Stage N** (**Boss stage**), **Cards left** (n × 15 = x), **Subtotal**, **Multiplier**, **Fight score**, **Coins**, **Shards**, **Next fight starts at**. Loss rows: **Enemy number**, **Damage taken** (no minus sign), **HP left**, **Multiplier halved** (only when it changes), **Coins**, **Shards** | "Base", "Base stage", "Multiplier earned this fight", a win streak row on a loss |
| **win streak** | the number of fights won in a row (the count). It replaces "chain" in every player-facing text; where space is tight, "Streak" | "chain" (code names, database columns and the server keep it) |
| **play / draw / swap a card** | the three card verbs | "throw back", "discard" |

"Stage" is still the place name on the map, the leaderboard and the run summary ("Stage 12", "Stage reached"). It is a number, not a sentence about a fight.

## Sentences

- Pattern for every effect: **when it happens, what you get, any limit.** One to three short sentences.
- Plain English for a global audience. No jargon and no hidden rules: if a rule limits an effect (a minimum, a cap, once per fight), the text says so.
- Numbers in the text come from config (the relic's own numbers, the perk's values), never typed into the sentence.
- Every card type has a short label on its face and one plain sentence on the enlarged view. The player never has to guess from an icon.
- Text on a card or a button is never smaller than 11 px; if a label does not fit, shorten the label, not the card.
