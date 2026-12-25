"""Read hashfont pixel fonts (plain text files of # and .) and draw text with them.

    from hashfont import Font
    font = Font("cozette.txt")
    font.draw(image, (8, 8), "Hello", fill="black", scale=2)   # a Pillow image
    for x, y in font.pixels("Hello"): ...                      # or anything else
"""
import re
from collections import namedtuple
from pathlib import Path

__all__ = ["Font", "Placed"]
__version__ = "0.1.0"

Placed = namedtuple("Placed", "char x rows missing")
Placed.__doc__ = "A character of a line: its column, its rows of # and ., and whether the font lacks it."

_ROW = re.compile(r"[#.]+\Z")
_SIZES = {"ascent", "descent", "cap-height", "x-height", "spacing", "fixed-width"}


def _strip_comment(line):
    # a comment starts the line, or follows a space
    at = line.find("//")
    if at >= 0 and not line[:at].strip():
        return ""
    while at >= 0:
        if line[at - 1] in " \t":
            return line[:at]
        at = line.find("//", at + 1)
    return line


class Font:
    """A hashfont font. `source` is a path, or the text of the font itself."""

    def __init__(self, source):
        text = str(source)
        if isinstance(source, Path) or "\n" not in text:
            text = Path(source).read_text(encoding="utf-8")
        self.meta, self._drawn, self._composed, self._kern, self._cache = {}, {}, {}, {}, {}
        self._read(text)
        self.name = str(self.meta.get("name", ""))
        self.author = str(self.meta.get("author", ""))
        self.license = str(self.meta.get("license", ""))
        self.ascent = self.meta.get("ascent") or 9
        self.descent = self.meta.get("descent", 2)
        self.spacing = self.meta.get("spacing", 1)
        self.height = self.ascent + self.descent

    def _read(self, text):
        current, groups, kerns = None, {}, []
        for raw in text.split("\n"):
            # nearly every line of a font is a row: settle it first
            if current is not None and raw and len(raw) <= 2000 and not raw.strip("#."):
                current.append(raw)
                continue
            line = _strip_comment(raw).strip() if len(raw) <= 2000 else ""
            if not line:
                current = None
                continue
            if current is not None:
                typo = not re.search(r"[\s:=@]", line) and re.search(r"[#.]", line)
                if _ROW.match(line) or (typo and (not current or len(current[0]) == len(line))):
                    current.append(line)
                    continue
            if line.endswith(":") and len(line) > 1:
                current = self._drawn[line[:-1].rstrip()] = []
                continue
            current = None
            if m := re.match(r"@([\w-]+)\s*=\s*([^+]*)\Z", line):
                groups[m[1]] = m[2].split()
            elif m := re.match(r"(\S+)\s*=\s*(.+)\Z", line):
                self._composed[m[1]] = [self._part(p) for p in m[2].split("+")]
            elif m := re.match(r"kern\s+(\S+)\s+(\S+)\s+(-?\d+)\Z", line):
                kerns.append((m[1], m[2], int(m[3])))
            elif m := re.match(r"([a-z-]+)\s+(.+)\Z", line):
                key, value = m[1], m[2]
                number = int(value) if re.match(r"-?\d+\Z", value) else None
                if key not in _SIZES:
                    self.meta[key] = value if number is None else number
                elif number is not None and 0 <= number <= 1000:
                    self.meta[key] = number
        # pairs written with groups first; a pair written letter by letter wins
        def is_group(n):
            return len(n) > 1 and n[0] == "@"

        for a, b, v in sorted(kerns, key=lambda k: not (is_group(k[0]) or is_group(k[1]))):
            for x in groups.get(a[1:], []) if is_group(a) else [a]:
                for y in groups.get(b[1:], []) if is_group(b) else [b]:
                    self._kern[x, y] = v

    @staticmethod
    def _part(text):
        words = text.split()
        dx = dy = 0
        placed = False
        for word, n in zip(words[1::2], words[2::2]):
            if not re.match(r"-?\d+\Z", n):
                continue
            n = int(n)
            if word in ("up", "down"):
                dy += -n if word == "up" else n
                placed = True
            elif word in ("left", "right"):
                dx += -n if word == "left" else n
        return (words[0] if words else ""), dx, dy, placed

    def __contains__(self, char):
        return self.glyph(char) is not None

    def __repr__(self):
        return f"<hashfont.Font {self.name!r}, {self.height} px>"

    def glyph(self, char, _depth=0):
        """The rows of a character, as strings of # and ., or None when the font does not draw it."""
        char = "space" if char in (" ", "\u00a0") else char
        if char in self._cache:
            return self._cache[char]
        rows = self._drawn.get(char)
        if rows is None and char in self._composed and _depth <= 3:
            rows = self._compose(self._composed[char], _depth + 1)
        rows = tuple(rows) if rows else None
        if not _depth:
            self._cache[char] = rows
        return rows

    def _compose(self, parts, depth):
        base = self.glyph(parts[0][0], depth)
        if not base:
            return None
        width, out = len(base[0]), [list(r) for r in base]
        for name, dx, dy, placed in parts[1:]:
            mark = self.glyph(name, depth)
            if not mark:
                continue
            left = (width - len(mark[0]) + 1) // 2 + dx
            if not placed:
                dy += self._lift(out, mark)
            for y, row in enumerate(mark):
                for x, value in enumerate(row):
                    if value == "#" and 0 <= y + dy < len(out) and 0 <= x + left < width:
                        out[y + dy][x + left] = "#"
        return ["".join(r) for r in out]

    def _lift(self, letter, mark):
        # a mark drawn above the x-height rises over a taller letter
        x_height = self.meta.get("x-height")
        inked = [y for y, r in enumerate(mark) if "#" in r]
        top = next((y for y, r in enumerate(letter) if "#" in r), None)
        if not x_height or not inked or top is None:
            return 0
        x_line, low = (self.meta.get("ascent") or 9) - x_height, inked[-1]
        if low >= x_line:
            return 0
        return -max(0, low - (top - 1 - min(1, x_line - 1 - low)))

    def layout(self, text):
        """Place one line of text: a list of Placed(char, x, rows, missing), kerning included."""
        out, x, previous = [], 0, None
        for char in text:
            name = "space" if char in (" ", "\u00a0") else char
            rows = self.glyph(char)
            missing = rows is None
            if missing:
                rows = self._missing()
            x += self._kern.get((previous, name), 0) if previous else 0
            out.append(Placed(char, x, rows, missing))
            x += len(rows[0]) + self.spacing
            previous = name
        return out

    def _missing(self):
        # the hollow box of old screens
        top = self.ascent - (self.meta.get("cap-height") or 7) + 2
        return tuple("####" if y in (top, self.ascent - 1) else "#..#" if top < y < self.ascent else "...." for y in range(self.height))

    def width(self, text):
        """The width of a line of text, in font pixels."""
        line = self.layout(text)
        return max(0, line[-1].x + len(line[-1].rows[0])) if line else 0

    def wrap(self, text, width):
        """Cut a text into lines no wider than `width` font pixels, between words. \\n starts a line."""
        lines = []
        for paragraph in text.split("\n"):
            line = ""
            for word in paragraph.split(" "):
                longer = f"{line} {word}" if line else word
                if line and self.width(longer) > width:
                    lines.append(line)
                    line = word
                else:
                    line = longer
            lines.append(line)
        return lines

    def pixels(self, text, line_gap=1):
        """Every filled pixel of a text, as (x, y). \\n starts a new line."""
        for n, line in enumerate(text.split("\n")):
            top = n * (self.height + line_gap)
            for placed in self.layout(line):
                for y, row in enumerate(placed.rows):
                    for x, value in enumerate(row):
                        if value == "#":
                            yield placed.x + x, top + y

    def draw(self, image, xy, text, fill=0, scale=1, line_gap=1):
        """Draw a text on a Pillow image, its top left corner at `xy`. Pixels outside are ignored."""
        if scale < 1 or scale != int(scale):
            raise ValueError("scale is a whole number: 1, 2, 3...")
        for x, y in self.pixels(text, line_gap):
            left, top = xy[0] + x * scale, xy[1] + y * scale
            image.paste(fill, (left, top, left + scale, top + scale))
