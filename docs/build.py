"""Build the portal: concatenate src/*.js into assets/app.js (one closure, classic script, works from
file:// and GitHub Pages) and subset the icon font to the icons the code uses.
Requires fontTools for the icon subset: pip install fonttools brotli."""
import glob, os, re, sys
here = os.path.dirname(os.path.abspath(__file__))
parts = sorted(glob.glob(os.path.join(here, "src", "*.js")))
app = "".join(open(p, encoding="utf-8").read() for p in parts)
open(os.path.join(here, "assets", "app.js"), "w", encoding="utf-8").write(app)
print(f"assets/app.js built from {len(parts)} modules ({len(app) // 1024} KB)")
if "--icons" in sys.argv:   # needs the full Tabler webfont: npm i @tabler/icons-webfont@3.19.0
    from fontTools import subset
    from fontTools.ttLib import TTFont
    base = os.path.join(here, "node_modules", "@tabler", "icons-webfont", "dist")
    css = open(os.path.join(base, "tabler-icons-outline.min.css")).read()
    glyph = dict(re.findall(r'\.ti-([a-z0-9-]+):before\{content:"\\([0-9a-f]+)"\}', css))
    src = app + open(os.path.join(here, "index.html")).read()
    used = sorted(t for t in set(re.findall(r'"([a-z0-9-]+)"', src)) if t in glyph)
    opts = subset.Options(); opts.layout_features = []; opts.drop_tables += ["GSUB", "GPOS", "GDEF"]
    f = TTFont(os.path.join(base, "fonts", "tabler-icons-outline.ttf"), lazy=True)
    s = subset.Subsetter(opts); s.populate(unicodes=[int(glyph[u], 16) for u in used]); s.subset(f); f.flavor = "woff2"
    f.save(os.path.join(here, "assets", "vendor", "tabler", "fonts", "tabler-icons-subset.woff2"))
    head = css[:css.index(".ti-")]; i = head.index("src:"); j = head.index("}", i)
    head = head[:i] + 'src:url("./fonts/tabler-icons-subset.woff2") format("woff2")' + head[j:]
    open(os.path.join(here, "assets", "vendor", "tabler", "tabler-icons-subset.css"), "w").write(head + "".join('.ti-%s:before{content:"\\%s"}' % (u, glyph[u]) for u in used))
    print(f"icon font subset: {len(used)} icons")
