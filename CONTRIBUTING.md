# Contributing to hashfont

Thank you for helping. hashfont has no dependencies and no build step, and it should stay
that way.

## Run it

```sh
node cli/hashfont.mjs edit fonts/carreau.txt
```

Or serve the repository with any static server and open `app/`.

## Where things are

- `core/` reads, checks, composes and exports fonts. It is shared by the editor and the
  command line, and runs in browsers and in Node.
- `app/` is the editor (plain HTML, CSS and modules).
- `cli/` holds the commands (`edit`, `check`, `render`, `build`).
- `fonts/` holds the demo fonts, `docs/FORMAT.md` the file format.

## Before you open a pull request

```sh
node cli/hashfont.mjs check fonts/carreau.txt
node cli/hashfont.mjs build fonts/carreau.txt -o /tmp/hashfont-test
```

Both must succeed. Keep pull requests small, describe what changes for the person drawing
a font, and add a screenshot when the editor looks different.

## Fonts

New demo fonts are welcome under the SIL Open Font License 1.1. Include the font's
license line in the file (`license OFL-1.1`).
