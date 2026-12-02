<p align="center"><img src="docs/public/banner.png" alt="hashfont: a pixel font editor and an open library of free pixel fonts, each glyph written as # and . in plain text" width="100%"></p>

<p align="center">
  <a href="https://tristanulrich.github.io/hashfont/app/"><b>Open the editor</b></a> ·
  <a href="#the-library">The library</a> ·
  <a href="#use-it-with-an-ai-agent">With an AI agent</a> ·
  <a href="docs/FORMAT.md">The file format</a> ·
  <a href="#command-line">Command line</a>
</p>

hashfont is a free editor and an open library for pixel fonts, the bitmap fonts you see in
games, retro interfaces, terminals and small screens. Draw a font letter by letter in your
browser, or start from one of the free fonts in the library (Spleen, Cozette, Silkscreen,
Jersey and more), make it yours, and download a real font file: TTF, WOFF2, BDF and more.

Every font, yours and the library's, is a plain text file. Each letter is a small block of
`#` and `.` that you can read, change in any editor, review in git, and hand to an AI
agent. The editor and the file stay in sync, so you and your agent can draw the same font
at the same time.

![The Spanish ¿ is missing: copy the ?, flip it, move it down, and ¿Qué tal? appears in the sample. Checks now counts it.](docs/public/demo.gif)

## Why a text file

A glyph in hashfont looks like this, every row of the line written out:

```
a:
......
......
......
......
......
.####.
....##
.#####
##..##
##..##
.#####
......
......
```

So a change to a letter is a change to a few lines, and git shows exactly what happened:

```diff
 a:
 ......
-.####.
-....##
-.#####
+.#####
+##..##
+##..##
 ##..##
 ##..##
 .#####
```

Three things follow from that:

- You can read and fix a font without the editor. Any text editor works.
- A pull request shows which letters changed, row by row. Two people drawing two letters
  never conflict.
- AI agents can draw. Language models edit text well and binary font files badly.
  hashfont gives them a format they can write and a checker that tells them what to fix.
  A renderer lets them look at the result.

## Try it

In your browser, nothing to install:
[tristanulrich.github.io/hashfont](https://tristanulrich.github.io/hashfont/app/). Your
work stays in your browser. It works offline and installs on a phone.

On your computer, linked to a file:

```sh
npx hashfont edit my-font.txt
```

This starts a small local server and opens the editor, synced with `my-font.txt` (created
from the Carreau demo font if it does not exist). Change the file anywhere and the page
updates. Draw in the page and the file is written back. Node 18 or newer, no
dependencies.

<sub>Until the first npm release, use a copy of the repository:
`git clone https://github.com/TristanUlrich/hashfont` then
`node hashfont/cli/hashfont.mjs edit my-font.txt`.</sub>

## See it work

| | |
|---|---|
| ![An AI agent rewrites the k in the file while the editor redraws it](docs/public/demo-agent.gif) | ![Drawing with a finger on a phone](docs/public/demo-phone.gif) |
| **Your agent edits the file, the editor follows.** The terminal on the left is the agent; on the right, the page redraws the k row by row. | **On a phone.** Tap pixels, the sample updates below. |
| ![Starting a new 3 by 5 font from a preset and drawing an A](docs/public/demo-new-font.gif) | ![Moving the dot of the i one row up with the selection tool](docs/public/demo-select.gif) |
| **A new font from a preset.** Seven grids, from 3 by 5 to 32 px tall. | **Select and move.** Give the i's dot one more row of air. |

![Switching between the spacing, kerning, pangram and figures samples](docs/public/demo-samples.gif)

## Use it with an AI agent

Open the editor, then ask your agent (Claude Code, Codex, Cursor…) for what you want:

```
Draw a 7 px tall pixel font for a space game, capitals and figures only,
in fonts/hud.txt. Run hashfont check after each change and fix what it reports.
```

You watch the letters appear in the editor while the agent writes them, and you correct a
pixel yourself whenever you like. The agent sees your changes the next time it reads the
file.

Three commands make the loop work:

```sh
npx hashfont check  hud.txt --json            # what is wrong, with line numbers
npx hashfont render hud.txt "HELLO" -o a.png  # look at the result
npx hashfont build  hud.txt -o dist           # export the font files
```

`check --json` is written for agents. Each problem says where it is and what to do, for example:

```json
{
  "level": "error",
  "code": "width",
  "line": 212,
  "glyph": "g",
  "message": "g has rows of different widths. Every row of a glyph must have the same length."
}
```

The command exits with an error code while errors remain, so it also works in CI. For
agents that support skills, [`skill/SKILL.md`](skill/SKILL.md) teaches the format and the
rules of a good pixel font.

## The library

hashfont comes with an open library of pixel fonts written in the same format: 426 fonts in
148 families today, from 5 to 43 pixels tall, 755,014 glyphs in all. Terminal faces (Spleen,
Limes, UW ttyp0, Leggie, Cozette, Gohufont, the X11 Fixed and Clean), 221 fonts from
old IBM and compatible PCs, game and display faces (PICO-8, Jersey, Retro Pixel, Monocraft, Coin
Slot, Monogram, Silkscreen), blackletter (Jacquard), and fonts that write Japanese, Chinese
and Korean (Ark Pixel, Fusion Pixel, Galmuri, Misaki, Moja), up to GNU Unifont and its
55,530 glyphs. Every one may be used, changed and shared, including in products you sell,
under its own license (OFL, MIT, BSD, CC BY, CC BY-SA, CC0, public domain or another
permissive license, each kept in the font's folder).

![Type a sentence and every font shows it; filter the terminal faces, open Spleen, pick a size and a glyph, then open it in the editor.](docs/public/demo-library.gif)

Scroll below the editor to reach it. Type your own text to preview every font at once,
filter by style, height, writing system or width, and open a font's page to see all its
glyphs (each one also as text), its measures, the languages it covers and the attribution
to copy. Then open it in the editor to make your version, or download it as TTF, WOFF2, BDF
or text. Each font has its own address, like `#font/spleen-8x16`, to share.

Each font lives in its own folder in
[hashfont-library](https://github.com/TristanUlrich/hashfont-library) with its original
license, its source and the date it was converted. To add yours, send a pull request: the
library checks the file and builds it like the others.

## The editor

![The editor: glyph list, the sheet where each cell is a pixel, and the inspector with the glyph's source](docs/public/screenshot.png)

**Draw**
- A sheet where each cell is a pixel, with spreadsheet addresses (B7) and a formula bar:
  type a row like `##..##` and press Enter.
- Pen, eraser, line, box, fill, select and move, and mirror drawing for symmetric letters.
  Right click erases. Painting past the edge widens the letter.
- Zoom and pan like a design tool. Undo everything. Every tool has a one-key shortcut.

**Review**
- Changes are marked on the sheet: added pixels in blue, removed ones in orange.
- The inspector shows each letter's source as code, editable, and the change as git will
  record it. Save named versions and compare with any of them.

**Test**
- Sample text that follows the letter you are drawing: real words that contain it, then the
  classic spacing test (`nnann ooaoo`). Spacing, kerning, pangram and figure samples, or
  your own text.
- Every sample at every sharp size, from 1x to 4x.
- Checks: uneven rows, empty letters, broken accents, missing characters for English,
  French, German, Spanish and Portuguese.

**Learn**
- A guide inside the tool: what a glyph is, the lines of a font, rules of a good pixel
  font, readability at small sizes, using your font on a website or in a game.

![Changes, Checks and Learn in the inspector](docs/public/panels.png)

## Export

| Format | Use it for |
|---|---|
| WOFF2 | Websites |
| TTF | Computers, apps, game engines |
| BDF | Terminals, X11, microcontrollers and small screens |
| YAFF | [monobit](https://github.com/robhagemans/monobit), which converts to about sixty bitmap formats |
| PNG + JSON | A sprite sheet and the position of every letter, for custom game text |
| CSS | `@font-face`, ready to paste |

Font files are written byte by byte, without a library. Each connected group of pixels
becomes one outline, so no hairlines appear between pixels, and the font is sharp at every
whole multiple of its height.

![Every size and every export, with the real size of each file](docs/public/specimen.png)

## On a phone

<img src="docs/public/mobile.png" alt="hashfont on a phone" width="300" align="right">

The whole editor works on a phone: draw with a finger, two fingers to zoom and pan,
letters as tabs at the bottom like the sheets of a spreadsheet. Add it to your home screen
and it works without a connection.

<br clear="right">

## The format

One file per font. Settings at the top, then one block per letter, then compositions and
kerning:

```
name        Carreau
ascent      11     // rows above the baseline
descent     2      // rows below
spacing     2      // empty columns after each letter

é = e + acute      // accents are composed, drawn once
kern T o -1        // pull o one pixel closer after T
```

The full description is in [docs/FORMAT.md](docs/FORMAT.md). The setting names follow
[YAFF](https://github.com/robhagemans/monobit/blob/master/YAFF.md), the closest open text
format for bitmap fonts.

## Command line

```
hashfont edit   font.txt                   open the editor, live-synced with the file
hashfont check  font.txt [--json]          list problems with line numbers
hashfont render font.txt "Text" [-o a.png] [--scale 4]
hashfont build  font.txt [-o dist]         write TTF, WOFF2, BDF, YAFF and CSS
hashfont import font.bdf  [-o font.txt]    convert a BDF or YAFF font
hashfont import sheet.png --cell 8x8 [--first 32 | --chars "..."] [--width 4]
                                           convert a sprite sheet, glyphs in a grid of cells
```

To bring in a font you already have, open it in the editor (File, Open, or drop it on the
page) or use `import`. BDF and YAFF are read as they are. A sprite sheet, the PNG image of
glyphs in equal cells that game engines use, needs the size of one cell; the editor shows the
grid over the image and a sentence written with the result while you set it. The size of a
pixel and the background color are found on their own.

`edit` listens on 127.0.0.1 only. Each run gets a random key that only the page it opens
knows, so no other website can read or change your file.

## How it compares

| | hashfont | BitFontMaker2 | Bits'N'Picas | monobit |
|---|---|---|---|---|
| Runs in the browser | yes | yes | no, desktop | no, command line |
| Source you can read and diff | yes | no | no | yes, YAFF |
| Made to work with AI agents | yes | no | no | no |
| Open source | yes | no | yes | yes |
| TTF and WOFF2 export | yes | through other tools | TTF | bitmap only |

If you need to convert between dozens of bitmap formats, monobit is the tool. hashfont
exports YAFF so the two work together.

## Questions

**Is it free?** Yes. The code is MIT. Fonts you make are yours, under the license you
choose in the Font tab.

**Where is my work saved?** In the browser version, in your browser's storage on your
device. With `hashfont edit`, in your file. Nothing is sent anywhere. There is no account
and no server.

**Can I open an existing font?** You can open any hashfont `.txt` file, trace an image
into a letter, or start from a preset (3 by 5 up to 32 px). Importing TTF and BDF files is
on the roadmap.

**Does it do color or vector fonts?** No. It only makes one-color pixel fonts.

## Roadmap

- Import BDF, YAFF and pixel TTF fonts, and slice a sprite sheet into letters
- Visual kerning and a clickable history
- A GitHub Action that posts a before/after image of changed letters on pull requests
- More demo fonts, from tiny 3 by 5 to detailed 16 px

## Contributing

Issues and pull requests are welcome. The code has no dependencies and no build step:
open `app/index.html` through any static server, or run `node cli/hashfont.mjs edit`.
See [CONTRIBUTING.md](CONTRIBUTING.md), and [AGENTS.md](AGENTS.md) if you work with an AI agent.

## License

Code under the [MIT license](LICENSE). Carreau, the demo font, under the
[SIL Open Font License 1.1](fonts/OFL.txt). The interface fonts Ronzino and Necto Mono are
by Collletttivo, under the SIL Open Font License 1.1 (`app/polices/licences/`). See
[NOTICE](NOTICE).

Made by Tristan Ulrich.
