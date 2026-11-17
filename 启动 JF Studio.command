#!/bin/zsh
cd -- "${0:A:h}"
export PATH="/usr/local/bin:/opt/homebrew/bin:$PATH"
if curl -fsS http://127.0.0.1:4317/ >/dev/null 2>&1; then
  open http://127.0.0.1:4317
  exit 0
fi
(sleep 2; open http://127.0.0.1:4317) &
export START_AGENT_HARNESS=app-server
npm start
