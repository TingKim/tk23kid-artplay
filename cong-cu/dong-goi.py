#!/usr/bin/env python3
"""Đóng gói TK23KID ArtPlay để chạy độc lập (web + app Android).
Cách dùng: python3 cong-cu/dong-goi.py <thư mục ArtPlay tải từ Claude>
Kết quả nằm ở docs/. Chỉ tăng số bản trong docs/ban.txt khi có tệp đổi, app sẽ tự tải phần đổi."""
import hashlib, os, re, shutil, sys, time
KHO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VAO, RA, THEM = sys.argv[1], os.path.join(KHO, 'docs'), os.path.join(KHO, 'cong-cu', 'them')
APP_TOI_THIEU = 1
DUOI = {'.html', '.js', '.json', '.webp', '.png', '.jpg', '.svg', '.mp3', '.woff2', '.css', '.txt', '.glb'}

def thay(s, cu, moi):
    assert s.count(cu) == 1, f'không thấy đúng một chỗ: {cu[:70]!r} ({s.count(cu)})'
    return s.replace(cu, moi)

def sua_trang(s):
    return re.sub(r'<meta name="claude:search"[^>]*>\n?', '', s)

def sua_chinh(s):
    s = sua_trang(s)
    s = re.sub(r'<link rel="preconnect"[^>]*>\n?', '', s)
    s, n = re.subn(r'<link href="https://fonts\.googleapis\.com[^>]*>', '<link href="chu/chu.css" rel="stylesheet">\n<link rel="icon" href="bia/bieu-tuong.png">', s); assert n == 1
    # điện thoại có WebView cũ chưa hiểu svh
    s, n = re.subn(r'height:clamp\((\d+)px,(\d+)svh,(\d+)px\)', r'height:clamp(\1px,\2vh,\3px);height:clamp(\1px,\2svh,\3px)', s); assert n == 2
    s = thay(s, 'đã chỉnh cao độ.</footer>', 'đã chỉnh cao độ.<br><a href="rieng-tu.html">Quyền riêng tư</a><a href="giay-phep.html">Giấy phép</a></footer>\n<button id="banMoi" hidden>Có trò chơi mới, chạm để mở</button>')
    s = thay(s, 'footer b{color:#fff}', 'footer b{color:#fff}footer a{display:inline-block;color:#fff;padding:12px 18px 12px 0}\n#banMoi{position:fixed;left:50%;transform:translateX(-50%);bottom:max(16px,env(safe-area-inset-bottom));z-index:15;border:0;border-radius:14px;min-height:56px;padding:4px 24px;background:var(--hoang);color:var(--muc);font:800 19px/1.2 "Baloo 2","Be Vietnam Pro",sans-serif;box-shadow:0 5px 0 #b98a2e,0 12px 26px #0006;width:max-content;max-width:94vw}#banMoi[hidden]{display:none}')
    s = thay(s, "addEventListener('hashchange', theoDuong); theoDuong();", "addEventListener('hashchange', theoDuong); theoDuong();\n  // app Android gọi hai hàm này: phím Quay lại và báo có bản mới\n  window.tkLui = () => { if (man.hidden) return 0; location.hash = 'chon-tro'; dong(); return 1; };\n  window.tkBanMoi = () => { $('#banMoi').hidden = false; }; $('#banMoi').onclick = () => location.replace('index.html');")
    return s

def ds(goc):
    for r, _, fs in os.walk(goc):
        for f in fs:
            yield os.path.relpath(os.path.join(r, f), goc).replace(os.sep, '/')

tep = {}
for goc in (VAO, THEM):
    for p in ds(goc):
        if os.path.splitext(p)[1] not in DUOI: continue
        assert re.fullmatch(r'[a-z0-9][a-z0-9._/-]*', p) and '..' not in p, p
        b = open(os.path.join(goc, p), 'rb').read()
        if goc == VAO and p.endswith('.html'):
            b = (sua_chinh if p == 'index.html' else sua_trang)(b.decode()).encode()
        tep[p] = b
ngoai = [p for p, b in tep.items() if p.endswith(('.html', '.js', '.css')) and p != 'three.min.js' and re.search(rb'''(src|href)=["']https?:|fetch\(["'`]https?:|url\(["']?https?:''', b)]
assert not ngoai, f'còn gọi ra ngoài: {ngoai}'
dong = [f'{hashlib.sha256(b).hexdigest()} {len(b)} {p}' for p, b in sorted(tep.items())]
cu = os.path.join(RA, 'ban.txt'); truoc = open(cu, encoding='utf8').read().splitlines() if os.path.exists(cu) else []
if truoc[3:] == dong: print('Không có gì đổi, giữ', truoc[1]); sys.exit()
ban = max(int(time.strftime('%Y%m%d%H%M', time.gmtime(time.time() + 7 * 3600))), int(truoc[1].split()[1]) + 1 if truoc else 0)
for p in list(ds(RA)):
    if p not in tep and p not in ('ban.txt', '.nojekyll'): os.remove(os.path.join(RA, p))
for p, b in tep.items():
    d = os.path.join(RA, p); os.makedirs(os.path.dirname(d), exist_ok=True); open(d, 'wb').write(b)
open(os.path.join(RA, '.nojekyll'), 'w').close()
open(cu, 'w', encoding='utf8', newline='\n').write('\n'.join(['TK-ARTPLAY 1', f'ban {ban}', f'app {APP_TOI_THIEU}'] + dong) + '\n')
print(f'Bản {ban}: {len(tep)} tệp, {sum(map(len, tep.values())) / 1e6:.1f} MB')
