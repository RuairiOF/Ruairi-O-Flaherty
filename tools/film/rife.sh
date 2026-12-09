#!/bin/zsh
# RIFE 2x in-betweens for the film's 24 fps masters (rife-v4.6, default mode, the settings the first cut was checked
# with at 1:1). Output: 2n PNG files for n masters; file j + 1 is 48 fps frame j (file 2k + 1 is master k) and the
# last file is not used. Runs the binary kept with the film project, writing only to the output folder.
#   tools/film/rife.sh <masters folder> <output folder>
set -euo pipefail
src=${1:?masters folder}
out=${2:?output folder}
bin=~/Projects/homepage-film/tools/rife-ncnn-vulkan-20221029-macos
mkdir -p "$out"
cd "$bin"
./rife-ncnn-vulkan -i "$src" -o "$out" -m rife-v4.6
echo "$(ls "$out" | wc -l | tr -d ' ') files in $out"
