"""Screenshot the archive in headless Edge and fail on console errors.

uv run --with playwright python tools/shoot.py --url http://localhost:8765/ --out shots [--steps persp,top,...] [--mobile]
Steps: view names (persp top front eye), drawings (plan elev side), zones (z1..z10), 'page' (full page).
"""
import argparse, sys
from pathlib import Path
from playwright.sync_api import sync_playwright

ap = argparse.ArgumentParser()
ap.add_argument('--url', default='http://localhost:8765/')
ap.add_argument('--out', default='shots')
ap.add_argument('--steps', default='persp,top,front,eye,plan,elev,side,z1,z3,z7,page')
ap.add_argument('--mobile', action='store_true')
ap.add_argument('--wait', type=int, default=2500)
a = ap.parse_args()
out = Path(a.out); out.mkdir(exist_ok=True)
errors = []
with sync_playwright() as p:
    b = p.chromium.launch(channel='msedge', args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'])
    vp = {'width': 390, 'height': 844} if a.mobile else {'width': 1600, 'height': 1000}
    pg = b.new_page(viewport=vp, device_scale_factor=1)
    pg.on('console', lambda m: m.type == 'error' and errors.append(m.text))
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.on('requestfailed', lambda r: errors.append('request failed ' + r.url))
    pg.goto(a.url, wait_until='networkidle', timeout=120000)
    pg.wait_for_function('window.__booth', timeout=60000)
    pg.wait_for_timeout(3000)
    tag = 'm_' if a.mobile else ''
    for s in a.steps.split(','):
        if s == 'page':
            pg.screenshot(path=str(out / f'{tag}page.png'), full_page=True); continue
        if s in ('persp', 'top', 'front', 'eye'):
            pg.evaluate(f"__booth.setDrawing(null); __booth.setView('{s}')")
        elif s in ('plan', 'elev', 'side'):
            pg.evaluate(f"__booth.setDrawing('{s}')")
        elif s.startswith('z'):
            pg.evaluate(f"__booth.setZone('{s[1:]}')")
        pg.wait_for_timeout(a.wait)
        pg.locator('#view').screenshot(path=str(out / f'{tag}{s}.png'))
    b.close()
print('\n'.join(errors) or 'no console errors')
sys.exit(1 if errors else 0)
