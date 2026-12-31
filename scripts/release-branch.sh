#!/bin/bash
# Makes the `release` branch anew: the plugin as Pi loads it, without a package.json. With one, Pi runs npm for its
# dependencies, there or not, and the Pi Roam Mac app has no npm. Run by .github/workflows/release-branch.yml.
set -euo pipefail
cd "$(dirname "$0")/.."
from=""
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir "$work/files"
git archive "HEAD:$from" | tar x -C "$work/files"
for each in README.md LICENSE docs; do
	[ -e "$work/files/$each" ] || ! git cat-file -e "HEAD:$each" 2>/dev/null || git archive HEAD "$each" | tar x -C "$work/files"
done
(cd "$work/files" && rm -rf package.json package-lock.json tsconfig.json biome.json .gitignore .github scripts test)
[ -f "$work/files/plugin.json" ] || { echo "no plugin.json"; exit 1; }
tree=$(GIT_INDEX_FILE="$work/index" GIT_WORK_TREE="$work/files" sh -c 'git add -A -f . && git write-tree')
before=$(git ls-remote origin refs/heads/release | cut -f1)
if [ -n "$before" ]; then
	git fetch -q origin release
	[ "$(git rev-parse "$before^{tree}")" != "$tree" ] || { echo "release is up to date"; exit 0; }
fi
made=$(git commit-tree "$tree" ${before:+-p "$before"} -m "$(git log -1 --format=%s)")
git push -q origin "$made:refs/heads/${1:-release}"
echo "release: $made"
