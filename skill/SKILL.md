---
name: hashfont
description: Draw, fix and export pixel fonts written as plain text (# = filled pixel, . = empty). Use when the user wants a pixel font, a bitmap font, a retro or game font, or wants to change letters of an existing .txt font made with hashfont.
---

# hashfont

A hashfont font is one text file. Every glyph is a block: its name, a colon, then one
row per pixel row, `#` for filled and `.` for empty. All glyphs have the same number of
rows (`ascent + descent`). The baseline sits under row number `ascent`.

```
A:
......
......
......
.####.
##..##
##..##
##..##
######
##..##
##..##
##..##
......
......
```

## How to work

1. **Show the person the editor first** so they can draw alongside you:
   `npx hashfont edit font.txt` (opens the browser, live-synced with the file).
   Every edit you write to the file appears there within a second, and every pixel
   they draw is written back to the file. Re-read the file before each edit.
2. **Edit the file directly.** Change a pixel by changing one character. Keep every
   row of a glyph the same length, and every glyph at the font's full height.
3. **Check after every change:** `npx hashfont check font.txt --json`. Fix every
   `error`, then the `warn` lines. Each problem gives a line number and the glyph.
4. **Look at what you drew:** `npx hashfont render font.txt "Sample text" -o out.png --scale 4`,
   then open the PNG. Judge spacing with `nnonoonn` and `HHOHOOHH`, then real words.
5. **Export:** `npx hashfont build font.txt -o dist` writes TTF, WOFF2, BDF, YAFF and a
   CSS snippet.

## Rules that keep a font good

- Draw `n o H O` first; they set the stem width, the round shapes and the spacing.
- Same stem width everywhere (one or two pixels), same corner style for all rounds.
- Capitals sit on the baseline and reach `cap-height`; lowercase reaches `x-height`.
- Accented letters are composed, never redrawn: `é = e + acute`, `É = E + acute up 2`.
  Draw each mark once.
- Kerning is one line: `kern T o -1` pulls `o` one pixel closer after `T`.
- Do not change the font's metrics (`ascent`, `descent`) without asking: every glyph
  depends on them.
