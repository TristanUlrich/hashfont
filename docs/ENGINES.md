# Use your font in an engine or on a screen

hashfont exports one font to many targets. This page gives the exact steps for each. In the
editor, **Export > Use it in** shows the same lines with your file names and sizes filled in.

A pixel font is sharp only at **whole multiples of its height**: a 16 px font at 16, 32 or
48 px. Everywhere below, pick the size that way and turn smoothing or filtering off.

| Target | File from Export | Checked how |
|---|---|---|
| Godot 4 | BMFont: `.fnt` + `_0.png` | format read by Godot's BMFont importer |
| Phaser 3 | BMFont: `.xml` + `_0.png` | loaded and drawn in Phaser 3.80 (`outils/moteurs/phaser.html`) |
| LÖVE | BMFont: `.fnt` + `_0.png` | text drawn back from the exported files |
| libGDX, MonoGame, Defold, Cocos | BMFont: `.fnt` + `_0.png` | same format |
| Unity, GameMaker | TTF | standard TrueType |
| Arduino, ESP32 (Adafruit GFX) | `.h` | glyphs redrawn with the library's own drawing rule |
| U8g2 | BDF, converted with `bdfconv` | |
| ESPHome | BDF | |
| LVGL | TTF, converted with `lv_font_conv` | |
| Web | WOFF2 + CSS | loaded in Chrome on 166 library pages |
| Minecraft (Java Edition) | Resource pack `.zip` | pack read back, every glyph compared pixel by pixel with the source (`outils/essai-cibles.mjs`) |
| Playdate | `.fnt` + table PNG | read back, glyph table compared with the source |
| TI-84 Plus CE | Windows `.FNT` for convfont | header and glyphs read back; passed through convfont when it is installed |

## Godot 4

1. Put `myfont.fnt` and `myfont_0.png` in the project.
2. Project Settings > Rendering > Textures > Canvas Textures > Default Texture Filter: **Nearest**. With a TTF, also turn off Antialiasing and Subpixel Positioning in its Import tab.
3. On a Label: Theme Overrides > Fonts > Font: `myfont.fnt`; Font Sizes: the font's height.

```gdscript
$Label.add_theme_font_override("font", load("res://myfont.fnt"))
```

## Phaser 3

```js
const config = { pixelArt: true /* ... */ };

preload() {
  this.load.bitmapFont('myfont', 'myfont_0.png', 'myfont.xml');
}
create() {
  this.add.bitmapText(8, 8, 'myfont', 'Hello', 16);
}
```

## LÖVE

```lua
love.graphics.setDefaultFilter("nearest", "nearest")
local font = love.graphics.newFont("myfont.fnt")
function love.draw()
  love.graphics.setFont(font)
  love.graphics.print("Hello", 8, 8)
end
```

## libGDX

```java
BitmapFont font = new BitmapFont(Gdx.files.internal("myfont.fnt"));
font.getRegion().getTexture().setFilter(Texture.TextureFilter.Nearest, Texture.TextureFilter.Nearest);
```

## Arduino and ESP32 (Adafruit GFX)

Works with every display driven by Adafruit GFX: SSD1306, SH1106, ST7735, ST7789, ILI9341 and
more. Glyphs are cropped to their ink to save flash memory. Under Export, **Characters** keeps
only what you print (a clock: `0123456789:`), and the header shrinks to match.

```cpp
#include <Adafruit_GFX.h>
#include "myfont.h"

display.setFont(&MyFont16);
display.setCursor(0, 12);   // the cursor is the baseline, not the top of the text
display.print("Hello");
hashfontPrint(display, "Café");   // accented text
display.display();
```

The variable name and the baseline are written at the top of the `.h` file.

Accents: the header carries every character of the font up to U+00FF (é, ü, ñ, ß, ç...). Adafruit
GFX draws one byte per character, and a sketch stores "é" as two UTF-8 bytes, so
`display.print("Café")` draws the wrong glyphs. `hashfontPrint(display, text)`, in the same `.h`,
decodes UTF-8 and draws each character with its glyph; characters past U+00FF print as `?`.

## U8g2

```sh
bdfconv -f 1 -m '32-127' -n my_font -o my_font.c myfont.bdf
```

```cpp
u8g2.setFont(my_font);
u8g2.drawStr(0, 12, "Hello");
```

## ESPHome

```yaml
font:
  - file: "myfont.bdf"
    id: pixel
display:
  - platform: ...
    lambda: |-
      it.print(0, 0, id(pixel), "Hello");
```

## LVGL

```sh
npx lv_font_conv --font myfont.ttf --size 16 --bpp 1 --no-compress --format lvgl --range 0x20-0x7E -o myfont.c
```

## Web

```css
@font-face {
  font-family: "My Font";
  src: url("myfont.woff2") format("woff2");
  font-display: swap;
}
.pixel { font-family: "My Font", monospace; font-size: 32px; -webkit-font-smoothing: none; }
```

## Minecraft (Java Edition)

1. Export **Minecraft**: a resource pack `.zip` whose font replaces the game's default font.
2. Put the `.zip` in the `resourcepacks` folder of your Minecraft folder (Options > Resource
   Packs > Open Pack Folder).
3. Turn it on in Options > Resource Packs. Characters the font lacks fall back to the game's font.

## Playdate

1. Export **Playdate**: `myfont.fnt` and its table image `myfont-table-W-H.png`. Keep both
   together in your project's source folder, for example `source/fonts/`.
2. In Lua:

```lua
local font = playdate.graphics.font.new("fonts/myfont")
playdate.graphics.setFont(font)
playdate.graphics.drawText("Hello", 8, 8)
```

## TI-84 Plus CE

1. Export **TI-84 Plus CE**: a Windows `.FNT` file.
2. Convert it with convfont (from the CE C toolchain), then load it with FontLibC:

```sh
convfont -o carray -f myfont.fnt myfont.inc
```

The check under Export says whether the font fits: 256 characters at most, each up to 24 px
wide.

## Something missing?

Playdate, PICO-8 and others are not exported yet. Tell us which one you need in an
[issue](https://github.com/TristanUlrich/hashfont/issues).
