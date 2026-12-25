<p align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/TristanUlrich/hashfont/main/docs/public/banner-dark.png"><img src="docs/public/banner.png" alt="hashfont: pixel font editor and 631 free fonts, with the names of the library fonts in the background" width="100%"></picture></p>

<p align="center">
  <a href="https://tristanulrich.github.io/hashfont/app/"><b>Open the editor</b></a> ·
  <a href="https://tristanulrich.github.io/hashfont/app/#library"><b>Browse 631 fonts</b></a> ·
  <a href="docs/MCP.md">MCP server</a> ·
  <a href="docs/ENGINES.md">Engines and boards</a> ·
  <a href="docs/FORMAT.md">File format</a>
</p>

<p align="center">
  <a href="https://github.com/TristanUlrich/hashfont/actions/workflows/check.yml"><img src="https://github.com/TristanUlrich/hashfont/actions/workflows/check.yml/badge.svg" alt="check"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT%20%2B%20OFL-17181c" alt="MIT license for the code, OFL for the Carreau font"></a>
  <a href="https://www.npmjs.com/package/hashfont"><img src="https://img.shields.io/npm/v/hashfont?color=17181c&label=npm" alt="npm version"></a>
  <img src="https://img.shields.io/badge/dependencies-0-17181c" alt="no dependencies">
</p>

A pixel font editor that runs in the browser, with 631 free fonts to start from. Each font is a
text file: one block of `#` and `.` per glyph, one line per row of pixels. Draw with the mouse
and the file changes, edit the file and the drawing changes.

<img src="docs/public/demo.gif" alt="Two pixels added to the a of Carreau and one removed: the sample sentence and the change as git records it update at once, then the glyph before and after" width="100%">

| To | Do this |
|---|---|
| Draw a font now | [Open the editor](https://tristanulrich.github.io/hashfont/app/). No account, works offline and on a phone. |
| Get a font for your game or screen | [Browse the library](https://tristanulrich.github.io/hashfont/app/#library), then download TTF, WOFF2, BDF, BMFont or an Arduino header. |
| Work on a file in your project | `npx hashfont edit my-font.txt` |
| Let an agent draw | `claude mcp add hashfont -- npx -y hashfont mcp` |

## The library

631 fonts in 245 families by 75 authors, 1,568,729 glyphs. Here is the same character in 32 of
the families:

<p><picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/TristanUlrich/hashfont/main/docs/public/esperluettes-dark.svg">
  <img src="docs/public/esperluettes-light.svg" alt="The ampersand drawn by 32 families of the library, from Spleen and Jacquard to PICO-8 and Home Video, each with its name" width="100%">
</picture></p>

Type your own sentence and every font shows it. The filters cover style, height, writing system,
spacing, weight and width. Weight and width are measured on the pixels, so the sort from lightest
to boldest holds across families. Look-alikes are found the same way, by comparing letter shapes.
Compare lays one font over another, letter by letter, and lists the letters they share. While you
draw, the Glyph tab shows how other fonts drew the same character.

<img src="docs/public/demo-library.gif" alt="Typing GAME OVER 1UP previews it in every font of the library, then searching Jacquard and opening it in the editor" width="100%">

<p><picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/TristanUlrich/hashfont/main/docs/public/ecritures-dark.svg">
  <img src="docs/public/ecritures-light.svg" alt="Fourteen writing systems, one character each, with the number of families that write them: Latin 245, Greek 82, Cyrillic 84, Hebrew 36, Arabic 14, Armenian 14, Georgian 11, Devanagari 6, Thai 9, Japanese 40, Chinese 33, Korean 15, Braille 26, box drawing 44" width="100%">
</picture></p>

<details>
<summary><b>What is in it, by kind</b></summary>

| Kind | Fonts |
|---|---|
| Terminal and code | Spleen, Tamzen, Limes, UW ttyp0, Leggie, Cozette, Gohufont, Curie, Sergamon, ANAKRON, Proggy, the X11 Fixed and Clean |
| Game and display | PICO-8, Jersey, Quanta Strike (nine sizes drawn by hand), Pixellari, BESCII, Retro Pixel, Monocraft, Coin Slot, Monogram, m5x7, Silkscreen, Tiny5, Thaleah Fat, the Kenney fonts and the 26 fonts of the Not Jam pack |
| Blackletter | Jacquard, Jacquarda Bastarda |
| Old PCs | 221 fonts of IBM and compatible machines, from VileR's Ultimate Oldschool PC Font Pack |
| Japanese | Shinonome, M+ Bitmap, k8x12, Misaki, MaruMinya, Kiosk, Tessera, Ayu, Kappa 20, Marumoji |
| Chinese | Ark Pixel, Fusion Pixel, Abacus 11, Jelly Pixel, ChangBan Song, Elevenfold, Dewbead, XiuZhen and Sevenmote at 8 px, GB Song and Fangsong |
| Korean | Galmuri, Baekmuk (Batang, Dotum, Gulim, Headline), Moeum, Moja, Crestling |
| Arabic | Pixel AE, Arabixel, Plain Pixel, Seven Fifteen, Sorena, Bronzeling, Newspaper Arabic |
| Every script | GNU Unifont and its 55,530 glyphs, Efont Unicode (Thai, Lao, Devanagari, Hebrew and CJK in one font), Fairfax, ClearlyU, Unscii, Newspaper Arabic |

</details>

Every font may be used in work you sell, and each one keeps its license file, its author and a
link to the original. Several licenses forbid selling the font on its own, and CC BY-SA fonts
stay under that license when you change them. Fonts whose license reserves the original name were
renamed: Terminus is Limes here, Neo Dunggeunmo is Moeum, Mulmaru is Crestling.

The files live in [hashfont-library](https://github.com/TristanUlrich/hashfont-library), and
each family has a page on [its website](https://tristanulrich.github.io/hashfont-library/). To
add a font, send a pull request with the `.txt`, a short `font.json` and the license.

## Why a text file

This is the `a` of Limes in its file, and the same `a` with a tail added:

<p><picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/TristanUlrich/hashfont/main/docs/public/texte-dark.svg">
  <img src="docs/public/texte-light.svg" alt="The letter a of Limes as rows of # and ., next to its drawing; then the same letter with a tail, the two new pixels in blue in the text and in the drawing" width="100%">
</picture></p>

Git records the change as two rows:

```diff
 .#....#.
 .#....#.
-..#####.
-........
+..######
+.......#
 ........
```

You can fix a letter in any text editor. A pull request shows which rows of which glyph changed,
and two people drawing two letters don't conflict. Language models can write it too, which they
can't do with a binary font file.

`git diff` can draw the glyphs instead of the rows, before and after:

```sh
echo '*.txt diff=hashfont' >> .gitattributes
git config diff.hashfont.command 'hashfont diff'    # after npm install -g hashfont
```

<details>
<summary><b>The same drawing as a comment on each pull request</b></summary>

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
      - uses: TristanUlrich/hashfont@v0.17.0   # a release tag: never a branch that can change
```

It reads the fonts of the pull request as text and runs none of its code, so it also works
for pull requests from forks.

</details>

## Work with an AI agent

The [MCP server](docs/MCP.md) gives an agent the tools to draw glyphs, look at the result, check
the font and export it. The setup for Claude Code, Cursor, VS Code, Claude Desktop and Codex is
in [docs/MCP.md](docs/MCP.md).

Keep the editor open on the file and you see the letters appear while the agent writes them. You
can correct a pixel yourself, and the agent reads your version next time.

<img src="docs/public/demo-agent.gif" alt="An AI agent draws a star in Limes 16 row by row in a terminal; the editor next to it redraws the glyph each time the file changes" width="100%">

Without MCP, three commands are enough. Try this prompt:

```
Draw a 7 px tall pixel font for a space game, capitals and figures only,
in fonts/hud.txt. Run hashfont check after each change and fix what it reports.
```

```sh
hashfont check  hud.txt --json             # what is wrong, with line numbers
hashfont render hud.txt "HELLO" -o a.png   # look at the result
hashfont build  hud.txt -o dist            # write the font files
```

`check` exits with an error while the font has one, so it also works in CI.
[`skill/SKILL.md`](skill/SKILL.md) has the format and the drawing rules for agents that support
skills.

## The editor

<img src="docs/public/editor.png" alt="The editor: the glyph list on the left, the sheet where each cell is a pixel, the sample sentence below, and the change as git records it on the right" width="100%">

| Part | What it does |
|---|---|
| Draw | A sheet where each cell is a pixel, with spreadsheet addresses (C18) and a formula bar: type a row like `##..##` and press Enter. Pen, eraser, line, box, fill, select and move, mirror drawing. Right click erases, and painting past the edge widens the glyph. Zoom and pan like a design tool, with a one-key shortcut for every tool. |
| Review | Added pixels in blue and removed ones in orange, on the sheet and in the diff. Each glyph's source is editable as text. Accept the changes or revert one glyph, and save named versions. |
| Test | A sample sentence that follows the glyph you draw (real words that contain it), the spacing test `nnann ooaoo`, kerning pairs, a pangram, figures, accents, look-alikes (Il1, O0) or your own text, at every sharp size from 1x to 4x. Drag the gap between two letters to kern them, or click it and use − and +. |
| Check | Uneven rows, empty glyphs, broken accents, and the characters missing for English, French, German, Spanish and Portuguese. Click a missing character to create it. Set a fixed width and every glyph of another width is listed, with a guide on the sheet. It also says which targets the font fits: PICO-8, TIC-80, Game Boy, Adafruit GFX, Minecraft, Playdate, TI-84. |
| Learn | A guide inside the tool: what a glyph is, the lines of a font, spacing, readability at small sizes, using your font on a website or in a game. |

It works the same on a phone: one finger draws, two zoom.

<p align="center"><img src="docs/public/phones.png" alt="Three phones: drawing the a of Limes, the library, and the page of PICO-8" width="100%"></p>

## Bring a font in

Drop the file on the editor. It opens BDF, YAFF, BMFont, PNG sprite sheets, and pixel fonts saved
as TTF, OTF or WOFF.

<img src="docs/public/demo-import.gif" alt="A file named jacquard-12.bdf is dropped on the editor: its letters appear in the left column, then a sentence is typed with it" width="100%">

For a sprite sheet, give the size of one cell; the size of a pixel and the background color are
found on their own. File, Merge a font adds the glyphs that another font of the same height has
and yours lacks, and writes its author and license in your file.

## Export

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

The editor exports all eleven, one by one or in one `.zip`. `hashfont build` writes TTF, WOFF2,
BDF, YAFF, CSS, BMFont and the Arduino header. Keep only the characters you need (`0123456789:`
for a clock) and every file gets smaller, which matters on a small screen.

### Use your font

A pixel font is sharp only at whole multiples of its height: a 16 px font at 16, 32 or 48 px,
never at 20. Turn off smoothing. The Export panel writes the exact lines with your file names.

<details>
<summary><b>Godot, Phaser, LÖVE, Arduino, U8g2, ESPHome, LVGL and the web</b></summary>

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

</details>

I checked each of these by drawing text back from the exported files, and the BMFont export by
loading it in Phaser 3.80. [docs/ENGINES.md](docs/ENGINES.md) has more targets.

## Command line

Needs Node 18 or newer. `npx hashfont` runs it once, `npm install -g hashfont` keeps it.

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
hashfont search terminal --height 13       find a font in the library [--mono] [--script Greek] [--json]
hashfont get    cozette [-o fonts]         download it, with its license
hashfont mcp    [--root folder]            run the MCP server for AI agents (docs/MCP.md)
```

`edit` creates the file if it does not exist yet. `build` stops on a font with errors (the list
says where); `--force` exports it anyway. A mistyped option is refused, with the right ones. `edit --lan`
also serves the editor on your network, to draw on a phone. `search` and `get` are the only commands
that use the network: they read the public library.

In Python, the small module in [python/](python/) reads the same files and draws with them, in
Pillow, pygame or on a screen, with the same pixels as the editor.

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

## How it compares

| | hashfont | BitFontMaker2 | [Pixel Font Maker](https://github.com/exqt/pixel-font-maker) | Bits'N'Picas | monobit |
|---|---|---|---|---|---|
| Runs in the browser | yes | yes | yes | no, desktop | no, command line |
| Source you can read and diff | yes | text export, not one line per row | JSON project | no | yes, YAFF |
| Library of free fonts to start from | 631 fonts | no | no | no | no |
| Open source | yes | no | yes | yes | yes |
| TTF and WOFF2 export | yes | TTF | yes | TTF | bitmap only |

To convert between dozens of bitmap formats, use monobit. hashfont exports YAFF so the two
work together.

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

<details>
<summary><b>How it works inside</b></summary>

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

</details>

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

Fonts you make are yours, under the license you choose in the Font tab. The code is under the
[MIT license](LICENSE). Carreau, the demo font, under the
[SIL Open Font License 1.1](fonts/OFL.txt). The interface fonts Ronzino and Necto Mono are
by Collletttivo, under the SIL Open Font License 1.1 (`app/polices/licences/`). See
[NOTICE](NOTICE).

Made by Tristan Ulrich.
