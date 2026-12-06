# Security

`hashfont edit` starts a small server on 127.0.0.1. It serves only the editor files and
the one font file you named. Each run creates a random key that only the page it opens
knows; requests without it are refused, as are requests from another host or origin.
`--lan` opens the server to your network: use it only on a network you trust.

The editor in the browser stores your work in your browser's storage only. Nothing is
sent anywhere.

If you find a security problem, report it privately with
[private vulnerability reporting](https://github.com/TristanUlrich/hashfont/security/advisories/new)
rather than in a public issue. You get an answer within a week; please allow time for a fix
before publishing details.

The site sets a Content Security Policy that allows only its own scripts, collects no data and
sets no cookie: see the [legal notice and privacy](https://tristanulrich.github.io/hashfont/legal.html).
