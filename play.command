#!/bin/zsh
cd "$(dirname "$0")"
PORT=8899
IP=$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || echo "localhost")
echo "============================================"
echo "  CHRONO KNIGHT — 16-Bit 3D Action Arena"
echo "============================================"
echo "  Laptop URL : http://localhost:${PORT}/"
echo "  iPad URL   : http://${IP}:${PORT}/"
echo "  (Make sure iPad is on the same Wi-Fi)"
echo "  Press Ctrl+C to stop the server."
echo "============================================"
open "http://localhost:${PORT}/"
python3 -m http.server ${PORT} --bind 0.0.0.0
