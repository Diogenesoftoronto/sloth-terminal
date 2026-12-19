#!/bin/sh
# Start the loop on the title so clients without animation see the launch command.
set -eu
film=${1:-trailer/Firefly.mp4}
ffmpeg -v error -y -ss 69.8 -t 1.43 -i "$film" -i "$film" -an \
  -filter_complex "[0:v]setpts=PTS-STARTPTS[title];[1:v]select='between(t,3.8,6.83)+between(t,8.93,11.7)+between(t,18.14,21.4)+between(t,32.54,38.45)+between(t,46.5,48.25)+between(t,51.0,56.86)+between(t,60.62,63.12)+between(t,67.46,69.77)',setpts=N/(30*TB)[reel];[title][reel]concat=n=2:v=1:a=0,setpts=N/(47*TB),fps=13,scale=800:450:flags=lanczos" \
  -c:v libwebp_anim -loop 0 -quality 70 -compression_level 5 "${2:-trailer/Firefly.webp}"
