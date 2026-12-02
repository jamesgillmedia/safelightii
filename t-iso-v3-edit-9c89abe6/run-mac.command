#!/bin/bash
# double-click on a Mac: serves this folder and opens the site with the editor available
cd "$(dirname "$0")"
(sleep 1; open "http://localhost:8080/?owner=1") &
python3 -m http.server 8080
