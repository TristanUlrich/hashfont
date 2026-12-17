# hashfont for AI agents (MCP)

hashfont ships an [MCP](https://modelcontextprotocol.io) server. Once it is set up, your agent
(Claude Code, Claude Desktop, Cursor, VS Code, Codex...) can create a font, draw glyphs, look at
what it drew, check it, and export TTF, WOFF2, BDF and the other formats, all with the same code
as the editor. You can keep the editor open next to it and draw at the same time.

It runs on your machine, reads and writes only inside one folder, and needs Node 18 or later.
Nothing to install beyond that: `npx` fetches hashfont the first time.

## Set it up

The server starts with `npx -y hashfont mcp`. It works on the fonts of the folder it is started
in; add `--root /path/to/folder` to choose another one.

**Claude Code**, from your project folder:

```sh
claude mcp add hashfont -- npx -y hashfont mcp
```

**Cursor**, in `.cursor/mcp.json` at the root of the project:

```json
{
  "mcpServers": {
    "hashfont": {
      "command": "npx",
      "args": ["-y", "hashfont", "mcp", "--root", "${workspaceFolder}"]
    }
  }
}
```

**VS Code** (Copilot), in `.vscode/mcp.json`:

```json
{
  "servers": {
    "hashfont": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "hashfont", "mcp", "--root", "${workspaceFolder}"]
    }
  }
}
```

**Claude Desktop**, in `claude_desktop_config.json` (Settings, Developer, Edit Config). The app
does not start servers in a project, so give the folder:

```json
{
  "mcpServers": {
    "hashfont": {
      "command": "npx",
      "args": ["-y", "hashfont", "mcp", "--root", "/Users/you/fonts"]
    }
  }
}
```

**Codex**, once for all projects, with the folder:

```sh
codex mcp add hashfont -- npx -y hashfont mcp --root /Users/you/fonts
```

or in `~/.codex/config.toml`:

```toml
[mcp_servers.hashfont]
command = "npx"
args = ["-y", "hashfont", "mcp", "--root", "/Users/you/fonts"]
```

On Windows, write the folder as `"C:\\Users\\you\\fonts"` in JSON. If an app cannot find `npx`
(Node installed with nvm, or a desktop app that does not read your shell), give its full path
as the command: `which npx` on macOS and Linux, `where npx` on Windows.

Instead of `--root`, the folder can come from the `HASHFONT_ROOT` environment variable.

The server writes its workspace folder on its error output when it starts, and every refused
path names it: if your agent says a file is outside the workspace, add `--root`.

## What the agent can do

| Tool | What it does |
|---|---|
| `create_font` | A new font from a preset (`micro` 3×5, `classic` 5×7, `console` 8×8, `detail16`, `display24`, `fine32`) or your own metrics: every Basic Latin glyph ready to draw, or only the characters you need, monospace if you want |
| `read_font` | Settings, version, glyph list, language coverage, check summary, and the rows of the glyphs asked for |
| `write_glyphs` | Draw or redraw glyphs, row by row, or start one from a copy of another; returns the pixels added and removed and the check of what changed |
| `transform_glyphs` | Shift, mirror, flip, invert, clear, embolden, widen, narrow or trim several glyphs at once |
| `compose_glyphs` | Build accented letters from a letter and a mark (`é = e + acute`), or add every common one at once |
| `delete_glyphs`, `rename_glyph` | Delete glyphs, or every glyph not drawn yet; compositions and kerning follow a rename |
| `restore_version` | Undo: list the versions the server has seen while it runs, and go back to one |
| `set_metrics` | Name, author, license, cap height, x-height, spacing, monospace width, ascent and descent |
| `set_kerning` | Kerning pairs, in pixels |
| `check_font` | Every problem with its line, glyph and what to fix, and the hardware the font fits (PICO-8, Game Boy, Playdate...) |
| `render` | A PNG of text set in the font, or a sheet of glyphs with their boxes and baseline, so the agent sees its work |
| `compare_fonts` | What changed since a git revision or another file, glyph by glyph, in text and as an image |
| `derive_style` | Bold, italic, outline or wide, as a new font file |
| `export_font` | TTF, WOFF2, CSS, BDF, YAFF, BMFont, Adafruit GFX, Minecraft, Playdate, TI-84 |
| `import_font` | From BDF, YAFF, BMFont or a sprite sheet PNG |
| `merge_fonts` | Take the glyphs a font lacks from another font of the same height |
| `search_library`, `get_library_font` | Find a free font in the [library](https://tristanulrich.github.io/hashfont-library/) and start from it, license included |
| `open_editor` | Open the file in the editor in your browser, live: you see each change and can draw too |

It also gives two documents (`hashfont://docs/format`, the format; `hashfont://docs/guide`, how to
draw a good pixel font) and three prompts: `new_font`, `review_font` and `convert_font`.

## Working together

Ask the agent to open the editor first. Every change it writes shows up on the sheet within a
second, and what you draw is saved to the same file. `read_font` returns a `version`; the agent
passes it back when it writes, and the server refuses the change if you drew something in
between, so neither of you overwrites the other.

```
Open the editor on hud.txt, then draw the digits 0 to 9 for a racing game HUD,
7 px tall, all the same width. Render them and fix what looks off before you stop.
```

## Safety

- Files are read and written only inside the workspace folder. Paths are resolved, symbolic
  links included, before anything is opened.
- Writes are atomic: a font is never left half written, even if the editor is reading it.
- Fonts are only ever `.txt` files, and glyph names are checked so a name cannot add lines to
  the file. Images are size-capped before they are drawn.
- The only network access is the public library, and only for `search_library` and
  `get_library_font`, with size limits on every download. Set `HASHFONT_LIBRARY_URL` to use a copy of the library instead.
- Tools are marked read-only or destructive, so clients that ask before a change know which is
  which.

## Protocol

stdio transport, JSON-RPC one message per line. The server answers both generations of clients:
those that open with `initialize` (protocol versions 2025-11-25, 2025-06-18, 2025-03-26 and
2024-11-05) and stateless clients of the 2026-07-28 specification, which open with
`server/discover`. Every tool declares an input and an output schema, returns readable text and
structured content, and reports mistakes as tool errors that say how to fix the call. No
dependencies.

To try it by hand:

```sh
npx @modelcontextprotocol/inspector npx -y hashfont mcp
```
