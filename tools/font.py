# 从得意黑里只抽出这个游戏用到的字，合并成一个小字体文件。字没变就不重做。
import sys, re, glob, os, hashlib, tempfile
from fontTools import subset, merge
from fontTools.ttLib import TTFont
d = sys.argv[1]; root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
text = ''.join(open(f, encoding='utf8').read() for f in glob.glob(d + '/src/**/*.js*', recursive=True) + [d + '/index.html'])
chars = sorted(set(c for c in text if ord(c) > 0x2000 or c.isalnum()) | set('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ '))
sig = hashlib.md5(''.join(chars).encode()).hexdigest(); out = d + '/assets/head.woff2'; mark = d + '/assets/head.sig'
if os.path.exists(out) and os.path.exists(mark) and open(mark).read() == sig: sys.exit()
need = set(map(ord, chars)); parts = []; tmp = tempfile.mkdtemp()
for f in sorted(glob.glob(root + '/node_modules/cn-fontsource-smiley-sans-oblique-regular/*.woff2')):
    t = TTFont(f); have = need & set(t.getBestCmap());
    if not have: continue
    need -= have; o = subset.Options(); o.layout_features = []; o.hinting = False; o.drop_tables += ['GSUB', 'GPOS', 'GDEF', 'DSIG', 'vhea', 'vmtx', 'VORG', 'BASE', 'meta']
    s = subset.Subsetter(o); s.populate(unicodes=have); s.subset(t); t.flavor = None; p = f'{tmp}/{len(parts)}.ttf'; t.save(p); parts.append(p)
m = merge.Merger().merge(parts); m.flavor = 'woff2'; os.makedirs(d + '/assets', exist_ok=True); m.save(out); open(mark, 'w').write(sig)
print('字体', len(chars), '字，缺', len(need), '，', os.path.getsize(out) // 1024, 'KB')
