#!/bin/sh
# Draws the changed glyphs of every font a pull request touches and posts them as one comment,
# updated in place on each push. The pull request's files are only read as data: nothing from
# it is run, so this is safe under pull_request_target for pull requests from forks.
set -e
[ -n "$PR" ] || { echo "hashfont diff runs on pull requests."; exit 0; }
git fetch -q --no-tags --depth=1 origin "$BASE" "+refs/pull/$PR/head:refs/remotes/pr/head"
T=$(mktemp -d)
MARK='<!-- hashfont-diff -->'
printf '%s\n### Glyphs changed in this pull request\n\n' "$MARK" > "$T/body.md"
n=0
git diff --name-only "$BASE" "$HEAD" -- "$FONTS" > "$T/files"
while IFS= read -r f; do
  git show "$HEAD:$f" > "$T/new.txt" 2>/dev/null || : > "$T/new.txt"
  git show "$BASE:$f" > "$T/old.txt" 2>/dev/null || : > "$T/old.txt"
  # only files that are fonts on one side or the other
  grep -qE '^[^#.[:space:]].*:$' "$T/new.txt" "$T/old.txt" || continue
  node "$CLI" diff "$T/old.txt" "$T/new.txt" --markdown --name "$f" >> "$T/body.md"
  n=$((n + 1))
done < "$T/files"
[ "$n" -gt 0 ] || { echo "No font changed."; exit 0; }
# GitHub refuses comments over 65 536 characters
if [ "$(wc -c < "$T/body.md")" -gt 60000 ]; then
  head -c 60000 "$T/body.md" > "$T/cut.md"; printf '\n```\n\nThe rest is too long for a comment: run `hashfont diff` locally.\n' >> "$T/cut.md"; mv "$T/cut.md" "$T/body.md"
fi
id=$(gh api "repos/$REPO/issues/$PR/comments" --paginate --jq ".[] | select(.body | startswith(\"$MARK\")) | .id" | head -1)
if [ -n "$id" ]; then gh api -X PATCH "repos/$REPO/issues/comments/$id" -F body=@"$T/body.md" > /dev/null
else gh api "repos/$REPO/issues/$PR/comments" -F body=@"$T/body.md" > /dev/null; fi
echo "Commented on $n font(s)."
