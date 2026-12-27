#!/bin/bash
# Prints the pictures, small, into the build log as text: "PIC name", base64, "END"
cd "$1" 2>/dev/null || exit 0
for f in *.png; do
  [ -s "$f" ] || continue
  if command -v sips > /dev/null; then sips -Z 1100 -s format jpeg -s formatOptions 60 "$f" --out small.jpg > /dev/null; else convert "$f" -resize x1100 -quality 60 small.jpg 2>/dev/null || python3 -c "print('no convert')"; fi
  echo "PIC ${f%.png}"; base64 < small.jpg | fold -w 3000; echo END
done
