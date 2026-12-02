# Changelog

## 0.4.0 (December 2026)

- The library is its own view (`#library`), with a link back to the font you were drawing.
- Sort and filter fonts by how they look: weight and width are measured on each font's
  pixels; sort from lightest to boldest or narrowest to widest; find the look-alikes of a font.
- Favorites, preview sizes, and filters kept in the page address to share a search.
- Fonts that do not write Latin are previewed in their own script; Hebrew and Arabic read
  right to left. Names show at once, in plain letters, until the pixel version is drawn.
- The library loads in parallel from the first moment; off-screen cards wait.
- Export: the list is always there, sizes come when needed, and "Download all formats (.zip)".
- Click a missing character in Checks to create it. Cleaner inspector tabs. Larger touch
  targets, and a phone layout for the library.
- The library: 422 fonts in 148 families, with UW ttyp0 remapped to Unicode (3,278 glyphs per
  size) and more sizes of Spleen, Fusion Pixel, Kirsch and Unifont.

## 0.3.0 (December 2026)

- Import a font drawn as a PNG sprite sheet, in the editor (with the grid shown over the
  image and a live sample) and with `hashfont import sheet.png --cell 8x8`.
- Large fonts are kept between visits: above the 5 MB the browser keeps per site, the font
  goes to the browser's database (IndexedDB).
- A font with no descent (descent 0) was read as 2 pixels taller: fixed.
- The library: 426 fonts in 148 families, with PICO-8.

## 0.2.0 (December 2026)

The library.

- An open library of 426 free pixel fonts in 148 families, in its own repository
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
