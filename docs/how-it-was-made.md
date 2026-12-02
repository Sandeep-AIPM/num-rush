# How Num Rush was made

Num Rush was built with [Claude Code](https://claude.com/claude-code), one numbered spec file per build. There are more than 35 of them. A spec says what to change, what must not change and how to check it. Claude Code reads it, implements it stage by stage, commits after each stage and runs only the checks for the stage it just finished. The full set of checks runs once, at the end.

Three short excerpts show how that works. They are trimmed and reworded from the specs.

## 1. A build goal: one readable receipt for every result popup

> **Build one shared component and one shared style** used by the win, boss win, loss and Surrender popups. They must not be able to drift apart. Remove the old per-popup layouts.
>
> A single column. Each row is a label on the left and a number on the right, aligned. Rows never wrap. **Nothing under 14 px on phones.** If a popup does not fit the short phone height in one column, reduce row spacing first, never the text; if it still does not fit, use two columns on short screens only.

The checks for that stage measure the real computed font size of every line in every popup at four screen sizes, list the smallest per popup, and fail the stage if one is under 14 px, if anything overlaps, or if a button label wraps.

## 2. A scoring rule, explained and checked

The score of a won fight is:

```
Fight score = round((stage points + cards left × 15) × multiplier)
```

The multiplier is the win streak multiplier times any times cards played in that fight. The win popup shows every part of that sum on its own line (Stage, Cards left, Subtotal, Multiplier, Fight score), so a player can check the arithmetic. The spec turns that into a test: on every popup, Subtotal × Multiplier must equal Fight score, and it must equal the amount added to the run's total. A second check plays 30 simulated fights with random hands, streaks, times cards and bosses and asserts the same thing.

## 3. A bug story: the two-part boss

A good score was refused by the leaderboard's sanity checks. The cause was a rule that exists for good reason: a boss from the third boss on has two parts, and the multiplier starts again at ×1.00 in part 2. The record the game sent with the score put both parts into one stage, so a times card played in part 1 made a perfectly honest record look wrong.

The fix had three parts. The game now marks where the scored part begins, so the check looks only at that part. The server also says which stage and which numbers failed when it refuses a score, so a refusal is never a mystery. And a regression test now plays full simulated runs of the real game through the same check: bosses 3, 4 and 5, with a times card in part 1, in part 2, in both and in neither, on plain levels and on every special level, and with Surrender. Every genuine run must pass.
