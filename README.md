<p align="center"><img src="docs/public/banner.png" alt="hashfont: a pixel font editor and an open library of free pixel fonts, each glyph written as # and . in plain text" width="100%"></p>

<p align="center">
  <a href="https://tristanulrich.github.io/hashfont/app/"><b>Open the editor</b></a> ·
  <a href="https://tristanulrich.github.io/hashfont/app/#library"><b>Browse 508 fonts</b></a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="#work-with-an-ai-agent">AI agents</a> ·
  <a href="docs/FORMAT.md">File format</a>
</p>

<p align="center">
  <a href="https://github.com/TristanUlrich/hashfont/actions/workflows/check.yml"><img src="https://github.com/TristanUlrich/hashfont/actions/workflows/check.yml/badge.svg" alt="check"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-17181c" alt="MIT license"></a>
  <a href="https://www.npmjs.com/package/hashfont"><img src="https://img.shields.io/npm/v/hashfont?color=17181c&label=npm" alt="npm version"></a>
  <img src="https://img.shields.io/badge/dependencies-0-17181c" alt="no dependencies">
</p>

**hashfont** is a free, open source pixel font editor that runs in your browser, with an open
library of 508 free pixel fonts. Draw a font letter by letter, or start from Spleen, Jacquard,
Ark Pixel or PICO-8, change it, and download it for any target: TTF and WOFF2, BMFont for Godot, Phaser and LÖVE, a header
for Arduino screens, BDF and more.

Every font is a plain text file where each glyph is a block of `#` and `.`. You can read it,
review it in git, and let an AI agent edit it while the editor redraws it live. It is made for
game developers, people who build terminals, embedded screens and retro interfaces, type
designers who like pixels, and anyone who wants a font that is truly theirs.

![Retouching the g of Jacquard, a blackletter font: two pixels added, the sample sentence and the change as git records it update at once](docs/public/demo.gif)

**Contents:** [See it work](#see-it-work) · [Why a text file](#why-a-text-file) ·
[Quick start](#quick-start) · [The library](#the-library) · [AI agents](#work-with-an-ai-agent) ·
[The editor](#the-editor) · [Import](#bring-a-font-in) · [Export](#export) ·
[Use your font](#use-your-font) · [Command line](#command-line) · [How it works](#how-it-works) ·
[Limits](#known-limits) · [Compare](#how-it-compares) · [Questions](#questions)

## See it work

**Your agent edits the file, the editor follows.** The agent adds the slash of a zero to
Limes, pixel by pixel, in the text file. The page redraws it within a second; new pixels are
outlined in blue.

<img src="docs/public/demo-agent.gif" alt="An AI agent rewrites the 0 of Limes into a slashed zero; the editor redraws each pixel as the file changes" width="100%">

**508 fonts, sorted by how they look.** Type once and every font shows it. Filter by weight,
width, height or writing system, ask for the look-alikes of a font, then open the one you like.

<img src="docs/public/demo-library.gif" alt="Typing a sentence previews it in every font, then filtering by weight, showing the look-alikes of Spleen, opening its page and searching a glyph" width="100%">

**Bring in a font drawn as an image.** Give the size of one cell; the grid is drawn over the
image and a sentence is written with the result while you adjust it.

<img src="docs/public/demo-import.gif" alt="Importing the PICO-8 sprite sheet: the grid is shown over the image and the sample becomes readable once the offset is right" width="100%">

**Every glyph, as pixels and as text.** Each font has a page with its full glyph map. Pick a
glyph, or search for it, and see it large next to its source.

<img src="docs/public/font-page-glyphs.png" alt="The page of Ark Pixel 12: a map of 23,893 glyphs, with the Chinese character 像 shown large and as text" width="100%">

**Any script, light or dark.** Galmuri draws Korean and Japanese; the editor follows your
system theme or the one you pick in View.

<img src="docs/public/editor-dark.png" alt="The editor in dark theme with Galmuri, a Korean font, on the glyph 한" width="100%">

**On a phone.** The whole tool works there: draw with a finger, two fingers to zoom, and it
installs and runs offline.

<p align="center"><img src="docs/public/phones.png" alt="Three phones: drawing the a of Limes, the library, and the page of PICO-8" width="100%"></p>

## Why a text file

Here is the `a` of Limes, as it is written in the file and as it is drawn:

<table>
<tr>
<td valign="top">

```
a:
........
........
........
........
........
..####..
......#.
..#####.
.#....#.
.#....#.
.#....#.
..#####.
........
........
........
........
```

</td>
<td valign="top"><img src="docs/public/glyph-a.png" alt="The same a, drawn on its grid, with the x-height and the baseline" width="165"></td>
<td valign="top">

Give it a tail, and git shows exactly what changed, two rows:

```diff
 .#....#.
 .#....#.
-..#####.
-........
+..######
+.......#
 ........
```

</td>
<td valign="top"><img src="docs/public/glyph-a-diff.png" alt="The a with its tail: the two new pixels outlined in blue" width="165"></td>
</tr>
</table>

That small fact changes how fonts can be made:

- **Anyone can read and fix a font**, in any text editor, without opening a font tool.
- **Reviews show letters, not bytes.** A pull request says which glyphs changed, row by row,
  and two people drawing two letters never conflict.
- **AI agents can draw.** Language models edit text well and binary font files badly.
  hashfont gives them a format they can write, a checker that tells them what to fix, and a
  renderer to look at the result.

## Quick start

**In the browser,** nothing to install:
[tristanulrich.github.io/hashfont](https://tristanulrich.github.io/hashfont/app/). Your work
stays on your device, in your browser. It works offline and installs on a phone.

**On your computer, linked to a file:**

```sh
npx hashfont edit my-font.txt
```

This starts a small local server and opens the editor, synced with `my-font.txt` (created
from the Carreau demo font if it does not exist). Change the file anywhere and the page
updates; draw in the page and the file is written back. Node 18 or newer, no dependencies.

To keep the `hashfont` command, install it once with `npm install -g hashfont`.

## The library

508 free pixel fonts in 172 families, from 5 to 64 pixels tall, 1,332,242 glyphs in all,
gathered in [hashfont-library](https://github.com/TristanUlrich/hashfont-library):

| Kind | Fonts |
|---|---|
| Terminal and code | Spleen, Limes, UW ttyp0, Leggie, Cozette, Gohufont, Curie, Proggy, the X11 Fixed and Clean |
| Game and display | PICO-8, Jersey, Retro Pixel, Monocraft, Coin Slot, Monogram, Silkscreen, Tiny5, Matrix, NegaTape |
| Blackletter | Jacquard, Jacquarda Bastarda |
| Old PCs | 221 fonts of IBM and compatible machines, from VileR's Ultimate Oldschool PC Font Pack |
| Japanese | Shinonome, M+ Bitmap, k8x12, Misaki, MaruMinya, Kiosk, Tessera |
| Chinese | Ark Pixel, Fusion Pixel, Abacus 11, GB Song and Fangsong |
| Korean | Galmuri, Baekmuk (Batang, Dotum, Gulim, Headline), Moeum, Moja |
| Every script | GNU Unifont and its 55,530 glyphs, Efont Unicode (Thai, Lao, Devanagari, Hebrew and CJK in one font), Fairfax, ClearlyU, Unscii, Newspaper Arabic |

<img src="docs/public/library-grid.png" alt="The library in grid view, filtered on bold fonts" width="100%">

<img src="docs/public/font-page.png" alt="The page of Ark Pixel: sizes, a sample in Latin, Chinese and Japanese, and the waterfall from 1x to 4x" width="100%">

**Find a font.** Type your own text to preview every font at once. Filter by style, height,
writing system, spacing, and by look: **weight** and **width** are measured on the pixels of
each font, not guessed from its name. Sort from lightest to boldest or narrowest to widest,
or ask for the **look-alikes** of a font, found by comparing the shapes of its letters. Star the
fonts you like; the page address keeps your filters, so a search can be shared.

**Use it.** Each font has its own page and address (for example `#font/spleen-8x16`): every
glyph, its measures, the languages it covers, its license and the credit line to copy. Open it
in the editor to make your version, or download TTF, WOFF2, BDF or the text source; a family
with several sizes downloads as one `.zip`. Pick two to four fonts and **compare** them on the
same line of your text, with their heights, weights and licenses side by side.

The library also has a plain [website](https://tristanulrich.github.io/hashfont-library/)
with one page per family, so search engines can find each font and a link to it shows its
specimen when shared.

**Trust it.** Every license was read at its source; each font keeps its license file, its
author and a link to the original. All of them may be used in work you sell (several licenses forbid selling a font on its own). Fonts with
an OFL Reserved Font Name were renamed as that license asks (Terminus became Limes, Neo Dunggeunmo
became Moeum). Old X11 fonts numbered in Japanese, Chinese and Korean encodings were renumbered
in Unicode, so they type like any other font.

**Add yours.** Send a pull request with your `.txt` file, a short `font.json` and its license.
Every font is checked automatically on each change, and a pull request may only touch those
three files: the library is served from the same site as the editor, so nothing else gets in.

## Work with an AI agent

Open the editor on a file, then ask your agent (Claude Code, Codex, Cursor...) for what you want:

```
Draw a 7 px tall pixel font for a space game, capitals and figures only,
in fonts/hud.txt. Run hashfont check after each change and fix what it reports.
```

You watch the letters appear while the agent writes them, and you correct a pixel yourself
whenever you like. The agent sees your changes the next time it reads the file.

Three commands close the loop:

```sh
hashfont check  hud.txt --json             # what is wrong, with line numbers
hashfont render hud.txt "HELLO" -o a.png   # look at the result
hashfont build  hud.txt -o dist            # write the font files
```

`check --json` is written for agents. Each problem says where it is and what to do:

```json
{
  "level": "error",
  "code": "width",
  "line": 212,
  "glyph": "g",
  "message": "g has rows of different widths. Every row of a glyph must have the same length."
}
```

The command exits with an error while errors remain, so it also works in CI. For agents that
support skills, [`skill/SKILL.md`](skill/SKILL.md) teaches the format and the rules of a good
pixel font. The library is plain text too: an agent can read
[`index.json`](https://github.com/TristanUlrich/hashfont-library/blob/main/index.json), pick
a font that fits a brief and start from it.

## The editor

<img src="docs/public/editor.png" alt="The editor: the glyph list on the left, the sheet where each cell is a pixel, the sample sentence below, and the change as git records it on the right" width="100%">

| | |
|---|---|
| **Draw** | A sheet where each cell is a pixel, with spreadsheet addresses (C18) and a formula bar: type a row like `##..##` and press Enter. Pen, eraser, line, box, fill, select and move, mirror drawing. Right click erases; painting past the edge widens the glyph. Zoom and pan like a design tool, one-key shortcuts for every tool. |
| **Review** | Added pixels in blue and removed ones in orange, on the sheet and in the diff. Each glyph's source is editable as text. Accept the changes or revert one glyph, and save named versions. |
| **Test** | A sample sentence that follows the glyph you draw (real words that contain it), the spacing test `nnann ooaoo`, kerning pairs, a pangram, figures, accents, look-alikes (Il1, O0), or your own text, at every sharp size from 1x to 4x. Click between two letters to kern them, one pixel at a time. |
| **Check** | Uneven rows, empty glyphs, broken accents, and the characters missing for English, French, German, Spanish and Portuguese. Click a missing character to create it. Set a fixed width and every glyph of another width is listed, with a guide on the sheet. Which targets the font fits: PICO-8, TIC-80, Game Boy, Adafruit GFX, Minecraft, Playdate, TI-84. |
| **Learn** | A guide inside the tool: what a glyph is, the lines of a font, spacing, readability at small sizes, using your font on a website or in a game. |

## Bring a font in

Open a file in the editor (File, Open, or drop it on the page), or use the command line:

- **BDF and YAFF**, the classic bitmap formats, are read as they are.
- **A sprite sheet**, the PNG of glyphs in equal cells that game engines use: give the size of
  one cell. The size of a pixel and the background color are found on their own.
- **A TTF drawn on a pixel grid**: `tools/ttf2hashfont.py` in the library finds the grid,
  including grids shifted by part of a pixel, and samples each square.

**Merge two fonts**: File, Merge a font adds the glyphs another font of the same height has and
yours lacks. Nothing of yours is replaced, and a note in the file keeps the source, its author
and its license.

## Export

Draw a font once, then take it to every engine and every screen.

| Format | Use it for |
|---|---|
| WOFF2 | Websites (compressed with Brotli from the command line) |
| TTF | Computers, apps, Unity, GameMaker, any program that installs fonts |
| BMFont (.fnt, .xml + PNG) | Godot, Phaser, LÖVE, libGDX, MonoGame, Defold, Cocos |
| Arduino (.h) | The Adafruit GFX library: SSD1306, SH1106, ST7735, ST7789, ILI9341 screens on Arduino and ESP32, accents up to U+00FF with `hashfontPrint` |
| Minecraft | A resource pack for Java Edition: the font replaces the game's default font |
| Playdate | A `.fnt` and its glyph table PNG, for the Playdate SDK |
| TI-84 Plus CE | A Windows `.FNT` for convfont and FontLibC |
| BDF | Terminals, X11, U8g2, ESPHome |
| YAFF | [monobit](https://github.com/robhagemans/monobit), which converts to about sixty bitmap formats |
| PNG + JSON | A sprite sheet and the position of every glyph, for custom game text |
| CSS | `@font-face`, ready to paste |

Or all of them at once, in one `.zip`. Choose which characters go in (all, ASCII, Latin-1 or
your own list, like `0123456789:` for a clock) and every file shrinks to match: a small screen
has little memory. Each connected group of pixels becomes a single outline, so no hairline
appears between pixels.

## Use your font

A pixel font is sharp only at **whole multiples of its height**: a 16 px font at 16, 32 or 48 px,
never at 20. Pick the size that way and turn off smoothing. The editor's Export panel shows the
exact lines for each target, with your file names and sizes filled in.

**Godot 4.** Put the `.fnt` and its PNG in the project, set Project Settings > Rendering >
Textures > Canvas Textures > Default Texture Filter to Nearest, and pick the `.fnt` as the Label's font.
With the TTF instead, open its Import tab and turn off Antialiasing and Subpixel Positioning,
or the edges blur.

**Phaser.**

```js
this.load.bitmapFont('limes', 'limes-16_0.png', 'limes-16.xml');
this.add.bitmapText(8, 8, 'limes', 'Hello', 16);
```

**LÖVE.**

```lua
love.graphics.setDefaultFilter("nearest", "nearest")
local font = love.graphics.newFont("limes-16.fnt")
```

**Arduino and ESP32** (Adafruit GFX):

```cpp
#include "limes-16.h"
display.setFont(&Limes16);
display.setCursor(0, 12);   // the cursor is the baseline
display.print("Hello");
hashfontPrint(display, "Café");   // accents up to U+00FF
```

**U8g2** converts the BDF with its `bdfconv` tool; **ESPHome** reads the BDF directly;
**LVGL** converts the TTF with `npx lv_font_conv --font limes-16.ttf --size 16 --bpp 1 --format lvgl`.

**On a website**, the CSS export is ready to paste:

```css
@font-face {
  font-family: "Limes";
  src: url("limes-16.woff2") format("woff2");
  font-display: swap;
}
.limes { font-family: "Limes", monospace; font-size: 32px; -webkit-font-smoothing: none; }
```

Every one of these was checked by drawing text back from the exported files, and the BMFont
export by loading it in Phaser 3.80. More targets and details: [docs/ENGINES.md](docs/ENGINES.md).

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

## The format

One file per font. Settings at the top, then one block per glyph, then compositions and
kerning:

```
name        Carreau
ascent      11     // rows above the baseline
descent     2      // rows below
spacing     2      // empty columns after each glyph

é = e + acute      // accents are composed, drawn once
kern T o -1        // pull o one pixel closer after T
```

The full description is in [docs/FORMAT.md](docs/FORMAT.md). Setting names follow
[YAFF](https://github.com/robhagemans/monobit/blob/master/YAFF.md), the closest open text
format for bitmap fonts.

## How it works

- **No dependencies, no build step.** The editor is plain JavaScript modules served as
  static files; the command line needs only Node 18.
- **Font files written by hand.** TTF tables (glyf, cmap, hmtx, kern...) are written byte by
  byte; outlines are traced around each island of pixels. WOFF2 wraps the same tables.
- **Live sync, locked down.** `hashfont edit` listens on 127.0.0.1 only, checks the Host and
  Origin of every request, and gives each run a random key that only the page it opens knows,
  so no other website can read or change your file.
- **Nothing leaves your device.** Your work is kept in the browser's storage; fonts larger
  than what it holds (Chinese, Korean, Unifont) go to its database (IndexedDB). There is no
  account and no server.
- **Fast on big fonts.** The glyph list draws only what is on screen and exports are computed
  when you need them: Galmuri 14 and its 19,034 glyphs open in about a second and a half.
- **Checked on every change.** Each push builds every format and validates the TTF and
  WOFF2 files with fontTools; in the library, every font passes `hashfont check`.

## Known limits

- WOFF2 files are valid but not compressed yet: they are about the size of the TTF.
- Kerning is written in the TrueType `kern` table, which browsers and most engines read; some
  software reads only `GPOS`.
- One-color fonts only: no color, no vector outlines other than the pixel squares.
- Fonts above 5 MB of text (Chinese, Korean, Unifont) take a second or two to open.

## How it compares

| | hashfont | BitFontMaker2 | Bits'N'Picas | monobit |
|---|---|---|---|---|
| Runs in the browser | yes | yes | no, desktop | no, command line |
| Source you can read and diff | yes | no | no | yes, YAFF |
| Made to work with AI agents | yes | no | no | no |
| Library of free fonts to start from | 508 fonts | no | no | no |
| Open source | yes | no | yes | yes |
| TTF and WOFF2 export | yes | through other tools | TTF | bitmap only |

If you need to convert between dozens of bitmap formats, monobit is the tool. hashfont
exports YAFF so the two work together.

## Questions

**Is it free?** Yes. The code is MIT. Fonts you make are yours, under the license you choose
in the Font tab. Fonts from the library keep their own license.

**Where is my work saved?** In the browser version, on your device. With `hashfont edit`, in
your file. Nothing is sent anywhere.

**Can I open an existing font?** Yes: hashfont `.txt` files, BDF, YAFF, PNG sprite sheets,
BMFont (`.fnt` or `.xml` with its PNG pages) and pixel fonts as TTF, OTF or WOFF, all in the
editor. Or start from any of the 508 fonts.

**Can I use a library font in a commercial game?** Yes, every one allows it. Keep the license
file and the credit line shown on the font's page; fonts under CC BY-SA stay under that
license when you change them.

**Does it do color or vector fonts?** No. It makes one-color pixel fonts.

## Roadmap

- Compressed WOFF2, and kerning in the GPOS table for software that ignores `kern`
- Kerning by dragging
- A GitHub Action that posts a before/after image of the changed glyphs on pull requests
- The odd sizes of UW ttyp0, and more fonts in the library

## Contributing

Issues and pull requests are welcome. The code has no dependencies and no build step: open
`app/index.html` through any static server, or run `node cli/hashfont.mjs edit`.
See [CONTRIBUTING.md](CONTRIBUTING.md), and [AGENTS.md](AGENTS.md) if you work with an AI
agent. To add a font, see the [library](https://github.com/TristanUlrich/hashfont-library#add-your-font).

## Credits

The fonts of the library are the work of their authors, from Frederic Cambus (Spleen) and
TakWolf (Ark Pixel, Fusion Pixel) to VileR (the Oldschool PC Font Pack) and the Unifont
contributors: see every name in the
[library's thanks](https://github.com/TristanUlrich/hashfont-library#thanks). The text format
borrows its setting names from [YAFF](https://github.com/robhagemans/monobit/blob/master/YAFF.md)
by Rob Hagemans.

## License

Code under the [MIT license](LICENSE). Carreau, the demo font, under the
[SIL Open Font License 1.1](fonts/OFL.txt). The interface fonts Ronzino and Necto Mono are
by Collletttivo, under the SIL Open Font License 1.1 (`app/polices/licences/`). See
[NOTICE](NOTICE).

Made by Tristan Ulrich.
