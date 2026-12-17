# Working on hashfont with an AI agent

- Fonts are plain text files (`fonts/*.txt`). The format is documented in `docs/FORMAT.md`.
- `node cli/hashfont.mjs edit fonts/carreau.txt` opens the editor live-synced with the file.
- `node cli/hashfont.mjs check <font> --json` must report zero errors before you commit.
- `node cli/hashfont.mjs render <font> "text" -o out.png` lets you look at your work.
- No dependencies: do not add packages. Code lives in `core/` (shared), `app/` (editor),
  `cli/` (commands), `mcp/` (the MCP server, see `docs/MCP.md`; test it with
  `node mcp/essai.mjs`). The skill for end users is `skill/SKILL.md`.
