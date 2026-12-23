#!/usr/bin/env python3
"""Chỉ dùng khi chạy thử: biến docs/ thành một 'bản cũ' thiếu trò Phố hai tiệm, để xem app có tự tải trò mới không."""
import hashlib
d = open('docs/ban.txt', encoding='utf8').read().splitlines()
t = open('docs/index.html', encoding='utf8').read() + '<!-- ban cu -->\n'
open('docs/index.html', 'w', encoding='utf8', newline='\n').write(t); b = t.encode()
ra = []
for l in d[3:]:
    p = l.split(' ', 2)[2]
    if p.startswith('hai-tiem/'): continue
    ra.append(f'{hashlib.sha256(b).hexdigest()} {len(b)} index.html' if p == 'index.html' else l)
open('docs/ban.txt', 'w', encoding='utf8', newline='\n').write('\n'.join([d[0], 'ban 1', d[2]] + ra) + '\n')
