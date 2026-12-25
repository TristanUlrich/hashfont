# hashfont for Python

Reads [hashfont](https://github.com/TristanUlrich/hashfont) pixel fonts, which are plain text files of `#` and `.`, and draws text with them. One file, no dependencies. Pillow is only needed for `draw`.

![GAME OVER in Jersey 10 and Score 004120 in monogram, drawn by the code below](https://raw.githubusercontent.com/TristanUlrich/hashfont/main/python/example.png)

```sh
pip install "git+https://github.com/TristanUlrich/hashfont#subdirectory=python"
```

```python
from PIL import Image
from hashfont import Font

screen = Image.new("RGB", (640, 200), "#1b1d3a")

title = Font("jersey-10.txt")
title.draw(screen, (40, 28), "GAME OVER", "#ffe94d", scale=6)

small = Font("monogram.txt")
small.draw(screen, (40, 118), "Score 004120", "#f3f3ee", scale=4)
```

## Get a font

The [library](https://tristanulrich.github.io/hashfont-library/) has 631 free fonts in this format. Open a font there and download its `.txt`, or, with Node installed:

```sh
npx hashfont get jersey-10 monogram
```

The license comes with the font. To draw your own, use the [editor](https://tristanulrich.github.io/hashfont/app/).

## Without Pillow

`pixels` gives the position of every filled pixel, so it works with any screen or library.

```python
# pygame
for x, y in font.pixels("Hello"):
    surface.fill("white", (20 + x * 3, 20 + y * 3, 3, 3))
```

## Reference

| | |
|---|---|
| `Font(path)` | Reads a font file. Also takes the text of a font. |
| `font.draw(image, (x, y), text, fill, scale=1, line_gap=1)` | Draws on a Pillow image. |
| `font.pixels(text, line_gap=1)` | Every filled pixel, as `(x, y)`. |
| `font.width(text)` | Width of one line, in font pixels. |
| `font.wrap(text, width)` | Cuts a text into lines, between words. |
| `font.layout(text)` | Each character with its position, its rows, and whether the font lacks it. |
| `font.glyph(char)` | The rows of a character, or `None`. |
| `char in font` | Whether the font draws it. |
| `font.height`, `font.ascent`, `font.descent`, `font.spacing` | Sizes, in pixels. |
| `font.name`, `font.author`, `font.license`, `font.meta` | What the file says about the font. |

Accented letters built from parts, kerning pairs and kerning groups give the same pixels as the editor. A character the font lacks is drawn as a hollow box. Text runs left to right, one box per character: Arabic letters are not joined.

MIT license. Each font has its own.
