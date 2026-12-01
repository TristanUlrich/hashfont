<p align="center"><img src="app/icones/icon-192.png" width="72" alt=""></p>

<h1 align="center">hashfont</h1>

<p align="center"><b>Pixel fonts written as text.</b><br>
hashfont is an editor that works like a spreadsheet. Your changes read like code, an AI agent can draw next to you, and you export a real font.</p>

<p align="center"><a href="https://tristanulrich.github.io/hashfont/app/"><b>Try it in your browser</b></a> · <a href="docs/FORMAT.md">The format</a> · <a href="skill/SKILL.md">Skill for AI agents</a></p>

![The hashfont editor: glyph list, the sheet where every cell is a pixel, and the glyph's source with its changes](docs/public/screenshot.png)

## The idea

A hashfont font is one plain text file. Every glyph is a block of `#` and `.`:

```
A:
......
.####.
##..##
##..##
######
##..##
##..##
......
```

This has three consequences.

- You can read the file. It is a picture of the font.
- Git can review it. Change a pixel and the diff shows the glyph and the row that changed. Two people drawing two glyphs never conflict.
- An AI agent can write it. Language models edit text well. Ask yours for a pixel font and it writes the file, checks it, looks at a rendered sample and fixes it. You correct pixels by hand in the editor at the same time.

## Quick start

```sh
npx hashfont edit my-font.txt
```

This opens the editor in your browser, synced live with `my-font.txt`. If the file does not exist, it is created from the Carreau demo font. Edit the file in any editor, or let your agent do it, and the page updates. Draw in the page and the file is written back.

No account, no server, no dependencies. It needs Node 18 or newer.

Until the first release on npm, run it from a copy of this repository:

```sh
git clone https://github.com/TristanUlrich/hashfont
node hashfont/cli/hashfont.mjs edit my-font.txt
```

## With an AI agent

Give your agent the skill in [`skill/SKILL.md`](skill/SKILL.md), or just these commands:

```sh
npx hashfont check  my-font.txt --json            # problems, with line numbers
npx hashfont render my-font.txt "Hello" -o a.png  # look at what you drew
npx hashfont build  my-font.txt -o dist           # TTF, WOFF2, BDF, YAFF, CSS
```

`check --json` is written for agents. Each problem comes with a level, a code, a line number and a sentence saying what to do. The agent can loop until no errors are left.

## The editor

- Sheet: every cell is a pixel with an address (B7). A formula bar shows the row as it is written in the file. Type `##..##` and press Enter.
- Tools: select and move, pen, eraser, line, box, fill, and mirror drawing for symmetric letters. Right click erases. Paint past the edge to widen a glyph.
- Changes: added pixels show in blue, removed ones in orange, next to the exact lines git will record. You can save named versions and compare them.
- Source: the glyph's text block, editable right next to the drawing.
- Samples: Auto puts the glyph you draw inside real words and between spacing letters (`nngnn oogoo`). Other samples are Spacing, Kerning, Pangram, Figures, or your own text.
- Checks: empty glyphs, uneven rows, missing characters per language, broken compositions.
- Composed accents: `é = e + acute`. Draw the mark once and every accented letter follows.
- Learn: what a glyph is, the lines of a font, spacing and kerning, explained inside the tool.
- Also: zoom and pan like a design tool, resizable panels, focus mode, a command palette (`Ctrl K`), sharing a font as a link, offline use, installation on a phone.

## Export

| Format | For |
|---|---|
| WOFF2 | Websites |
| TTF | Computers, apps, games |
| BDF | Terminals, X11, small screens |
| YAFF | [monobit](https://github.com/robhagemans/monobit), which converts to about sixty bitmap formats |
| PNG + JSON | Game engines: a sprite sheet and the position of every glyph |
| CSS | `@font-face`, ready to paste |

Font files are written byte by byte, without a library. Each island of touching pixels becomes one outline, so there are no seams between pixels. The font stays sharp at every multiple of its height.

## How it compares

| | hashfont | BitFontMaker2 | Bits'N'Picas | monobit |
|---|---|---|---|---|
| Runs in the browser | yes | yes | no (desktop) | no (command line) |
| Source you can read and diff | yes | no | no | yes (YAFF) |
| Built for AI agents | yes | no | no | no |
| Open source | yes | no | yes | yes |
| TTF / WOFF2 export | yes | through other tools | TTF | no outlines |

monobit is the best converter between bitmap formats. hashfont exports YAFF, so you can use the two together.

## Licenses

- Code: [MIT](LICENSE).
- Carreau, the demo font in `fonts/`: [SIL Open Font License 1.1](fonts/OFL.txt).
- Interface fonts Ronzino and Necto Mono by Collletttivo: SIL Open Font License 1.1, in `app/polices/licences/`.

Made by Tristan Ulrich.
