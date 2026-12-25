"""python3 -m unittest discover python/tests"""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parents[1] / "src"))
from hashfont import Font

SOURCE = """name   Tiny  // a comment
ascent 5
descent 0
x-height 3
cap-height 5
spacing 1
@round = o c
kern T @round -1
kern T c 0

T:
###
.#.
.#.
.#.
.#.

o:
...
...
###
#.#
###

c:
..
..
##
#.
##

space:
..
..
..
..
..

acute:
.#
#.
..
..
..

ó = o + acute up 0
"""


class TestFont(unittest.TestCase):
    font = Font(SOURCE)

    def test_settings(self):
        self.assertEqual((self.font.name, self.font.height, self.font.spacing), ("Tiny", 5, 1))

    def test_group_kerning_and_exception(self):
        self.assertEqual([p.x for p in self.font.layout("To")], [0, 3])
        self.assertEqual([p.x for p in self.font.layout("Tc")], [0, 4])

    def test_composed(self):
        self.assertEqual(self.font.glyph("ó"), ("..#", ".#.", "###", "#.#", "###"))

    def test_missing(self):
        self.assertNotIn("Z", self.font)
        self.assertTrue(self.font.layout("Z")[0].missing)

    def test_width_wrap_lines(self):
        self.assertEqual(self.font.width(""), 0)
        self.assertEqual(self.font.width("oo"), 7)
        self.assertEqual(self.font.wrap("oo oo\noo", 8), ["oo", "oo", "oo"])
        self.assertEqual(max(y for _, y in self.font.pixels("o\no")), 10)


if __name__ == "__main__":
    unittest.main()
