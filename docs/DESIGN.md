# Design plan

## Fourth version, 25 Dec 2026 (what is built now)

The owner asked for calm and minimal, closer to the reference picture, with new colours, type and spacing.
Where the "Avoid" list in `SPEC.md` disagrees with that request, the newer request wins. The artwork, words and
kites stay our own, and the menu keeps its words.

- **Warm paper, few colours.** The page is soft ivory. Colour appears in three places only: the sky, the habit tiles
  and the one main button of a screen. All papers are dusty, not bright.
- **Type:** Newsreader, a quiet serif, for headings and figures. Figtree for everything else. Both have the rupee sign.
- **Fewer boxes.** Today went from nine cards to four: habits, tasks, the rest of the day, and the evening line.
  Headings carry no coloured icon. Editing is a small pencil with a spoken name and a tooltip.
- **The sky keeps the kites** and loses the clutter: a few houses, a few trees, two clouds, a plain wall.
- **Habit tiles** show a ring, a streak, a name. The tile fills as the day does. The week pattern is on Habits.
- **The menu floats** and can be folded to icons. It opens with words, and the choice is remembered.
- Six themes stay: Monsoon, Indigo, Jacaranda, Lotus, Marigold, Graphite. Lightness is fixed, so contrast holds.

- **Money has four parts** under one heading. The one bold thing there is the row of steel buckets, which fill with
  the theme's colour. Totals, bars and the SIP curve stay quiet and use the colours of the money strip.

Values are in `src/styles.css`. A browser test checks the contrast of every theme in light and dark.

## Third version (replaced)

The owner changed the direction: a planner for the whole day, with money as one section and colours each person picks.

- **Twelve sections:** Today, Week, Habits, Health, Meals, Home, People, Journal, Notes, Library, Goals, Money.
  Laptop: a side menu. Phone: five tabs, with the rest under More.
- **The bold thing is the sky on Today.** Each thing of the day is a kite waiting on the terrace, and finishing it
  sends the kite up. Morning, day, evening and night follow the clock in India, or a fixed choice.
- **Six themes:** Monsoon, Indigo, Jacaranda, Lotus, Marigold, Graphite, each light and dark. A theme changes the
  buttons, page, hills and trees. The colours of habits, notes and people stay the same, so they stay recognisable.
- **Habit tiles fill like a glass.** Simple habits are ticked anywhere on the tile, counted ones have minus and plus.
- **Type:** Bricolage Grotesque for headings and amounts, Figtree for everything else. Body text is 17px.
- No points, levels or made-up scores. The reference pictures set the level of finish; the artwork is our own.

Values are in `src/styles.css`. A browser test checks the contrast of every theme in light and dark.

## Second version (replaced)

The owner found the first version too plain for an investor. What changed:

- **The bold thing is now a place.** A drawn rooftop with a person flying the kite. The sky follows the clock in India: morning, day, evening, night. The kite climbs as things get done and never falls.
- **Paper you can touch.** White sheets on a pale page, habit tiles with a kite-shaped tick, and the week as seven small kites on a string.
- **One idea for progress.** Every progress bar is a string with a kite on it: goals, savings, and the pay cycle.
- **Money shows where the pay goes** in one strip of four papers, with each amount written beside it.
- Type stays Anek Latin, now wider and heavier for headings and amounts.
- The owner's reference picture set the level of finish only. Its layout, artwork, words and colours were not used.

Colours for the money strip were checked by calculation for colour-blind readers in light and dark mode. Every part
also has its name and amount in text. The current values are in `src/styles.css`; the tables below are the first version.

# First version (Phase 1)

Written with the frontend-design skill: draft, criticism against the brief, revision, then build.
No design screenshots reached the project, so this follows the written rules in `SPEC.md`.

## Who and what

Someone aged 25-40 checks this on a phone, often standing up, mostly to answer one question:
**"Can I spend this?"** Everything on Today supports that answer.

The world it borrows from is a kite-flying afternoon on an Indian terrace: tissue-paper kites, water
tanks, dish antennas, washing lines, a spool of string.

## First draft, and what was wrong with it

| Draft                                               | Criticism                                                                 | Revision                                                                                                                                  |
| --------------------------------------------------- | ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| White page, blue buttons, a kite picture at the top | Could be any finance app. The kite is a sticker, not part of the product. | The safe-to-spend amount and the kite share one sheet of haldi-yellow paper. It is the only large area of colour.                         |
| Four equal cards under it                           | The brief rejects a grid of identical boxes.                              | Tasks get the widest column. Next bill is short. Journal is a single line. Lists sit on the page without boxes unless grouping needs one. |
| Large amount, small label, row of statistics        | The standard dashboard opening.                                           | The amount reads as a sentence: how much, until which day, and how much that is per day. Tapping it opens the sum. No statistics row.     |
| Two fonts, one decorative                           | The kite is meant to be the only bold element.                            | One family, Anek Latin. Its width setting gives the amount a wide, steady stance, the opposite of a tall condensed heading.               |
| Kite falls back as time passes                      | Punishes the user, and the brief forbids it.                              | It starts each day already flying. Finishing things only lifts it.                                                                        |
| Progress bar for the salary cycle                   | Generic, and hides when bills fall.                                       | A length of kite string from payday to payday, with each bill tied on at its real date.                                                   |

## Colour

Six colours named after kite paper and what goes with it.

| Name                | Light                           | Dark                            | Used for                                         |
| ------------------- | ------------------------------- | ------------------------------- | ------------------------------------------------ |
| Safed (paper white) | `#F4F8F8` page, `#FFFFFF` sheet | `#0F2229` page, `#17303A` sheet | Backgrounds                                      |
| Syahi (ink)         | `#14303A`                       | `#E8F1F1`                       | Text and main buttons                            |
| Haldi (turmeric)    | `#F7C234`                       | `#F7C234`                       | The Today sheet in light mode; the kite at night |
| Rani (magenta)      | `#B3154F`                       | `#FF8FB4`                       | The kite, overdue items, a negative amount       |
| Tota (parrot green) | `#1B7247`                       | `#6FD3A0`                       | Done and paid                                    |
| Firozi (turquoise)  | `#0A6472`                       | `#6CCFDD`                       | Links, events, today, focus ring                 |

In dark mode the yellow sheet becomes a night sky and the kite is lit, like the lantern kites flown after
dark at Uttarayan. Colour is never the only signal: paid, overdue and negative are also written in words.

## Type

Anek Latin variable, stored in the app, no outside font service. It includes the rupee sign.

| Role                 | Size       | Weight | Width |
| -------------------- | ---------- | ------ | ----- |
| Safe-to-spend amount | 48 to 84px | 700    | 112   |
| Page title           | 28 to 34px | 650    | 105   |
| Section title        | 20px       | 650    | 100   |
| Body                 | 17px       | 400    | 100   |
| Supporting text      | 15px       | 400    | 100   |

Numbers in lists line up in columns. Sentence case everywhere.

## Layout

Left aligned. Laptop content uses the full width up to 1440px.

```
Laptop, Today                                   Phone, Today
+------------------------------------------+    +------------------+
| Payday Planner  Today Week Money Goals  Add|   | Payday Planner Add|
+------------------------------------------+    +------------------+
| Safe to spend until 31 Dec      /kite\   |    | Safe to spend    |
| Rs 20,500                      /         |    | Rs 20,500        |
| about Rs 2,928 a day     __tank__roofs__ |    |        /kite\    |
+------------------------------------------+    | __tank__roofs__  |
| Top 3 tasks (wide) | Habits   | Next bill|    +------------------+
|                    |          | Journal  |    | Top 3 tasks      |
|                    |          | Mood     |    | Next bill        |
+--------------------+----------+----------+    | Habits           |
                                                | Journal and mood |
                                                +------------------+
                                                | Today Week Money Goals
```

- Week: a seven-day time grid on laptop with an untimed row for bills and tasks. A day list on phones and tablets.
- Money: the payday string, then the full sum beside bills, then spending by category and savings.
- Goals: one row per goal, not cards in a grid. Steps open inside the row.

## Principles

1. Answer "can I spend this?" before anything else.
2. One bold thing: the kite sheet. Everything else is quiet.
3. Never scold. Say what is true and what to do next.
4. Every icon has a word beside it.
5. Movement only answers something the user did. With reduced motion on, the kite moves without animation.
