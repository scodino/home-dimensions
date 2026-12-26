# Draws the 128 px plugin icon (no dependencies).
import zlib, struct, sys
N, K = 128, 4
def inside(x, y):
    r = 26; cx = min(max(x, r), N - r); cy = min(max(y, r), N - r)
    if (x - cx) ** 2 + (y - cy) ** 2 > r * r: return None
    ink = (180, 72, 30); wall = (91, 85, 74)
    if 26 <= x <= 102 and 62 <= y <= 98 and not (33 <= x <= 95 and 69 <= y <= 91): return wall
    if (24.5 <= x <= 27.5 or 100.5 <= x <= 103.5) and 28 <= y <= 54: return ink
    if 39 <= x <= 89 and 39.5 <= y <= 42.5: return ink
    if 27 <= x <= 41 and abs(y - 41) <= (x - 27) * 0.5: return ink
    if 87 <= x <= 101 and abs(y - 41) <= (101 - x) * 0.5: return ink
    return (246, 241, 231)
rows = b''
for j in range(N):
    rows += b'\0'
    for i in range(N):
        c = [inside(i + (a + .5) / K, j + (b + .5) / K) for a in range(K) for b in range(K)]; h = [q for q in c if q]
        rows += bytes([sum(q[k] for q in h) // len(h) for k in range(3)] + [255 * len(h) // len(c)]) if h else b'\0\0\0\0'
ch = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d))
open(sys.argv[1], 'wb').write(b'\x89PNG\r\n\x1a\n' + ch(b'IHDR', struct.pack('>IIBBBBB', N, N, 8, 6, 0, 0, 0)) + ch(b'IDAT', zlib.compress(rows, 9)) + ch(b'IEND', b''))
