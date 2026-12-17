#!/usr/bin/env bash
#
# Adds "Update board pages" to your app menu (and Desktop), so refreshing
# every board page and opening the preview is one click.
# Run once:  tools/board/add-desktop-button.sh
# Remove:    rm ~/.local/share/applications/board-pages.desktop ~/Desktop/board-pages.desktop

set -euo pipefail
blog="$(cd "$(dirname "$0")/../.." && pwd)"

# A terminal stays open so you can read what happened.
if command -v gnome-terminal >/dev/null; then
  term="gnome-terminal --"
else
  term="x-terminal-emulator -e"
fi

launcher="[Desktop Entry]
Type=Application
Name=Update board pages
Comment=Rebuild every KiCad board page on the blog and open the preview
Icon=kicad
Terminal=false
Exec=$term bash -c 'cd \"$blog\" && (sleep 8 && xdg-open http://127.0.0.1:4000 >/dev/null 2>&1 &) ; tools/board/make-board.sh --all --serve; echo; read -p \"Press Enter to close\"'
"

mkdir -p ~/.local/share/applications
printf '%s' "$launcher" > ~/.local/share/applications/board-pages.desktop
chmod +x ~/.local/share/applications/board-pages.desktop

if [[ -d ~/Desktop ]]; then
  printf '%s' "$launcher" > ~/Desktop/board-pages.desktop
  chmod +x ~/Desktop/board-pages.desktop
  gio set ~/Desktop/board-pages.desktop metadata::trusted true 2>/dev/null || true
fi

echo "Added 'Update board pages' to the app menu and the Desktop."
echo "On the Desktop icon you may need: right-click > Allow Launching (once)."
