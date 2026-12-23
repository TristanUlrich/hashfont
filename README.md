<p align="center"><img src="docs/public/banner.png" alt="hashfont: pixel font editor and 581 free fonts, with the names of the library fonts in the background" width="100%"></p>

<p align="center">
  <a href="https://tristanulrich.github.io/hashfont/app/"><b>Open the editor</b></a> ·
  <a href="https://tristanulrich.github.io/hashfont/app/#library"><b>Browse 581 fonts</b></a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="#work-with-an-ai-agent">AI agents</a> ·
  <a href="docs/FORMAT.md">File format</a>
</p>

<p align="center">
  <a href="https://github.com/TristanUlrich/hashfont/actions/workflows/check.yml"><img src="https://github.com/TristanUlrich/hashfont/actions/workflows/check.yml/badge.svg" alt="check"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT%20%2B%20OFL-17181c" alt="MIT license for the code, OFL for the Carreau font"></a>
  <a href="https://www.npmjs.com/package/hashfont"><img src="https://img.shields.io/npm/v/hashfont?color=17181c&label=npm" alt="npm version"></a>
  <img src="https://img.shields.io/badge/dependencies-0-17181c" alt="no dependencies">
</p>

**hashfont** is a free, open source pixel font editor that runs in the browser, with a library
of 581 free pixel fonts. Draw a font letter by letter, or start from Spleen, Jacquard, Ark
Pixel or PICO-8 and change it. Then export TTF, WOFF2, BMFont (for Godot, Phaser and LÖVE),
a header for Arduino screens, a Minecraft resource pack, a Playdate font, BDF and more.

Every font is a text file where each glyph is a block of `#` and `.`, one line per row of
pixels, so a change in git looks like the glyph itself (BDF and YAFF are text too, but not
drawn this way). You can read it, review it in git, and let an AI agent edit it while the editor redraws it live, with the file alone or
through the MCP server. I made it for game
developers, people who build terminals and embedded screens, and type designers who like
pixels.

![Two pixels added to the a of Carreau and one removed: the sample sentence and the change as git records it update at once, then the glyph before and after](docs/public/demo.gif)

**Contents:** [See it work](#see-it-work) · [Why a text file](#why-a-text-file) ·
[Quick start](#quick-start) · [The library](#the-library) · [AI agents](#work-with-an-ai-agent) ·
[The editor](#the-editor) · [Import](#bring-a-font-in) · [Export](#export) ·
[Use your font](#use-your-font) · [Command line](#command-line) · [How it works](#how-it-works) ·
[Limits](#known-limits) · [Compare](#how-it-compares) · [Questions](#questions)

## See it work

An agent adds a star to Limes for a game's lives counter, row by row, in the text file. The
page redraws it within a second, and the agent checks the font before it stops.

<img src="docs/public/demo-agent.gif" alt="An AI agent draws a star in Limes 16 row by row in a terminal; the editor next to it redraws the glyph each time the file changes" width="100%">

Type a sentence once and all 581 fonts show it. Filter by weight, width, height or writing
system, ask for the look-alikes of a font, then open the one you like.

<img src="docs/public/demo-library.gif" alt="Typing GAME OVER 1UP previews it in every font of the library, then searching Jacquard and opening it in the editor" width="100%">

Drop a BDF on the editor and it becomes a text file you can draw in: here Jacquard 12 and its
329 glyphs. A font drawn as an image works too, once you give the size of one cell.

<img src="docs/public/demo-import.gif" alt="A file named jacquard-12.bdf is dropped on the editor: its letters appear in the left column, then a sentence is typed with it" width="100%">

Each font has a page with its full glyph map. Pick or search a glyph and see it large next to
its source.

<img src="docs/public/font-page-glyphs.png" alt="The page of Ark Pixel 12: a map of 23,893 glyphs, with the Chinese character 像 shown large and as text" width="100%">

Galmuri draws Korean and Japanese here. The editor opens in the light theme; pick dark, or
follow your system, in View.

<img src="docs/public/editor-dark.png" alt="The editor in dark theme with Galmuri, a Korean font, on the glyph 한" width="100%">

The whole tool works on a phone: draw with a finger, zoom with two, install it and use it
offline.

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

Three things follow from that:

- Anyone can read and fix a font in a text editor, with no font tool.
- A pull request shows which glyphs changed, row by row. Two people drawing two letters never
  conflict.
- Language models edit text well and binary font files badly. hashfont gives them a format
  they can write, a checker that says what to fix, and a renderer to look at the result.

## Quick start

In the browser, with nothing to install:
[tristanulrich.github.io/hashfont](https://tristanulrich.github.io/hashfont/app/). Your work
stays in your browser, on your device. It works offline and installs on a phone.

On your computer, linked to a file:

```sh
npx hashfont edit my-font.txt
```

This starts a small local server and opens the editor, synced with `my-font.txt` (created
from the Carreau demo font if it does not exist). Change the file anywhere and the page
updates. Draw in the page and the file is written back. It needs Node 18 or newer and has no
dependencies. To keep the `hashfont` command, run `npm install -g hashfont`.

## The library

581 free pixel fonts in 229 families, from 4 to 64 pixels tall, 1,443,139 glyphs in all,
gathered in [hashfont-library](https://github.com/TristanUlrich/hashfont-library):

| Kind | Fonts |
|---|---|
| Terminal and code | Spleen, Limes, UW ttyp0, Leggie, Cozette, Gohufont, Curie, Proggy, the X11 Fixed and Clean |
| Game and display | PICO-8, Jersey, Retro Pixel, Monocraft, Coin Slot, Monogram, m5x7, Silkscreen, Tiny5, Thaleah Fat, the Kenney fonts and the 26 fonts of the Not Jam pack |
| Blackletter | Jacquard, Jacquarda Bastarda |
| Old PCs | 221 fonts of IBM and compatible machines, from VileR's Ultimate Oldschool PC Font Pack |
| Japanese | Shinonome, M+ Bitmap, k8x12, Misaki, MaruMinya, Kiosk, Tessera, Ayu, Kappa 20, Marumoji |
| Chinese | Ark Pixel, Fusion Pixel, Abacus 11, GB Song and Fangsong |
| Korean | Galmuri, Baekmuk (Batang, Dotum, Gulim, Headline), Moeum, Moja |
| Arabic | Pixel AE, Arabixel, Plain Pixel, Seven Fifteen, Newspaper Arabic |
| Every script | GNU Unifont and its 55,530 glyphs, Efont Unicode (Thai, Lao, Devanagari, Hebrew and CJK in one font), Fairfax, ClearlyU, Unscii, Newspaper Arabic |

<img src="docs/public/library-grid.png" alt="The library in grid view, filtered on bold fonts" width="100%">

<img src="docs/public/font-page.png" alt="The page of Ark Pixel: sizes, a sample in Latin, Chinese and Japanese, and the waterfall from 1x to 4x" width="100%">

Type your own text to preview every font at once. Filter by style, height, writing system,
spacing and look. Weight and width are measured on the pixels of each font, not guessed from
its name, so you can sort from lightest to boldest or narrowest to widest. You can also ask
for the look-alikes of a font, found by comparing the shapes of its letters. Star the fonts
you like. The page address keeps your filters, so a search can be shared.

Each font has its own page and address (for example `#font/spleen-8x16`) with every glyph,
its measures, the languages it covers, its license and the credit line to copy. Open it in the
editor to make your version, or download TTF, WOFF2, BDF or the text source. A family with
several sizes downloads as one `.zip`. Pick two to four fonts to compare them on the same line
of your text, with their heights, weights and licenses side by side.

The library also has a plain [website](https://tristanulrich.github.io/hashfont-library/)
with one page per family, so search engines can find each font and a shared link shows its
specimen.

Every license was read at its source. Each font keeps its license file, its author and a link
to the original, and all of them may be used in work you sell (several licenses forbid selling
a font on its own). Fonts with an OFL Reserved Font Name were renamed as that license asks:
Terminus became Limes, Neo Dunggeunmo became Moeum. Old X11 fonts numbered in Japanese,
Chinese and Korean encodings were renumbered in Unicode, so they type like any other font.

To add yours, send a pull request with your `.txt` file, a short `font.json` and its license.
Every font is checked automatically on each change, and a pull request may only touch those
three files: the library is served from the same site as the editor, so nothing else gets in.

## Work with an AI agent

hashfont has an [MCP server](docs/MCP.md), so your agent gets real tools for fonts: draw, render
what it drew, check, compare, export. In Claude Code:

```sh
claude mcp add hashfont -- npx -y hashfont mcp
```

[docs/MCP.md](docs/MCP.md) has the setup for Cursor, VS Code, Claude Desktop and Codex, and the
list of tools. Without it, any agent can still work on the text file with the commands below.

Open the editor on a file, then ask your agent (Claude Code, Codex, Cursor...) for what you want:

```
Draw a 7 px tall pixel font for a space game, capitals and figures only,
in fonts/hud.txt. Run hashfont check after each change and fix what it reports.
```

You watch the letters appear as the agent writes them, and you can fix a pixel yourself at any
point. The agent sees your changes the next time it reads the file.

Three commands close the loop:

```sh
hashfont check  hud.txt --json             # what is wrong, with line numbers
hashfont render hud.txt "HELLO" -o a.png   # look at the result
hashfont build  hud.txt -o dist            # write the font files
```

`check --json` is meant for agents. Each problem says where it is and what to do:

```json
{
  "level": "error",
  "code": "width",
  "line": 212,
  "glyph": "g",
  "message": "The rows of g have different lengths: every row of a glyph must be as wide as the others."
}
```

The command exits with an error while errors remain, so it works in CI too. For agents that
support skills, [`skill/SKILL.md`](skill/SKILL.md) covers the format and the rules of a good
pixel font. The library is plain text as well: an agent can read
[`index.json`](https://github.com/TristanUlrich/hashfont-library/blob/main/index.json), pick
a font that fits a brief and start from it.

## The editor

<img src="docs/public/editor.png" alt="The editor: the glyph list on the left, the sheet where each cell is a pixel, the sample sentence below, and the change as git records it on the right" width="100%">

| | |
|---|---|
| Draw | A sheet where each cell is a pixel, with spreadsheet addresses (C18) and a formula bar: type a row like `##..##` and press Enter. Pen, eraser, line, box, fill, select and move, mirror drawing. Right click erases, and painting past the edge widens the glyph. Zoom and pan like a design tool, with a one-key shortcut for every tool. |
| Review | Added pixels in blue and removed ones in orange, on the sheet and in the diff. Each glyph's source is editable as text. Accept the changes or revert one glyph, and save named versions. |
| Test | A sample sentence that follows the glyph you draw (real words that contain it), the spacing test `nnann ooaoo`, kerning pairs, a pangram, figures, accents, look-alikes (Il1, O0) or your own text, at every sharp size from 1x to 4x. Drag the gap between two letters to kern them, or click it and use − and +. |
| Check | Uneven rows, empty glyphs, broken accents, and the characters missing for English, French, German, Spanish and Portuguese. Click a missing character to create it. Set a fixed width and every glyph of another width is listed, with a guide on the sheet. It also says which targets the font fits: PICO-8, TIC-80, Game Boy, Adafruit GFX, Minecraft, Playdate, TI-84. |
| Learn | A guide inside the tool: what a glyph is, the lines of a font, spacing, readability at small sizes, using your font on a website or in a game. |

## Bring a font in

Open a file in the editor (File, Open, or drop it on the page), or use the command line:

- **BDF and YAFF**, the classic bitmap formats, are read as they are.
- **A sprite sheet**, the PNG of glyphs in equal cells that game engines use: give the size of
  one cell. The size of a pixel and the background color are found on their own.
- **A TTF drawn on a pixel grid**: `tools/ttf2hashfont.py` in the library finds the grid,
  including grids shifted by part of a pixel, and samples each square.

To merge two fonts, use File, Merge a font. It adds the glyphs that another font of the same
height has and yours lacks. Nothing of yours is replaced, and a note in the file keeps the
source, its author and its license.

## Export

Draw a font once and export it for the engine or screen you need.

| Format | Use it for |
|---|---|
| WOFF2 | Websites, Brotli compressed |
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

The editor exports all eleven; `hashfont build` writes TTF, WOFF2, BDF, YAFF, CSS, BMFont and
the Arduino header. You can also export all of them at once in one `.zip`. Choose which characters go in (all,
ASCII, Latin-1 or your own list, like `0123456789:` for a clock) and every file shrinks to
match, which matters on a small screen. Each connected group of pixels becomes a single
outline, so no hairline appears between pixels.

## Use your font

A pixel font is sharp only at whole multiples of its height: a 16 px font at 16, 32 or 48 px,
never at 20. Pick the size that way and turn off smoothing. The editor's Export panel shows the
exact lines for each target, with your file names and sizes filled in.

Godot 4: put the `.fnt` and its PNG in the project, set Project Settings > Rendering >
Textures > Canvas Textures > Default Texture Filter to Nearest, and pick the `.fnt` as the
Label's font. With the TTF instead, open its Import tab and turn off Antialiasing and Subpixel
Positioning, or the edges blur.

Phaser:

```js
this.load.bitmapFont('limes', 'limes-16_0.png', 'limes-16.xml');
this.add.bitmapText(8, 8, 'limes', 'Hello', 16);
```

LÖVE:

```lua
love.graphics.setDefaultFilter("nearest", "nearest")
local font = love.graphics.newFont("limes-16.fnt")
```

Arduino and ESP32 (Adafruit GFX):

```cpp
#include "limes-16.h"
display.setFont(&Limes16);
display.setCursor(0, 12);   // the cursor is the baseline
display.print("Hello");
hashfontPrint(display, "Café");   // accents up to U+00FF
```

U8g2 converts the BDF with its `bdfconv` tool, ESPHome reads the BDF directly, and LVGL
converts the TTF with `npx lv_font_conv --font limes-16.ttf --size 16 --bpp 1 --format lvgl`.

On a website, paste the CSS export:

```css
@font-face {
  font-family: "Limes";
  src: url("limes-16.woff2") format("woff2");
  font-display: swap;
}
.limes { font-family: "Limes", monospace; font-size: 32px; -webkit-font-smoothing: none; -moz-osx-font-smoothing: grayscale; }
```

I checked each of these by drawing text back from the exported files, and the BMFont export
by loading it in Phaser 3.80. More targets and details are in [docs/ENGINES.md](docs/ENGINES.md).

## Command line

```
hashfont edit   font.txt [--port 7798] [--no-open] [--lan]
                                           open the editor, live-synced with the file
hashfont check  font.txt [--json]          list problems with line numbers
hashfont render font.txt "Text" [-o a.png] [--scale 4]
hashfont build  font.txt [-o dist] [--force]  write TTF, WOFF2, BDF, YAFF, CSS, BMFont and an Arduino header
hashfont import font.bdf  [-o font.txt]    convert a BDF or YAFF font
hashfont import sheet.png --cell 8x8 [--first 32 | --chars "..."] [--scale 4] [--width 4]
                                           convert a sprite sheet, glyphs in a grid of cells
hashfont style  font.txt bold [-o out.txt] [--force]  derive a style: bold, italic, outline or wide
hashfont diff   old.txt new.txt [--png a.png] [--markdown]  draw the glyphs that changed, before and after
hashfont mcp    [--root folder]            run the MCP server for AI agents (docs/MCP.md)
```

`edit` creates the file if it does not exist yet. `build` stops on a font with errors (the list
says where); `--force` exports it anyway. A mistyped option is refused, with the right ones. `edit --lan`
also serves the editor on your network, to draw on a phone.

### Glyphs in `git diff`

Two lines and `git diff` draws each changed glyph before and after, new pixels in green,
removed ones in red:

```
echo '*.txt diff=hashfont' >> .gitattributes
git config diff.hashfont.command 'hashfont diff'    # after npm install -g hashfont
```

Other text files keep the usual diff. `git diff --no-ext-diff` gives the raw rows, for a patch.

### Glyphs in pull requests

This workflow comments on each pull request with the same drawing, and updates the comment
on every push:

```yaml
on: pull_request_target
permissions: { contents: read, pull-requests: write }
jobs:
  glyphs:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: TristanUlrich/hashfont@v0.16.6   # a release tag: never a branch that can change
```

It reads the fonts of the pull request as text and runs none of its code, so it also works
for pull requests from forks.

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
@round = o c e d q // a kerning group
kern V @round -1   // V with every round letter
```

The full description is in [docs/FORMAT.md](docs/FORMAT.md). Setting names follow
[YAFF](https://github.com/robhagemans/monobit/blob/master/YAFF.md), the closest open text
format for bitmap fonts.

## How it works

- No dependencies and no build step. The editor is plain JavaScript modules served as static
  files, and the command line needs only Node 18.
- The font files are written by hand. TTF tables (glyf, cmap, hmtx, kern...) are written byte
  by byte, with outlines traced around each island of pixels. WOFF2 wraps the same tables.
- `hashfont edit` listens on 127.0.0.1 only, checks the Host and Origin of every request, and
  gives each run a random key that only the page it opens knows. No other website can read or
  change your file.
- Nothing leaves your device. Your work is kept in the browser's storage, and fonts larger than
  what it holds (Chinese, Korean, Unifont) go to its database (IndexedDB). There is no account
  and no server.
- The glyph list draws only what is on screen, and exports are computed when you ask for them.
  Galmuri 14 and its 19,034 glyphs open in about a second and a half.
- Each push runs the command line on Node 18, 20 and 22. It checks the demo fonts, builds them,
  reads the BDF and YAFF back, validates the TTF and WOFF2 with fontTools and runs the tests
  of the MCP server. In the library,
  every font passes `hashfont check`.

## Known limits

- Chrome, Edge and Safari before 18.4 cannot write Brotli, so there the editor compresses its WOFF2
  with its own encoder: about five times smaller than the TTF (Carreau: 4.5 KB instead of 23.7 KB),
  where `hashfont build` reaches six (3.7 KB). Firefox and recent Safari use their own Brotli.
- Kerning is written in the TrueType `kern` table, which Chrome and Firefox apply (measured), as do
  HarfBuzz, FreeType and DirectWrite. There is no `GPOS` table, and at most 10,920 pairs.
- One-color fonts only: no color, no vector outlines other than the pixel squares.
- Accents are composed into ready-made
  letters (é, ñ, ǎ), not placed by the renderer as combining marks.
- Fonts above 5 MB of text (Chinese, Korean, Unifont) take a second or two to open, and
  editing or exporting them is slow: building Unifont's TTF can take a minute or two.

## How it compares

| | hashfont | BitFontMaker2 | Bits'N'Picas | monobit |
|---|---|---|---|---|
| Runs in the browser | yes | yes | no, desktop | no, command line |
| Source you can read and diff | yes | text export, not one line per row | no | yes, YAFF |
| Library of free fonts to start from | 581 fonts | no | no | no |
| Open source | yes | no | yes | yes |
| TTF and WOFF2 export | yes | TTF | TTF | bitmap only |

To convert between dozens of bitmap formats, use monobit. hashfont exports YAFF so the two
work together.

## Questions

**Is it free?** Yes. The code is MIT. Fonts you make are yours, under the license you choose
in the Font tab. Fonts from the library keep their own license.

**Can I open an existing font?** Yes: hashfont `.txt` files, BDF, YAFF, PNG sprite sheets,
BMFont (`.fnt` or `.xml` with its PNG pages) and pixel fonts as TTF, OTF or WOFF, all in the
editor. Or start from any of the 581 fonts.

**Can I use a library font in a commercial game?** Yes, every one allows it. Keep the license
file and the credit line shown on the font's page. Fonts under CC BY-SA stay under that
license when you change them.

## Roadmap

- The odd sizes of UW ttyp0, and more fonts in the library

## Contributing

Issues and pull requests are welcome. To run it, open `app/index.html` through any static
server, or run `node cli/hashfont.mjs edit`. See [CONTRIBUTING.md](CONTRIBUTING.md), and
[AGENTS.md](AGENTS.md) if you work with an AI agent. To add a font, see the
[library](https://github.com/TristanUlrich/hashfont-library#add-your-font).

## Credits

The library's fonts are the work of their authors, from Frederic Cambus (Spleen) and TakWolf
(Ark Pixel, Fusion Pixel) to VileR (the Oldschool PC Font Pack) and the Unifont contributors.
Every name is in the [library's thanks](https://github.com/TristanUlrich/hashfont-library#thanks).
The text format borrows its setting names from
[YAFF](https://github.com/robhagemans/monobit/blob/master/YAFF.md) by Rob Hagemans.

## License

Code under the [MIT license](LICENSE). Carreau, the demo font, under the
[SIL Open Font License 1.1](fonts/OFL.txt). The interface fonts Ronzino and Necto Mono are
by Collletttivo, under the SIL Open Font License 1.1 (`app/polices/licences/`). See
[NOTICE](NOTICE).

Made by Tristan Ulrich.
