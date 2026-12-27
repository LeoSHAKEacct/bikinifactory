# Test photos with a place and a date in them: 25 in each of three cities, nine days apart. Two of three show only houses, so the app has to look for the faces. python3 photos.py <folder>
import os, struct, sys, datetime
here = os.path.dirname(os.path.abspath(__file__)); demo = os.path.join(here, '../../demo'); out = sys.argv[1]; os.makedirs(out, exist_ok=True)
def exif(lat, lon, when):
    # Two directories: the main one points to the date (Exif) and the place (GPS)
    def rat(x): d = int(x); m = int((x - d) * 60); s = round(((x - d) * 60 - m) * 6000); return struct.pack('>6I', d, 1, m, 1, s, 100)
    date = when.strftime('%Y:%m:%d %H:%M:%S').encode() + b'\0'
    main, ex, gps = 8, 8 + 2 + 3 * 12 + 4, 8 + 42 + 2 + 12 + 4; data = gps + 2 + 4 * 12 + 4
    e = lambda tag, kind, n, v: struct.pack('>HHI', tag, kind, n) + v
    u = lambda x: struct.pack('>I', x)
    t = b'MM\0*' + u(8)
    t += struct.pack('>H', 3) + e(0x0132, 2, 20, u(data)) + e(0x8769, 4, 1, u(ex)) + e(0x8825, 4, 1, u(gps)) + u(0)
    t += struct.pack('>H', 1) + e(0x9003, 2, 20, u(data)) + u(0)
    t += struct.pack('>H', 4) + e(1, 2, 2, (b'N' if lat >= 0 else b'S') + b'\0\0\0') + e(2, 5, 3, u(data + 20)) + e(3, 2, 2, (b'E' if lon >= 0 else b'W') + b'\0\0\0') + e(4, 5, 3, u(data + 44)) + u(0)
    t += date + rat(abs(lat)) + rat(abs(lon))
    return b'\xff\xe1' + struct.pack('>H', len(t) + 8) + b'Exif\0\0' + t
pics = sorted(f for f in os.listdir(demo) if f.endswith('.jpg'))
for c, (lat, lon, year) in enumerate([(52.52, 13.405, 2012), (38.72, -9.14, 2016), (48.857, 2.352, 2021)]):
    faces = [open(os.path.join(demo, pics[c * 3 + k]), 'rb').read() for k in range(3)]; houses = open(os.path.join(here, 'noface.jpg'), 'rb').read()
    for i in range(25):
        src = faces[i // 3 % 3] if i % 3 == 0 else houses
        when = datetime.datetime(year, 3, 1, 12) + datetime.timedelta(days=9 * i)
        # A different comment in each, so the phone doesn't take them for copies
        name = f'{year}-{i:02}.jpg'; note = name.encode()
        open(os.path.join(out, name), 'wb').write(src[:2] + exif(lat, lon, when) + b'\xff\xfe' + struct.pack('>H', len(note) + 2) + note + src[2:])
