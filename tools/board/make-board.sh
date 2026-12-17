#!/usr/bin/env bash
#
# One command to make or refresh a board page.
#
#   tools/board/make-board.sh beewatch-mk2            # update the page and build the site
#   tools/board/make-board.sh beewatch-mk2 --serve    # ... then open a preview at http://127.0.0.1:4000
#   tools/board/make-board.sh --all                   # update every board in tools/board/boards/
#
# Add --offline to skip fetching the latest files from GitHub.
# Everything is explained in docs/board-pages.md.

set -euo pipefail
cd "$(dirname "$0")/../.."

serve=false
extra=()
boards=()
for arg in "$@"; do
  case "$arg" in
    --serve) serve=true ;;
    --offline) extra+=(--offline) ;;
    --all)
      for f in tools/board/boards/*.yml; do
        name="$(basename "$f" .yml)"
        [[ $name == _* ]] || boards+=("$name")
      done
      ;;
    -h | --help) sed -n '3,10p' "$0"; exit 0 ;;
    *) boards+=("$arg") ;;
  esac
done

if [[ ${#boards[@]} -eq 0 ]]; then
  echo "Which board? Choose one of:"
  ls tools/board/boards/ | grep -v '^_' | sed 's/\.yml$//; s/^/   /'
  exit 1
fi

for b in "${boards[@]}"; do
  python3 tools/board/make_board.py "$b" "${extra[@]}"
  echo
done

if $serve; then
  echo "Preview: http://127.0.0.1:4000  (Ctrl+C to stop)"
  bundle exec jekyll serve -l -H 127.0.0.1
else
  echo "Building the site to check it..."
  bundle exec jekyll build --quiet
  echo "Site built without errors. Run with --serve to look at it in the browser."
fi
