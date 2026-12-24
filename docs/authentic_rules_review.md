# Review of the two 1990 replicas

This compares `1990_classic_floppy` and `1990_classic_cdrom` with the original
Sierra scripts in `original_resources/`, first for the rules and then for the
authentic GUI. Script numbers are the same for both releases.

**Result:** the economy, prices, jobs and map already matched. The rules in the
tables below did not. They now do, in the two replicas and in QoL Improved, which
leaves out the plain bugs.

## How the fixes are switched on

One rule, `exactSierraRules`, turns on the behaviour below. The floppy campaign
sets it, and the CD-ROM campaign and QoL Improved inherit it. `advanced` turns it
off, so Advanced, Advanced 2000 and Scrubs play as before. Replays recorded before
the rule existed do not have it, so they also play as before.

QoL Improved is the CD-ROM edition with bugs and awkward screens fixed. Its rule
`fixSierraBugs` leaves out these parts of `exactSierraRules`:

| In the replicas | In QoL Improved |
|---|---|
| Appliances and books give no happiness | The first of each kind does (see below) |
| A refrigerator in pawn still keeps food | Only one at home does |
| Relaxing with no time left still gives +3 relaxation | No gain |
| Lottery tickets are not listed in the authentic inventory | Listed |
| The authentic setup screens | The modern setup, with names and several opponents |

Its older rules still apply: `delayBookSetCredit` off, `preventPawnArbitrage`,
`economicUpsideBonus`, `predictiveNewspaperStockTips` and the free re-entry.

Most of the code is in `src/engine/sierraRules.ts`, tested by
`src/engine/sierraRules.test.ts`. What differs between the two releases is data:

| Setting | Floppy | CD-ROM |
|---|---|---|
| `robberyImmuneItemIds` | Refrigerator, freezer, stove | The same, plus the three books and the computer |
| `expensiveWeekendStartWeek` | 0 | 8 |
| `maskEarlyJobRejections` | On | Off (was on) |
| `charity` | No cash, belongings under $200 | Cash and net worth both under $300 |

Data is inherited as usual. QoL Improved has no items, shops or jobs of its own, so
it uses those of the CD-ROM edition: at QT Clothing, suits and dress clothes last
13 weeks and casual clothes 11, and the salesperson job at Socket City asks for 20
experience instead of 30. Advanced has its own weeks. `tests/qolInheritance.test.ts`
checks this.

## Original bugs: kept in the replicas, fixed in QoL Improved

### Buying an appliance or a book gives no happiness

The scripts mean to reward the first purchase of each kind:

| Shop | Reward |
|---|---|
| Socket City (script 208) | Refrigerator and stove +1. Freezer, colour TV, VCR, stereo and microwave +2. Hot tub and computer +3 |
| Z-Mart (script 211) | +1 each, books included. The black and white TV has none |

Each item's `doit` does two things, in this order:

1. `super doit` (script 104) takes the money and calls `durables recieve`, which
   raises the quantity at once (`hasType`, script 106).
2. It then gives the reward if `durables objectAtIndexQuan` is 0. After step 1 it is
   at least 1, so this never happens.

The reward does not come later either. The turn start (script 111) has no code for
it: its happiness for belongings is +1 a turn for a stove or microwave, and +3 when
the computer earns money. Both releases have the same code.

That it is a mistake is a conclusion, not something the scripts say. The reasons:
every item has its own amount and its own test for a first purchase, which would be
pointless if the reward was never meant to be paid.

QoL Improved pays the amounts above, for the first of each kind only. The code is
`calcDurableHappiness` in `src/engine/shoppingEngine.ts`. In Advanced and the
editions after it nothing changed: there the item's bonus goes to mental condition.

### Extra credit waits for the next turn

Script 111 counts the extra credits once, when a turn starts and before burglars
come: one for all three books, one for a computer. So what is bought this turn helps
from the next turn, and what is stolen or pawned this turn still helps until it
ends. The replicas now do the same. Before, only the books waited, and lost goods
stopped helping at once. In QoL Improved the credit follows what the player owns.

## Rules that differed

### Turn start (scripts 111, 201, 204)

| Rule | Original | Before |
|---|---|---|
| Burglary | Each kind of item goes with a 75% chance, every copy of it | 25% |
| What burglars leave | See `robberyImmuneItemIds` above | Nothing was safe |
| Repairs | Only with more than $500, at most one a week. 1 in 51 for new goods, 1 in 36 for second-hand. Books never break | Every item rolled, at any cash |
| Doctor's bill | $30–200, at most $50 with less than $500 in cash, never more than the cash | $30–200 for everyone |
| Fresh food | One week's worth goes every week, even after eating out | Kept when fast food was eaten |
| Fast food | Astro Chicken keeps, one is eaten each week. The rest is thrown out | All thrown out |
| Food storage | A refrigerator in pawn still counts until someone buys it | Did not count |
| Charity | Second week without clothes. Pays the price of the uniform for the player's current or last job, plus $1–100 | $50 plus $1–100 |
| Loan payments | One falls due every fourth week, and early payments count towards later ones. A missed payment raises the loan risk at once, but the warning and -1 happiness come four weeks later | The warning came the next week |
| Tickets | An unused one expires after four weekends. One outing uses up all of its kind | Never expired. Each ticket was one outing |
| Extra credit | Counted once, at the start of the turn (see above) | A computer counted at once |

### Work and rent (scripts 001, 108, 201, 206, 216–224)

| Rule | Original | Before |
|---|---|---|
| Garnished wages | Takes the whole debt if half a full shift's pay is more than it. Otherwise takes that half and a $2 fee. Counts a full shift even if time ran out | Counted the hours worked |
| Rent extensions | Refused for good after wages are garnished | Refused for good as soon as rent was owed |
| Paying a garnishment balance | Clears the debt and nothing else. The rent is a separate payment | Also gave four weeks of rent for free |
| Rent after an extension | Paid until the next rent week, three weeks on | Paid for four full weeks |
| Rent office hours | Every fourth week, and the week after an extension | Also open whenever rent was owed |
| Being fired | Dependability more than 5 below the job's need, no happiness lost. Clothes are checked first | 5 or more below, and -7 happiness. That is the script's penalty for losing a job in a market crash (script 111), which stays |
| Low-dependability warning | Once a turn | Every shift |
| Applying for a job | Any time left is enough. +3 happiness when hired, -1 for each refusal | Needed the full 4 hours |
| Hidden reasons for refusal | Weeks 1–3, floppy only | Weeks 1–4, both |

### Bank and pawn shop (scripts 204, 212, 213)

| Rule | Original | Before |
|---|---|---|
| Deposit and withdraw | Moves up to $100, or whatever is there | Nothing if less than the full amount |
| Broker | 2 hours, once per visit to the bank | Every time |
| Loan amount | Counts investments, and may go below zero. An overdue loan is no bar | Cash and savings only, refused when overdue |
| Loan refused | -2 happiness, or -1 with a loan running | -1 |
| Pawning the refrigerator | The fresh food is lost, one more happiness lost | Food spoiled at the next turn |
| Pawning the same item twice | Refused only for the same player | Refused for everyone |

### Shops, home and weekend (scripts 104, 200, 202, 205–211, 232)

| Rule | Original | Before |
|---|---|---|
| Appliances and books | No happiness (see above) | +1 to +3 |
| Tickets | +2 once per kind each turn | Every purchase |
| Drinks | One bonus a turn, shared by cola and shakes | One each |
| Computer | A second one can be bought | Refused |
| Clothes | QT: 13, 13 and 11 weeks. Z-Mart: 9. Buying resets the charity count | QT dress and casual lasted 9 |
| Relaxing | The last +3 relaxation counts even with no time left | No gain |
| Weekend from belongings | Each kind is tried in a fixed order, 1 chance in 4 × kinds + 1 | Random item |
| Random weekends | 44, of which the last 9 are expensive. Three good deeds give +2 to +4 happiness | Two were missing |
| Repeats | Nobody gets the weekend that was shown last | Only the player's own last one |

### Newspaper and goals (scripts 107, 215, 231)

| Rule | Original | Before |
|---|---|---|
| Market headlines | A strong move is reported 3 times in 4, a mild one 1 in 3, the main economy included. Otherwise one of 38 filler stories | Other odds and invented stories |
| Career goal | Goes up in steps of 10 | Smooth |
| Education goal | 1 + 9 per degree | 9 per degree |
| Wealth goal | Rent owed is taken off | Ignored |

## Rules that already matched

The eight-sector economy, crashes and booms; prices, wages and rents; the job list
and its requirements, apart from the one above; how applications are judged and
raises given; degrees and lessons; the lottery; burglary, mugging and doctor odds;
food spoilage and starvation; pawn payments, redemption and forfeits; the
100/75/50/25% odds of a rent extension; what Z-Mart has in stock; the $3 fee on
T-bills; and the weekend texts for 42 of the 44 random weekends.

The guide to the variants was wrong about one: floppy booms can come in any week,
not from week 4.

## Not reproduced, or not checked

- Amounts above $32,767 overflow in the original.
- The original has a typing error in the rule that skips one filler story.
- The interpreter's own random number generator, so equal seeds give other games.
- The computer player (script 300) has its own strategy here. It was not compared.
- The way the CD-ROM picks its Z-Mart stock was not compared line by line.

## The authentic GUI

Every window of the original has a counterpart, laid out with the coordinates,
pictures, typefaces and words of the scripts. The two replicas start in the
generated look; choose the authentic one in Settings.

| Screen | Script | What was wrong or missing |
|---|---|---|
| Setup: players, character, goals, Jones | 235–237, 239 | Missing. The modern setup screen was used |
| All buildings and homes | 200–213, 216–224 | Mixed fonts, invented texts and prices worked out in the views. Several had missing choices, or pictures cut a few pixels off |
| Notices at the start of a turn | 111, 116 | Missing. The modern event cards were used |
| Lottery win | 116 | An invented scratch card. The original drops banknotes behind a winning ticket |
| Street robbery | 114 | An invented window. The original shows Wild Willy on the board, then the newspaper |
| Newspaper | 215 | Own headlines in capitals, off the page. Robberies at home and in the street now differ |
| Diploma | 230 | Only opened from the inventory, with an invented text. It now appears on graduation |
| Statistics | 231 | T-bills counted as $10,000 each instead of $100, stocks at their base price |
| Who's winning, and goals | 236, 238 | Wealth was the cash in hand, and each degree counted 25 points. Both now use the numbers that decide who wins |
| Weekend | 232 | Other fonts and positions |
| Winner | 234 | Missing. The modern screen was used |

The setup screens appear only in the two replicas. QoL Improved allows named
players and several opponents, which the original screens cannot ask for, so it
keeps the modern setup with the authentic look too.

### Where the GUI differs from the original on purpose

- Notices wait for a click or a key. The original moves on after four seconds.
- Status and Goals buttons link the two windows, and the inventory scrolls smoothly.
- The title screen, settings, game log and side panel are the modern ones.
- The winner screen shows the number of weeks played.
- There is no sound or speech.
- The burglary animation at home and the computer player's visits to buildings
  are not shown.

### Pictures and words

`scripts/extract_authentic_views.py` and `scripts/extract_authentic_text.py` take
the pictures, fonts and texts from `original_resources/`. Run them again instead of
editing `public/assets/authentic/` or `src/ui/authentic/sierraText.json` by hand.
