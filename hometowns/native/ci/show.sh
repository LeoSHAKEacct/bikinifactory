#!/bin/bash
# Prints the pictures, small, into the build log as text: "PIC name", base64, "END"
cd "$1" 2>/dev/null || exit 0
command -v sips > /dev/null || pip install -q pillow --break-system-packages
for f in *.png; do
  [ -s "$f" ] || continue
  if command -v sips > /dev/null; then sips -Z 1100 -s format jpeg -s formatOptions 60 "$f" --out small.jpg > /dev/null
  else python3 -c "import sys; from PIL import Image; i = Image.open(sys.argv[1]).convert('RGB'); i.thumbnail((1100, 1100)); i.save('small.jpg', quality=60)" "$f"; fi || continue
  echo "PIC ${f%.png}"; base64 < small.jpg | fold -w 3000; echo END
done
