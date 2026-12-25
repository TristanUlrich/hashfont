# Changelog

## 0.17.0 (December 2026)

- 50 more fonts in 16 families: Tamzen, Quanta Strike, ANAKRON, Sergamon, BESCII, Pixellari, Pix
  Cyrillic, Sorena, Jelly Pixel, ChangBan Song, XiuZhen,
  Crestling, Elevenfold, Dewbead, Sevenmote and Bronzeling. The library has 631 fonts in 245 families.
- `hashfont search` and `hashfont get` find a font of the library and download it with its license.
- Glyph tab: In other fonts shows how the library drew the same character. Pick a drawing and it
  goes in blue under the grid, and follows you from letter to letter.
- Compare lays one font over the other, letter by letter, and lists the letters they share.
- A Python module reads the font files and draws with them, in Pillow or anywhere else (`python/`).
- The page of each family has a share image made with its own alphabet.
- The page of a font has a Look-alikes button. On a phone its five buttons line up in a grid.
- Every family downloads as one `.zip`; 57 of them had none.
- Arabic specimens show joined letters.

## 0.16.6 (December 2026)

Editor

- Fonts open in tabs, each name drawn in its own font. Opening a library font, a file or a new
  font no longer replaces the one you are drawing. Closing a changed font asks first. Two
  windows, a shared link or a full browser storage no longer overwrite a font either.
- Adding `Ś` composes it from `S` and `acute` when both are drawn and the mark fits.
- Messages close on a tap and never stay more than 6 seconds. The status line follows each pixel.
- Files inside the zips carry today's date.
- `Accept all changes` survives a reload. A dialog keeps the keyboard: Tab stays in it, Space no
  longer draws in the font behind it.
- A shared link that holds no glyph is refused instead of being opened.
- When the browser storage hangs, the editor opens after 4 seconds instead of staying blank.
- `hashfont edit`: opening another font asks before it replaces the file, and undo brings it back.
- The Font tab lists eleven languages, Greek, Russian and Vietnamese included, and adds the
  missing letters of one in a click, composed when their parts are drawn.
- File > Submit to the library lists what blocks the font, then opens the form on GitHub.
- Export: steps for Canva, and for installing the font on a computer, an iPhone or Android.
- Keys as in other drawing apps: B pen, U box, G fill. P and F still work.

Library

- Search by character: `°`, `→♥` or `U+20AC` keeps the fonts that draw them, and the previews
  start with them.
- Look-alikes clears the search text: after a search by name it showed only the font you started from.
- Each card shows a style that answers the filters: the bold one under Bold, the resembling one in
  Look-alikes.
- 581 fonts in 229 families: Tiny RPG (3 fonts) was removed, its author asks not to feed it to AI.
- Collections show readable fonts stacked behind each card, on ordinary screens too.

Command line, export and agents

- `open_editor` works again (broken in 0.16.5).
- A wrong option is refused with the list of the right ones; a glyph drawn twice is reported;
  one wrong character in a row gives one error instead of one per row that follows.
- A glyph that is declared but empty no longer counts as covered.
- TTF: glyph names (`A`, `uni00E9`), the font's own version, the scripts it covers, no invented copyright year. BDF keeps the author.
- MCP: tools that can overwrite a file say so; an empty search suggests the words the library knows.
- The local server never serves HTML from the library, and downloads refuse redirects.

## 0.16.5 (December 2026)

- A glyph with no rows no longer crashes `build`, `render` or the MCP `render` tool.
- `hashfont build` stops on a font with errors and lists them; `--force` exports it anyway.
- `hashfont edit` says when the folder is missing or when it is given a BDF, YAFF or PNG.
- `render` names the characters the font does not have; `style` no longer overwrites a file
  without `--force`; a wrong `--scale` is refused.
- MCP: a mark cut off at the top of the grid is said in the text reply, not only in the data;
  clearer messages when a file is not in git.
- `check` gives the real line of a composition whose part is missing.
- Docs brought up to date with 0.16.2 and 0.16.4.

## 0.16.4 (December 2026)

- Kerning by dragging: in the preview, grab the gap between two letters and pull it. One font
  pixel per step, never less than 12 screen pixels, and one undo for the whole gesture. Clicking
  the gap and using − and + still works.

## 0.16.3 (December 2026)

- A font with more than 10,920 kerning pairs once groups are expanded no longer exports a broken
  `kern` table: the export keeps the first 10,920 and `check` warns (`kern-too-many`).
- The README says what is measured about kerning: Chrome and Firefox apply the `kern` table.

## 0.16.2 (December 2026)

- Accents rise on their own above taller letters: `É = E + acute` needs no `up 2`. A mark drawn
  above the x-height keeps the gap it was drawn with, over capitals and ascenders alike. `up` or
  `down` written by hand still sets the height. Carreau drops its 24 offsets with the same pixels.

## 0.16.1 (December 2026)

- The editor's WOFF2 is compressed in every browser. Chrome and Edge cannot write Brotli, so the
  editor now has its own encoder (`core/brotli.js`, no dependency): Carreau goes from 23.7 KB to
  4.5 KB there. Where the browser or zlib can do Brotli, theirs is still used.
- New social images and README banner: hashfont, and the library's font names in their own fonts.

## 0.16.0 (December 2026)

- Kerning groups. In the file, `@round = o c e d q` names a group and `kern T @round -1` kerns T
  with all of them. A pair written glyph by glyph wins over its group; `kern T e 0` cancels it.
  Exports get every pair spelled out.
- In the editor, the Glyph tab has a Kerning card: Kerns like puts a letter with another that has
  the same sides (c with o), and lists every pair of the glyph with its value. The bar under the
  preview sets a pair alone or its whole group, on the same line.
- `set_kerning` in the MCP server takes groups and `@names`; the check reports undefined groups
  and missing members.

## 0.15.2 (December 2026)

- Pixel fonts stay sharp in Firefox on a Mac: the CSS export, the Web snippet and the docs add
  `-moz-osx-font-smoothing: grayscale`. Without it Firefox drew colored edges around each letter.
- Tested in Chromium and Firefox: the home page, the editor, drawing, the library, the editor's
  WOFF2 and the sharpness of exported fonts at 1x, 2x and 3x (`outils/essai-navigateurs.mjs`).

## 0.15.1 (December 2026)

- Texts brought up to date for npm and GitHub: description, README (Minecraft, Playdate, the MCP
  server, limits and roadmap), the agent skill points to the MCP tools when they are connected.
- WOFF2 limits stated per browser: Firefox and Safari compress it in the editor, Chrome and Edge
  cannot yet.
- The legal notice and the 404 page share the look of the home page.
- The publish workflow waits for npm before registering with the MCP Registry.

## 0.15.0 (December 2026)

- MCP server: `hashfont mcp` gives AI agents 20 tools to create, draw, transform, compose, kern,
  check, render, compare, undo, derive, export, import and merge fonts, search the library and open the
  live editor. Files stay inside one folder; writes are atomic and refused if the font changed
  since the agent read it. Speaks both `initialize` clients and the 2026-07-28 stateless protocol.
  Setup for Claude Code, Cursor, VS Code, Claude Desktop and Codex in `docs/MCP.md`.
- `hashfont style`: bold, italic, outline and wide versions of a font, also in the editor.
- `hashfont diff`: the glyphs that changed, before and after, in the terminal, as a PNG or as
  Markdown; works as a git diff driver and as a GitHub Action that comments on pull requests.

## 0.14.2 (December 2026, never published on npm: these changes ship in 0.15.0)

- `hashfont edit` saves large fonts whole: a character split between two pieces of an upload is
  no longer damaged, the size limit goes from 4 to 64 MB, and the editor says when a save fails.
- Command line: `hashfont --version`, a clear error for an unknown command or a busy port,
  `hashfont help` exits without an error.
- Library: counts say families where they count families; a warning before building a file for a
  very large font; a real message when you are offline. Cozette is listed as monospace.
- Phone: the landing menu fits on one line, export descriptions wrap instead of being cut.
- Kerning pairs have a name for screen readers.
- Docs: WOFF2 compression explained the same way everywhere (compressed by the command line, not
  yet from the editor), a fairer comparison with BitFontMaker2, the CC BY-SA license of the PC
  fonts named on the home page. The npm package includes NOTICE.
- CI runs on Node 18, 20 and 22 and reads the BDF and YAFF exports back.
- Very large fonts (Unifont, CJK) no longer freeze the Export panel: each format is built when you
  click it (Unifont: the panel answers in about a second instead of 45).
- Keyboard: a "Skip to the drawing grid" link, and the grid takes focus.
- A BDF or YAFF exported by hashfont keeps its license when you import it back.
- README, contributing guide and engine guide rewritten to be shorter and plainer.

## 0.14.1 (December 2026)

- Use it in: steps for Minecraft, Playdate and TI-84 Plus CE, in the editor and on library pages.
  The row of targets fills its line, and makes a grid of four on a phone.
- Now on npm: `npx hashfont edit my-font.txt`, or `npm install -g hashfont`.
- README, engine guide and home page brought up to date: the npm version badge, the Minecraft,
  Playdate and TI-84 exports, kerning in one click, fixed width, merging, 508 fonts.

## 0.14.0 (December 2026)

- Kerning in one click: in the preview, click between two letters, then − or + moves them one
  pixel closer or apart. The `kern` line is written into the source; Reset removes it.
- Fixed width: set it in the Font tab and a blue guide marks that width on the sheet; Checks lists
  every glyph of another width. New optional key `fixed-width` in the format.
- File > Merge a font: adds the glyphs another font of the same height has and this one lacks,
  never replacing a glyph, with a note saying where they come from, its author and its license.

## 0.13.2 (December 2026)

- Arduino: the Adafruit GFX header now carries every character up to U+00FF (é, ü, ñ, ß...), and
  `hashfontPrint(display, "Café")` turns UTF-8 text into those characters. Characters beyond
  U+00FF print as "?". The Adafruit GFX check only blocks characters past U+00FF.

## 0.13.1 (December 2026)

- Export: three columns of four cards, with no empty corners. The sprite sheet and its JSON map
  are one card with two buttons. Targets are pills, a blue dot when the font fits and an orange
  one when something blocks it; hover or tap one for the details.
- Two more samples: Accents (é, ü, ñ, ç, å in real words) and Look-alikes (Il1, O0, rn and m,
  5S, 8B). The sample rail fills its whole line at every width, in two rows of four on a phone.

## 0.13.0 (December 2026)

- New editor shell on wide screens: the grid sits in the middle of a light canvas, the glyph
  list, the tools and the side panel are cards on it, with no shadows and three corner radii.
- The Glyph panel is three cards: the glyph and its sizes with width, advance and side space;
  its source between the glyphs before and after it, which open on a click; where it is used
  and how it is kerned.
- Ghost letter and reference image are in the floating toolbar. Import and Export are icons.
- Every set of choices (tabs, samples, export, library views) is a rail with the selected item
  raised, with the same space on every side.
- Exports for Minecraft (resource pack font), Playdate (.fnt + table) and the TI-84 (.FNT), and
  a check per target under the formats: what passes on each target and what blocks it.
- Library: twelve collections by use, shown as stacks of cards, each sample drawn at the same
  ink height and on two lines at most. "All fonts" marks where the list starts.
- Godot: the texture filter setting is under Rendering > Textures > Canvas Textures, and a TTF
  also needs Antialiasing and Subpixel Positioning off in its Import tab.

## 0.12.1 (December 2026)

- The collection cards draw their sample when they come on screen: opened from the editor,
  they showed only their title. Counts in the library say "fonts" instead of "families".

## 0.12.0 (December 2026)

- Library: collections by use, as cards at the top of the library and as a "Made for" filter.
  Small screens (21 characters or more on a 128x64 OLED line), scores and clocks (digits of
  one width in a proportional font), game dialogue, title screens, code and terminals, all of
  Europe. Each is a rule measured on the pixels, shown on hover, and the card of a family shows
  the style that fits (Spleen 5x8 for small screens). A font page lists the collections it is in.
- The library site has a page for each collection.

## 0.11.2 (December 2026)

- A font page shows the whole family name, on two lines when needed, instead of cutting it
  after the first word on a phone (Pixel Operator Mono read "Pixel").

## 0.11.1 (December 2026)

- Library: 508 fonts in 172 families. New: VT323 (Peter Hull, OFL), read on its own grid of
  tall pixels, and Pixel Operator and Pixel Operator Mono (Jayvee Enaguas, CC0, 15 styles).
  Searching "terminus" now finds Limes, the renamed Terminus already in the library.

## 0.11.0 (December 2026)

- One library: every font page in the editor now has what the separate library site had. A
  short description from the measures, a table of the family's styles, a Download card (TTF,
  WOFF2, BDF, text source, and the family .zip with its size), the exact lines for Godot,
  Phaser, LOVE, libGDX, Arduino, U8g2, ESPHome, LVGL and the web, the lists the font belongs
  to, and a link to report a wrong glyph.
- New library filters: by license (no conditions, OFL, MIT and similar, CC BY, CC BY-SA) and
  "Has every character", which keeps only the fonts that draw every character of your sample
  text (Polish, Japanese, punctuation...).
- The library pages for search engines now look like the editor and link back to it.
- Editor: the Editor and Library switch sits in the top right corner; the top bar no longer
  follows the page on desktop; the preview sits in its own card; export buttons all look alike,
  the text source joins the same grid, and "Download all formats" is smaller.
- Download buttons show that they are working (a TTF takes up to 3 seconds to build).

## 0.10.0 (December 2026)

- Open pixel fonts as TTF, OTF or WOFF: hashfont finds the size where every pixel of the font
  falls on the grid, then reads each letter back at the centre of each pixel. Checked against
  the source of Carreau, Spleen and Tiny5 and against the original Jacquard 12: every letter
  identical, apart from the height of lone combining accents. WOFF2 cannot be read back in a
  browser; the original kerning of a TTF is not imported.
- Open BMFont files from game engines: the .fnt (text or XML) together with its PNG pages,
  kerning included. Exported then reopened, Carreau, Spleen and Galmuri come back identical.
- Open several files at once (a .fnt and its images), by the Open menu or by dropping them.

## 0.9.1 (December 2026)

- Legal notice and privacy page, in English and French, linked from the editor, the home page
  and the library: no data collected, no cookie, publisher and host, font licenses, removal on
  request.
- Content Security Policy on the home page and the library pages (the editor already had one).
- Changing the grid of a font with 10,000 glyphs now takes half a second instead of freezing.
- Library: pull requests may not add symbolic links; links to original releases marked as
  contributed; a pull request template with the rights to check; SECURITY.md.

## 0.9.0 (December 2026)

- Checks: new checks for digits of different widths (numbers that shift on clocks and scores),
  letters drawn exactly alike (O and 0, l and I), capitals or lowercase off their height, a
  missing space glyph or name. A "Ready for" summary says what the export will give for
  websites and engines, for Arduino screens (printable ASCII) and for each language.
- Font: the font's name drawn with the font itself; the grid is editable (rows above and below
  the baseline add or remove empty rows on every glyph, cap height, x-height, spacing); each
  language opens to its missing characters, one click to add one.
- "Add accented letters": draws the accent marks once and builds every accented letter from its
  base and its mark (é = e + acute), with room added above the capitals if they need it.
- Carreau 1.1, complete for Basic Latin, French, German, Spanish and Portuguese, and a new
  style, Carreau Light, with one-pixel stems. The library: 492 fonts.

## 0.8.0 (December 2026)

- The lower part of the editor follows your theme (light by default), with the preview, a
  clear way into the library, then the export, stacked across the full width.
- Export formats grouped by use: web and apps, games, screens and terminals.
- Editor and Library are two tabs in the header, so moving between them stays in one tool.
- Resize handles stay with the editor instead of running down the whole page.
- Library cards keep the same height whatever style you pick; tags fit on one line; larger
  buttons; fonts are prepared further ahead, so a fast scroll finds them drawn.
- A font's page: Favorite and Compare as real buttons; look-alikes found by comparing pixels,
  each writing the same sentence, with a link to compare them.
- Learn: new pages on small screens, keeping a font sharp, and questions (is it free, where is
  my work kept, why is it blurry, licenses and renaming, importing, adding to the library).
- Help menu: use it in a game or on a screen, what's new, report a problem.
- docs/ENGINES.md with the exact steps for every engine and board; llms-full.txt.
- The library: 491 fonts in 169 families, with k6x8 (Gothic and Mincho) and k12x8.

## 0.7.0 (December 2026)

- Export to BMFont (.fnt text and .xml, with PNG pages): Godot, Phaser, LÖVE, libGDX, MonoGame,
  Defold and Cocos read it. Checked by loading it in Phaser 3.80 and by drawing text back.
- Export to the Adafruit GFX library (.h) for Arduino and ESP32 screens (SSD1306, ST7789,
  ILI9341...), glyphs cropped to their ink.
- Choose the characters to export: all, ASCII, Latin-1 or your own list; every file shrinks
  (a clock font, 12 characters: 2.7 KB of WOFF2 instead of 20.8 KB).
- "Use it in": the exact lines for Godot, Phaser, LÖVE, libGDX, Arduino, U8g2, ESPHome, LVGL and
  the web, with your file names and sizes, ready to copy.
- The library's family zips now hold BMFont and Arduino files for every font.

## 0.6.0 (December 2026)

- Fixed: a TTF or WOFF2 exported from a font with more than about 8,000 characters (Korean,
  Chinese, Japanese, Unifont) had a broken character map and Chrome refused it. The map is now
  written as ranges, with a format 12 table that also reaches characters beyond the first
  65,536 (emoji, rare CJK).
- WOFF2 from the command line is now compressed with Brotli: about ten times smaller than the
  TTF (Spleen 8x16: 133 KB to 14 KB). In the editor, library fonts download as these files.
- A home page at tristanulrich.github.io/hashfont/ that says what hashfont is, instead of a
  redirect, with a sitemap, a 404 page and llms.txt.
- The library website: one page per family with its facts measured on the pixels, a live
  sample in the font itself, direct downloads (WOFF2, TTF, a zip per family), sixteen lists by
  writing system and by use, structured data and a sitemap with true dates.

## 0.5.0 (December 2026)

- Compare two to four library fonts on the same line of your text (`#compare/a,b`), with
  their heights, weights, widths and licenses side by side.
- Download a whole family (every size and style) as one `.zip` from its page.
- The star now shows: filled and gold when a font is in your favorites.
- The library is one tap away on a phone, and the editor offers "Start from a free font".
- The library has a plain website: one page per family with its specimen, a sitemap.
- The library: 488 fonts in 167 families (1,309,971 glyphs). New: Shinonome, M+ Bitmap, k8x12,
  MaruMinya, NegaTape and NegaClip (Japanese), Baekmuk and Moeum (Korean), Efont Unicode, GB Song
  and Fangsong, Abacus 11 (Chinese), Newspaper Arabic, Fairfax, Matrix and Micro Misc. Each font
  shows a sample in the script it is made for.
- Security: a line of the source file can no longer freeze the page (comment parsing is now
  linear, lines over 2,000 characters are ignored); a share link is refused above 4 MB of
  text and keeps your previous work as a version; sizes in the file must be whole numbers;
  font names are cleaned before they go into exported CSS, BDF and YAFF files; library links
  must be https; PNG and BDF imports have size limits; the library refuses pull requests
  that touch anything but a font's three files.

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
