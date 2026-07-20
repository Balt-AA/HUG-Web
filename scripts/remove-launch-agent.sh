#!/bin/zsh
set -euo pipefail

LABEL="com.webhug.server"
PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"
launchctl bootout "gui/$UID/$LABEL" 2>/dev/null || true
rm -f "$PLIST"
echo "[Web-HUG] 자동 시작 제거 완료"
