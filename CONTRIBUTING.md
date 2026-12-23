# Contributing to hashfont

hashfont has no dependencies and no build step. Please keep it that way.

The code's names and comments are in French; issues, pull requests and the docs are in English.
Write in either language.

## Run it

```sh
node cli/hashfont.mjs edit fonts/carreau.txt
```

Or serve the repository with any static server and open `app/`.

## Where things are

- `core/` reads, checks, composes and exports fonts. The editor and the command line share
  it, and it runs in browsers and in Node.
- `app/` is the editor (plain HTML, CSS and modules).
- `cli/` has the commands (`edit`, `check`, `render`, `build`, `import`, `style`, `diff`, `mcp`).
- `mcp/` is the server for AI agents; `node mcp/essai.mjs` runs its tests (add
  `HASHFONT_ESSAI_RESEAU=1` to include the library tools, which need the network).
- `fonts/` has the demo font, Carreau, and `docs/FORMAT.md` describes the file format.

## Before you open a pull request

```sh
node cli/hashfont.mjs check fonts/carreau.txt
node cli/hashfont.mjs build fonts/carreau.txt -o /tmp/hashfont-test
```

Both must succeed. Keep pull requests small. Say what changes for the person drawing a font,
and add a screenshot if the editor looks different.

## Fonts

Demo fonts are welcome under the SIL Open Font License 1.1. Put the license line in the file
(`license OFL-1.1`).
