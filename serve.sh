#!/usr/bin/env bash
# Serves the game at http://localhost:8080
# Usage: ./serve.sh
cd "$(dirname "$0")"
echo ""
echo "  Crary Bear: After Dark — http://localhost:8080"
echo "  Press Ctrl+C to stop."
echo ""
python3 -m http.server 8080
