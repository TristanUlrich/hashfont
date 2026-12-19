# The hashfont format

A whole font is one text file. You can read it, edit it in any editor and review it in a
pull request, and an AI agent can write it.

## An example

```
// Lines starting with // are notes.

name        Carreau
author      Tristan Ulrich
license     OFL-1.1
version     1.0
ascent      11     // rows above the baseline, accents included
descent     2      // rows below the baseline
cap-height  8
x-height    6
spacing     2      // empty columns between two glyphs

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

acute:
......
......
..##..
.##...
......
......
......
......
......
......
......
......
......

// e, E, T, o and space are drawn the same way as A.

é = e + acute
É = E + acute

kern T o -1
```

## The rules

1. **A filled pixel is `#`, an empty one is `.`.** Nothing else in a row.
2. **A glyph starts with its name and a colon.** The name is the character itself
   (`A:`, `é:`, `#:`, `::`), `space:` for the space, or any word for a part that is not
   a character (`acute:`, `dotless-i:`).
3. **Every glyph has the full height of the line**: `ascent + descent` rows. The baseline
   runs under row number `ascent`. Writing every row, empty ones included, means what you
   see is exactly where the pixel lands.
4. **The width of a glyph is the length of its rows**, all equal. Its advance (the room
   it takes in a line) is its width plus `spacing`.
5. **Accented letters are composed**: `é = e + acute` centres the mark above the letter.
   A mark drawn above the x-height rises with a taller letter, so `É = E + acute` needs nothing
   more. `up N`, `down N`, `left N`, `right N` move it; `up` or `down` sets its height by hand.
6. **Kerning** pulls two glyphs closer (or apart): `kern T o -1`. A group names several
   glyphs at once, `@round = o c e d q`, and kerns them all: `kern T @round -1`. A pair
   written glyph by glyph wins over its group; `kern T e 0` cancels the group for that pair.
7. **Notes** start with `//`, at the start of a line or after a value.
8. A blank line between glyphs is optional and recommended.

## Settings

| Key | Meaning |
|---|---|
| `name` | Family name of the font |
| `author`, `license`, `version` | Written into the exported font files |
| `ascent` | Rows above the baseline, accents included |
| `descent` | Rows below the baseline |
| `cap-height` | Height of capitals, in rows |
| `x-height` | Height of lowercase letters such as x |
| `spacing` | Empty columns added after every glyph |
| `fixed-width` | Optional. The width every glyph should have, for monospace fonts: the editor draws it as a guide and the check lists glyphs of another width |

The keys follow the names used by [YAFF](https://github.com/robhagemans/monobit/blob/master/YAFF.md),
the closest open text format for bitmap fonts. YAFF writes ink as `@` because `#` starts
a comment there; hashfont exports YAFF so a font can reach the sixty formats monobit
converts to.

## Why this shape

- **Readable**: the file is a picture of the font.
- **Reviewable**: one glyph per block, one row per line, so `git diff` shows the glyph
  and the row that changed.
- **Mergeable**: two people editing two glyphs never touch the same lines.
- **Writable by agents**: a language model edits text reliably; `hashfont check --json`
  tells it what to fix, with line numbers.
