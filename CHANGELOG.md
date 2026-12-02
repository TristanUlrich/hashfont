# Changelog

## 0.2.0 (December 2026)

The library.

- An open library of 425 free pixel fonts in 147 families, in its own repository
  ([hashfont-library](https://github.com/TristanUlrich/hashfont-library)), browsable below
  the editor: preview your text in every font, filter by style, height, writing system and
  width, list or grid.
- A page for every font at its own address (`#font/spleen-8x16`): sizes, every glyph shown
  as pixels and as text, measures, writing systems, languages, license and credit line,
  downloads, open in the editor.
- Open BDF and YAFF fonts in the editor, and `hashfont import` on the command line.
- Dark theme, following the system or set in View, Theme.
- Large fonts (Chinese, Japanese, Korean) open without freezing: the glyph list draws only
  what is on screen, exports are computed when needed.

## 0.1.0 (December 2026)

First public version.

- Editor in the browser: sheet of pixels with a formula bar, drawing tools, selection,
  mirror drawing, zoom and pan, resizable panels, command palette, guide.
- Changes shown on the sheet and as git will record them, named versions.
- Living sample text, sizes from 1x to 4x, checks per language.
- Export: TTF, WOFF2, BDF, YAFF, PNG sprite sheet with JSON, CSS.
- Command line: `edit` (live-synced with a file), `check`, `render`, `build`.
- Skill for AI agents, Carreau demo font (OFL).
- Works offline and installs on a phone.
