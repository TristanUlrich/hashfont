# Security

`hashfont edit` starts a small server on 127.0.0.1. It serves the editor files, the demo
fonts and the one font file you named, and passes library requests on to the public library
site. Each run creates a random key that only the page it opens
knows; requests without it are refused, as are requests from another host or origin.
`--lan` opens the server to your network: use it only on a network you trust.

`hashfont mcp`, the server for AI agents, reads and writes only inside one folder (`--root`,
`HASHFONT_ROOT` or the current folder), refuses paths that leave it, symbolic links included,
and reaches the network only to read the public font library, with size limits.

The editor in the browser stores your work in your browser's storage only. Nothing is
sent anywhere.

If you find a security problem, report it privately with
[private vulnerability reporting](https://github.com/TristanUlrich/hashfont/security/advisories/new)
rather than in a public issue. You get an answer within a week; please allow time for a fix
before publishing details.

The site sets a Content Security Policy that allows only its own scripts, collects no data and
sets no cookie: see the [legal notice and privacy](https://tristanulrich.github.io/hashfont/legal.html).
