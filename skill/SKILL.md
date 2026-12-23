---
name: hashfont
description: Draws, fixes and exports pixel fonts written as plain text, one block of # (filled) and . (empty) per glyph, with the hashfont command line and browser editor. Use when the user asks for a pixel font, a bitmap or retro font, a font for a game engine (Godot, Phaser, LÖVE, Unity), a small screen or a microcontroller (Arduino, U8g2, ESPHome), wants to convert a BDF, YAFF or sprite sheet font, or wants to change glyphs of a hashfont .txt file.
---

# hashfont

A hashfont font is one text file. Every glyph is a block: its name, a colon, then one row per pixel row, `#` for filled and `.` for empty. You edit the file, the person sees the font change in their browser, and the command line checks, renders and exports it. Node 18 or newer is the only requirement; nothing else is installed.

## The format in one minute

```
// Lines starting with // are notes.
name        Hud
author      Your Name
license     OFL-1.1
ascent      6      // rows above the baseline, accents included
descent     1      // rows below the baseline
cap-height  5
x-height    4
spacing     1      // empty columns after every glyph

A:
.....
.###.
#...#
#...#
#####
#...#
.....

é = e + acute
kern T o -1
```

- Every glyph has the full height of the line: `ascent + descent` rows, empty rows included. The baseline runs under row number `ascent`.
- The width of a glyph is the length of its rows, and all its rows have that length. Its advance is its width plus `spacing`.
- A glyph's name is the character itself (`A:`, `é:`, `#:`, `::`), `space:` for the space, or a word for a part that is not a character (`acute:`, `dotless-i:`).
- `fixed-width N` makes a monospace font: the check lists every glyph of another width.

The full specification is in `docs/FORMAT.md` of the hashfont package.

## How to work

If the hashfont MCP server is connected (tools such as `write_glyphs`, `render`, `check_font`), use its tools: they write safely, show you the result as an image and undo with `restore_version`. Otherwise work on the file with the commands below. Setup: `claude mcp add hashfont -- npx -y hashfont mcp` (other agents in `docs/MCP.md`).

1. **Show the person the editor first**, so they can watch and draw alongside you:

   ```
   npx hashfont edit font.txt
   ```

   It opens the browser on the file and keeps both in sync. What you write appears on the sheet within a second; every pixel they draw is written back to the file. **Re-read the file before each edit**: the person may have changed it since.
2. **Edit the file directly.** Change a pixel by changing one character. Edit one glyph at a time, keep its height and the length of its rows, and never reformat glyphs you were not asked to touch.
3. **Check after every change:**

   ```
   npx hashfont check font.txt --json
   ```

   Fix every `error`, then every `warn`; read the `info` lines and fix those that matter for the request. Each problem gives its `line`, its `glyph` and a `message` that says what to do. This is a loop: check, fix, check again, and go on only when it reports no error. The command exits with code 1 while an error remains.
4. **Look at what you drew.** A font that passes the check can still look wrong:

   ```
   npx hashfont render font.txt "nnonoonn HHOHOOHH" -o spacing.png --scale 4
   npx hashfont render font.txt "The quick brown fox" -o words.png --scale 4
   ```

   Open the PNG. Judge the spacing on the test strings first, then on real words.
5. **Export** when the person is happy:

   ```
   npx hashfont build font.txt -o dist
   ```

   This writes TTF, WOFF2, BDF, YAFF, CSS, BMFont (`.fnt` and `.png`) and an Adafruit GFX header (`.h`), the same files the editor exports.
6. **Tell the person what you did**: the glyphs you drew or changed, what the check still reports and why you left it, and where the exported files are.

## Drawing a new font, in this order

Copy this checklist into your reply and tick it as you go:

```
- [ ] Metrics settled and written at the top of the file
- [ ] n o H O drawn, rendered, spacing judged
- [ ] Lowercase
- [ ] Capitals
- [ ] Digits, all one width
- [ ] Punctuation and symbols
- [ ] Marks, then accented letters composed
- [ ] check: no error, warnings explained
- [ ] Rendered and looked at, exported if asked
```

1. **Settle the metrics before drawing anything.** Ask, or choose from the request: the total height, `ascent`, `descent`, `cap-height`, `x-height`, `spacing`. Do not change `ascent` or `descent` later without asking: every glyph depends on them. With no size in the request, use `ascent 9`, `descent 2`, `cap-height 7`, `x-height 5`, `spacing 1` (11 rows, room for accents on capitals) and tell the person.
2. **Draw `n o H O` first.** They set the stem width, the shape of the rounds and the spacing. Render `nnonoonn HHOHOOHH` and fix them before going further.
3. **Lowercase**, from the shapes you already have: `n` gives `m h u r`, `o` gives `c e b d p q`. Then the diagonals `v w x y z k`, then `a g s`, then `i j l t f`.
4. **Capitals**, the same way: `H` gives `I E F L T`, `O` gives `C G Q D`, then `A M N V W X Y Z K`, then `B P R S J U`.
5. **Digits**, all the same width unless asked otherwise, so numbers line up.
6. **Punctuation and symbols**: `. , : ; ! ? ' " - ( ) /` first, then the rest.
7. **Marks and accents** last, as parts that letters are built from (see below).

For a font limited to a few characters, such as digits and a colon for a clock, draw only those, keep `space:`, and say so.

## An example

Request: "make the o of my 11-row font rounder, it looks like a box". Before and after, x-height 5 sitting on row 9:

```
o:                o:
.....             .....
.....             .....
.....             .....
.....             .....
#####             .###.
#...#             #...#
#...#             #...#
#...#             #...#
#####             .###.
.....             .....
.....             .....
```

Then, because the corner style must be the same for every round, cut the same corners in `c e b d p q`, check, render `nnonoonn` and tell the person which glyphs changed.

## Rules that keep a pixel font good

- **One stem width everywhere**, one or two pixels, the same for capitals and lowercase. Thinner joins inside `m` or `w` are fine if they are consistent.
- **One corner style for all rounds**: if `o` cuts its corners by one pixel, so do `c e b d p q O C G`.
- **Capitals sit on the baseline and reach `cap-height`**; lowercase reaches `x-height`; ascenders (`b d h k l`) reach `cap-height` or one row above; descenders (`g j p q y`) use the `descent` rows.
- **Count pixels, not looks.** In a 5 px tall face every pixel is a decision: a diagonal is a staircase of single pixels, and a curve is a corner cut.
- **Keep the counters open.** The inside of `e a s` must stay readable at size 1; if it closes up, make the letter one pixel wider rather than squeeze it.
- **Make look-alikes different**: `I l 1`, `O 0`, `S 5`, `B 8`, `rn m`. A slashed or dotted zero is common in code and HUD fonts.
- **Spacing is part of the glyph.** Most letters have no empty column inside their rows; `spacing` adds the room between them. Use kerning for the few pairs that still look loose, not wider glyphs.

## Accents and composed glyphs

Accented letters are composed, never redrawn. Draw each mark once, as a glyph with a word for a name, at the height where it sits above a lowercase letter:

```
acute:
..#..
.#...
.....
.....
.....
.....
.....

é = e + acute
É = E + acute
ç = c + cedilla
```

A mark drawn above the x-height rises on its own above a taller letter, so capitals need no offset. `up N`, `down N`, `left N` and `right N` move the mark; `up` or `down` sets its height by hand. If a composed glyph is wrong, fix the mark or the offset; do not replace it with a drawn copy.

## Kerning

One line per pair: `kern T o -1` pulls `o` one pixel closer after `T`; a positive number pushes it away. Kern only what a rendered line shows to be wrong, usually pairs with `T V W Y F P` and `.` `,`. Both glyphs of a pair must exist.

Groups kern many pairs in one line. Define a group once, then use its name with `@` on either side:

```
@round = o c e d q
@diag = V W Y
kern T @round -1
kern @diag @round -1
kern T e -2
```

A pair written glyph by glyph wins over its group, so `kern T e -2` is an exception, and `kern T e 0` cancels the group for that pair. Exports get every pair spelled out.

## What the check reports

| Level | Code | What to do |
|---|---|---|
| error | `syntax` | A line the format cannot read. Rows use only `#` and `.`; a glyph starts with its name and a colon |
| error | `duplicate` | The same glyph is drawn twice. Keep one; the later one is used |
| error | `kern-group` | A kern line uses a `@group` that is not defined |
| error | `height` | The glyph has more or fewer rows than `ascent + descent`. Add or remove empty rows |
| error | `width` | Rows of different lengths. Make every row of the glyph the same length |
| error | `component-missing` | A composed glyph uses a part that is not drawn. Draw the part or fix its name |
| error | `component-cycle` | Composed glyphs built from each other (or from themselves) never show. Build them from drawn glyphs |
| warn | `empty` | The glyph has no pixel and will show as a blank |
| warn | `fixed-width` | In a monospace font, glyphs of another width than `fixed-width` |
| warn | `mark-off-grid` | A mark of a composed glyph falls outside the grid (a capital accent with no room above, or a mark wider than a narrow letter) and does not show. Raise `ascent`, lower the mark, or draw the letter by hand |
| warn | `kern-missing` | A kerning pair names a glyph the font does not have |
| warn | `kern-too-many` | More than 10,920 kerning pairs once groups are expanded: the rest is left out |
| warn | `group-missing`, `group-empty` | A kerning group lists a glyph the font does not have, or lists none |
| warn | `space-missing` | No `space:` glyph; words would run together in every export |
| warn | `name-missing`, `license-missing`, `metric-missing` | A setting is missing at the top of the file |
| info | `baseline` | A capital does not sit on the baseline |
| info | `cap-height`, `x-height` | A few letters do not reach the height of the others |
| info | `digits-width` | Digits of different widths; numbers will shift in a column |
| info | `mark-cut` | A mark pushed past the side of its letter is cut. Move it back |
| info | `look-alike` | Two glyphs drawn exactly the same |
| info | `coverage` | Characters still missing to write a language that is almost covered |

## Changing an existing font

- Read the whole file first: its settings, its stem width, its corner style. Match them; a new glyph must look like it was always there.
- To start from a font in another format, convert it:

  ```
  npx hashfont import font.bdf -o font.txt
  npx hashfont import sheet.png --cell 8x8 --first 32 -o font.txt
  ```

  BDF, YAFF and sprite sheets work on the command line; the editor also opens BMFont, TTF, OTF and WOFF pixel fonts.
- Keep the `license` and `author` lines and the license file. A font from the hashfont library gives its exact credit line on its page. Under CC BY-SA a changed version stays under the same license, and an OFL font with a reserved name needs a new `name` once changed.

## Done means

- `npx hashfont check font.txt --json` reports no error, and every warning left is explained to the person.
- You rendered the font and looked at the PNG.
- The person has seen the font in the editor, and the files are exported if they asked for them.
