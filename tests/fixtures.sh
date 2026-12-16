#!/bin/bash
set -e
python tests/fixtures.py /tmp/media
cd /tmp/media
ffmpeg -loglevel error -y -stream_loop -1 -i voice.wav -t 30 thirty.wav
for t in 30 60 300 600; do
 flags=()
 if [ "$t" = 60 ]; then flags=(-an); fi
 ffmpeg -y -loglevel error -stream_loop -1 -i board.mp4 -vf scale=1920:1080 -c:v libx264 -threads 4 -preset ultrafast -t "$t" "${flags[@]}" "$t.mp4"
done
