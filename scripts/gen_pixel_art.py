#!/usr/bin/env python3
"""Deterministic pixel-art generator for XMAS Dark Punk v2 (T10).
Uses Pillow only. No manual PNG edits: regenerate via this script.
Palette locked to project 6 colors + transparent (binary alpha).
"""
from __future__ import annotations
from PIL import Image
import os, json, math

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "public", "assets", "pixel")
os.makedirs(OUT, exist_ok=True)

P = {
    "deepNight": (10, 10, 15, 255),      # #0a0a0f
    "electricBlue": (0, 255, 255, 255),   # #00ffff
    "pulsePink": (255, 0, 255, 255),      # #ff00ff
    "goldenGlow": (255, 217, 61, 255),    # #ffd93d
    "festiveRed": (255, 107, 107, 255),   # #ff6b6b
    "softSnow": (255, 255, 255, 255),     # #ffffff
    "T": (0, 0, 0, 0),
}
N = P["deepNight"]; B = P["electricBlue"]; M = P["pulsePink"]
G = P["goldenGlow"]; R = P["festiveRed"]; W = P["softSnow"]; T = P["T"]

def canvas(w,h,fill=T):
    return Image.new("RGBA",(w,h),fill)

def put(img,x,y,c):
    if 0 <= x < img.size[0] and 0 <= y < img.size[1]:
        img.putpixel((x,y),c)

def ensure_binary_alpha(img: Image.Image) -> Image.Image:
    px = img.load()
    for y in range(img.size[1]):
        for x in range(img.size[0]):
            r,g,b,a = px[x,y]
            px[x,y] = (r,g,b,255 if a >= 128 else 0)
    return img

def save(img, name):
    img = ensure_binary_alpha(img)
    path = os.path.join(OUT, name)
    img.save(path)
    print("wrote", name, img.size)
    return path

def make_contact_sheet(frames, cols, name, bg=(10,10,15,255), pad=2):
    if not frames: return
    fw,fh = frames[0].size
    rows = math.ceil(len(frames)/cols)
    w = cols*fw + (cols+1)*pad
    h = rows*fh + (rows+1)*pad
    sheet = Image.new("RGBA",(w,h),bg)
    for i,fr in enumerate(frames):
        r0 = i // cols
        c0 = i % cols
        x = pad + c0*(fw+pad)
        y = pad + r0*(fh+pad)
        sheet.alpha_composite(fr,(x,y))
    save(sheet, name)


def draw_farmer(direction: str, frame: int, moving: bool) -> Image.Image:
    img = canvas(16,20,T)
    for x in range(4,12): put(img,x,19,N) # solid shadow
    bob = 0
    leg = 0
    if moving:
        bob = [0,-1,0,-1][frame % 4]
        leg = [0,1,0,-1][frame % 4]
    ly = 15 + bob
    ry = 15 + bob
    if moving:
        if leg == 1:
            ly = 14 + bob; ry = 16 + bob
        elif leg == -1:
            ly = 16 + bob; ry = 14 + bob
    # legs/pants + boots
    for y in range(ly, ly+2):
        put(img,6,y,N); put(img,7,y,N)
    put(img,6,ly+2,R); put(img,7,ly+2,R)
    for y in range(ry, ry+2):
        put(img,9,y,N); put(img,10,y,N)
    put(img,9,ry+2,R); put(img,10,ry+2,R)
    # torso/jacket
    ty = 10 + bob
    for y in range(ty, ty+4):
        for x in range(5,12):
            put(img,x,y,B if (x==5 or x==11 or y==ty) else M)
    put(img,8,ty,G)
    put(img,7,ty+1,N); put(img,9,ty+1,N)
    # arms
    ay = 11 + bob
    swing = leg
    la = ay + (swing if moving else 0)
    for y in range(la, la+3): put(img,4,y,B)
    put(img,4,la+3,G)
    ra = ay - (swing if moving else 0)
    for y in range(ra, ra+3): put(img,12,y,B)
    put(img,12,ra+3,G)
    # head
    hy = 5 + bob
    put(img,7,hy+4,W); put(img,8,hy+4,W)
    for y in range(hy+1, hy+4):
        for x in range(6,10): put(img,x,y,W)
    if direction == 'down':
        put(img,6,hy+2,N); put(img,9,hy+2,N); put(img,8,hy+3,R)
    elif direction == 'up':
        put(img,6,hy+2,B); put(img,9,hy+2,B)
    else:
        put(img,9,hy+2,N); put(img,8,hy+2,W)
    # hat
    for x in range(5,11): put(img,x,hy,N)
    for x in range(4,12): put(img,x,hy+1,B if x%2==0 else M)
    put(img,6,hy,G); put(img,7,hy,G); put(img,8,hy,G)
    if direction == 'up':
        put(img,6,ty+1,G); put(img,9,ty+1,G)
    if direction == 'side':
        put(img,5,ty+1,N); put(img,5,ty+2,N)
    return ensure_binary_alpha(img)

def generate_farmer():
    frames = {}
    for direction in ['down','up','side']:
        frames[f'farmer_{direction}_idle'] = draw_farmer(direction,0,False)
        for i in range(4):
            frames[f'farmer_{direction}_walk_{i}'] = draw_farmer(direction,i,True)
    for name,img in frames.items(): save(img, f"{name}.png")
    order = []
    for direction in ['down','side','up']:
        order.append(frames[f'farmer_{direction}_idle'])
        for i in range(4): order.append(frames[f'farmer_{direction}_walk_{i}'])
    make_contact_sheet(order, 5, "_contact_farmer.png")
    meta = {"frameSize":[16,20], "directions":["down","side","up"], "walkFrames":4, "frames": list(frames.keys())}
    with open(os.path.join(OUT, "farmer_meta.json"), "w", encoding="utf-8") as f:
        json.dump(meta, f, indent=2)
    return frames


def make_iso_tile(base_color, edge_color, inner_color=None):
    img = canvas(24,12,T)
    hw,hh = 12.0,6.0
    cx,cy = 11.5,5.5
    for y in range(12):
        for x in range(24):
            dx = abs(x - cx) / hw
            dy = abs(y - cy) / hh
            if dx + dy <= 1.0:
                img.putpixel((x,y), base_color)
    for y in range(12):
        for x in range(24):
            dx = abs(x - cx) / hw
            dy = abs(y - cy) / hh
            if 0.82 < dx + dy <= 1.0:
                img.putpixel((x,y), edge_color)
    if inner_color:
        for y in range(12):
            for x in range(24):
                dx = abs(x - cx) / hw
                dy = abs(y - cy) / hh
                if dx + dy <= 0.55:
                    img.putpixel((x,y), inner_color)
    return ensure_binary_alpha(img)

def make_crop(seed: str, stage: str):
    img = canvas(24,24,T)
    soil = make_iso_tile((10,10,15,255), (255,107,107,255), (10,10,15,255))
    img.alpha_composite(soil,(0,10))
    stem = G if seed == 'neon' else B
    leaf = B if seed == 'neon' else G
    fruit = R if seed == 'neon' else M
    glow = B if seed == 'neon' else G
    if stage == 'growing0':
        # small sprout (clearly planted)
        for y in range(9,13): put(img,12,y,stem); put(img,11,y,N)
        put(img,10,9,leaf); put(img,11,8,leaf); put(img,12,7,glow); put(img,13,8,leaf); put(img,14,9,leaf)
        put(img,12,10,W)
    elif stage == 'growing1':
        # mature plant (after the SECOND watering + day): taller, wider, fruit visible.
        for y in range(3,13): put(img,12,y,stem); put(img,11,y,N)
        # wide leaf canopy (clearly bigger than the small sprout)
        for x,y in [(8,7),(9,6),(10,5),(11,4),(13,4),(14,5),(15,6),(16,7),
                    (9,9),(10,8),(14,8),(15,9),(8,10),(16,10)]:
            put(img,x,y,leaf)
        put(img,12,2,glow); put(img,11,3,glow); put(img,13,3,glow)
        # two visible fruits so the player sees progress toward harvest
        for y in range(6,9):
            for x in range(9,12): put(img,x,y,fruit)
        for y in range(6,9):
            for x in range(13,16): put(img,x,y,fruit)
        put(img,9,6,W); put(img,10,6,W); put(img,13,6,W); put(img,14,6,W)
        put(img,10,11,leaf); put(img,14,11,leaf)
    else:
        # ready/harvestable (big fruit + sparkle)
        for y in range(5,13): put(img,12,y,stem); put(img,11,y,N)
        for x,y in [(9,9),(10,8),(14,8),(15,9),(9,11),(15,11)]:
            put(img,x,y,leaf)
        # fruit body
        for y in range(3,9):
            for x in range(9,16):
                put(img,x,y,fruit)
        # fruit shading/highlights
        for x in range(10,15): put(img,x,3,G)
        put(img,10,5,W); put(img,11,5,W); put(img,10,6,W)
        put(img,14,7,N); put(img,15,6,N)
        # sparkle to signal READY
        put(img,7,2,W); put(img,17,3,W); put(img,8,4,glow); put(img,16,5,glow)
    return ensure_binary_alpha(img)

def make_water_overlay(stage: int):
    """Distinct watering overlays: stage 1 = first watering, stage 2 = second watering."""
    img = canvas(24,24,T)
    if stage <= 1:
        # First watering: small cyan droplets on the sides, calm surface ripple.
        drops = [(5,13),(6,12),(7,13),(16,13),(17,12),(18,13),(11,15),(12,15),(13,15)]
        for x,y in drops: put(img,x,y,B)
        for x,y in [(6,13),(17,13),(12,15)]: put(img,x,y,W)
        # thin cyan ripple above the soil
        for x in range(8,16): put(img,x,10,B)
        put(img,10,9,W); put(img,13,9,W)
    else:
        # Second watering: larger magenta/cyan splash + sparkle, clearly different.
        drops = [(4,13),(5,12),(6,11),(7,12),(8,13),(15,13),(16,12),(17,11),(18,12),(19,13),(10,15),(11,16),(12,15),(13,16),(14,15)]
        for x,y in drops: put(img,x,y,B)
        for x,y in [(5,12),(6,12),(17,12),(18,12),(11,15),(13,15)]: put(img,x,y,M)
        for x,y in [(6,11),(17,11),(12,16)]: put(img,x,y,W)
        # bright double ripple with a star sparkle
        for x in range(7,17): put(img,x,9,B)
        for x in range(9,15): put(img,x,8,M)
        put(img,8,7,W); put(img,9,8,W); put(img,10,7,W)
        put(img,16,7,W); put(img,15,8,W); put(img,14,7,W)
    return ensure_binary_alpha(img)


def make_planted_pixels():
    """Subtle sowing pixels on the plot: a buried seed + tiny soil specks."""
    img = canvas(24,24,T)
    # buried seed (minimum visual signal for the first step)
    for x,y in [(11,13),(12,14),(13,13)]: put(img,x,y,G)
    put(img,12,12,B)  # tiny sprout spark
    # soil specks around the seed
    for x,y in [(8,15),(10,17),(15,16),(17,14),(9,12),(16,12)]: put(img,x,y,R)
    for x,y in [(9,16),(15,14),(11,16),(14,15)]: put(img,x,y,N)
    return ensure_binary_alpha(img)


def make_icon_seed(seed: str):
    img = canvas(16,16,T)
    bg = B if seed == 'neon' else M
    accent = M if seed == 'neon' else B
    for y in range(4,13):
        for x in range(4,12): put(img,x,y,bg)
    for x in range(5,11): put(img,x,3,bg)
    for y in range(5,11): put(img,5,y,W)
    put(img,7,7,N); put(img,8,7,N); put(img,7,8,N); put(img,8,8,accent)
    put(img,7,10,G)
    for y in range(4,13): put(img,3,y,N); put(img,12,y,N)
    for x in range(4,12): put(img,x,13,N)
    return ensure_binary_alpha(img)

def make_icon_product(pid: str):
    img = canvas(16,16,T)
    # Distinct silhouettes per harvested product (palette-locked).
    if pid == 'apple':
        # Round red apple + stem + leaf + highlight.
        for y in range(6,13):
            for x in range(5,12): put(img,x,y,R)
        for x in range(6,11): put(img,x,5,R)
        for x in range(6,11): put(img,x,13,N)
        put(img,5,12,N); put(img,11,12,N)
        put(img,8,4,N); put(img,8,3,G)
        put(img,9,4,G); put(img,10,5,G)
        put(img,6,7,W); put(img,7,7,W); put(img,6,8,W)
        put(img,9,10,N)
    elif pid == 'grape':
        # Purple grape cluster + cyan leaf/stem (distinct from apple).
        grapes = [(7,6),(9,6),(6,8),(8,8),(10,8),(7,10),(9,10),(8,12)]
        for (x,y) in grapes:
            put(img,x,y,M); put(img,x+1-1,y,M)
        # reinforce cluster body
        for (x,y) in [(7,6),(8,6),(9,6),(6,8),(7,8),(8,8),(9,8),(10,8),(7,10),(8,10),(9,10),(8,12)]:
            put(img,x,y,M)
        # highlights / shadow
        for (x,y) in [(7,7),(8,9),(9,7)]:
            put(img,x,y,W)
        for (x,y) in [(6,9),(10,9),(8,13)]:
            put(img,x,y,N)
        put(img,8,4,B); put(img,9,3,G); put(img,10,3,G); put(img,9,5,B)
    elif pid == 'strawberries':
        # Red strawberry heart + golden seeds + green crown.
        for y in range(7,13):
            for x in range(5,12): put(img,x,y,R)
        for x in range(6,11): put(img,x,6,R)
        put(img,7,13,R); put(img,8,14,R); put(img,9,13,R)
        for x in range(5,12): put(img,x,5,G)
        put(img,6,4,G); put(img,8,4,G); put(img,10,4,G)
        # seeds
        for (x,y) in [(6,7),(8,8),(10,7),(7,10),(9,10),(8,12)]:
            put(img,x,y,G)
        put(img,6,9,W)
    elif pid == 'xmas_boots':
        # Red boot with white cuff + buckle + dark sole (very distinct silhouette).
        for y in range(5,11):
            for x in range(6,10): put(img,x,y,R)
        for y in range(10,13):
            for x in range(6,13): put(img,x,y,R)
        for x in range(6,10): put(img,x,4,W); put(img,x,5,W)
        for x in range(6,13): put(img,x,13,N)
        put(img,12,10,N); put(img,13,11,N)
        put(img,7,8,G); put(img,8,8,G); put(img,7,9,B); put(img,8,9,B)
    elif pid == 'tree':
        # Pine tree with trunk + ornaments + star.
        put(img,8,2,G); put(img,7,3,G); put(img,8,3,G); put(img,9,3,G)
        for row,w,y in [(1,3,4),(2,5,5),(2,5,6),(3,7,7),(3,7,8),(4,9,9),(4,9,10)]:
            for x in range(8-row,8-row+w): put(img,x,y,G)
        for y in range(11,14):
            for x in range(7,10): put(img,x,y,N)
        # ornaments/star
        put(img,8,1,W)
        put(img,8,5,R); put(img,6,8,B); put(img,10,9,R); put(img,7,10,G); put(img,9,7,W)
    elif pid == 'candy_cane':
        # White/red striped cane with hook.
        for y in range(6,14): put(img,10,y,R); put(img,11,y,W)
        for x in range(6,11): put(img,x,4,W if x%2==0 else R); put(img,x,5,W if x%2==0 else R)
        for y in range(6,9): put(img,6,y,R); put(img,7,y,W)
        # stripes
        for y in range(7,14,2):
            put(img,10,y,W); put(img,11,y,R)
        put(img,9,4,N)
    return ensure_binary_alpha(img)

def make_building_icon(kind: str):
    img = canvas(24,24,T)
    if kind == 'casa':
        for y in range(10,20):
            for x in range(5,19): put(img,x,y,N)
        for i in range(8):
            for x in range(4+i,20-i): put(img,x,4+i,R)
        for y in range(14,20):
            for x in range(10,14): put(img,x,y,G)
        put(img,13,17,B)
        put(img,6,13,B); put(img,7,13,B); put(img,6,14,B); put(img,7,14,B)
    else:
        for y in range(6,20):
            for x in range(4,20): put(img,x,y,N)
        for y in range(7,15):
            for x in range(5,19): put(img,x,y,B)
        for x in range(7,17,2): put(img,x,9,G)
        for x in range(7,14,2): put(img,x,11,M)
        for x in range(8,16): put(img,x,18,R); put(img,x,19,R)
    return ensure_binary_alpha(img)


def qa_all(folder):
    print('\nQA audit:')
    bad = 0
    allowed = {tuple(v) for v in P.values()}
    for name in sorted(os.listdir(folder)):
        if not name.endswith('.png'): continue
        img = Image.open(os.path.join(folder,name)).convert('RGBA')
        colors = set(); semi = 0
        px = img.load()
        for y in range(img.size[1]):
            for x in range(img.size[0]):
                r,g,b,a = px[x,y]
                colors.add((r,g,b,a))
                if a not in (0,255): semi += 1
        if semi > 0:
            print('FAIL semi-alpha', name, semi); bad += 1
        illegal = [c for c in colors if c not in allowed]
        if illegal:
            print('WARN non-palette', name, illegal[:3])
        print('OK', name, 'size=', img.size, 'colors=', len(colors))
    if bad: raise SystemExit('QA FAILED')
    print('QA PASS (binary alpha OK)')

def generate_all():
    generate_farmer()
    tiles = {
        # Use only project 6-color palette (plus transparent). DeepNight base with subtle edge accents.
        'tile_ground.png': make_iso_tile(N, M, N),
        'tile_empty.png': make_iso_tile(N, B, N),
    }
    for k,v in tiles.items(): save(v,k)
    crops = {}
    for seed in ['neon','cyber']:
        for stage in ['growing0','growing1','ready']:
            name = f'crop_{seed}_{stage}.png'
            crops[name]=make_crop(seed,stage); save(crops[name],name)
    # Two distinct watering overlays (first vs. second watering) + legacy alias.
    overlays = {
        'overlay_watered_1.png': make_water_overlay(1),
        'overlay_watered_2.png': make_water_overlay(2),
        'overlay_watered.png': make_water_overlay(1),
    }
    overlays['overlay_planted.png'] = make_planted_pixels()
    for k,v in overlays.items(): save(v,k)
    make_contact_sheet(list(overlays.values()), 4, '_contact_water.png')
    make_contact_sheet(list(crops.values()), 3, '_contact_crops.png')
    icons = {}
    for s in ['neon','cyber']:
        n=f'icon_seed_{s}.png'; icons[n]=make_icon_seed(s); save(icons[n],n)
    for p in ['apple','grape','strawberries','xmas_boots','tree','candy_cane']:
        n=f'icon_{p}.png'; icons[n]=make_icon_product(p); save(icons[n],n)
    for b in ['casa','terminal']:
        n=f'icon_{b}.png'; icons[n]=make_building_icon(b); save(icons[n],n)
    make_contact_sheet(list(icons.values()), 5, '_contact_icons.png')
    manifest = {
        'palette': {k: ('#%02x%02x%02x' % v[:3]) for k,v in P.items() if k!='T'},
        'farmer': {'frameSize':[16,20],'directions':['down','side','up'],'walkFrames':4,'idle':True},
        'tiles': list(tiles.keys()),
        'crops': list(crops.keys()),
        'waterOverlays': list(overlays.keys()),
        'icons': list(icons.keys()),
    }
    with open(os.path.join(OUT,'manifest.json'),'w',encoding='utf-8') as f:
        json.dump(manifest,f,indent=2)
    print('manifest written')
    qa_all(OUT)

if __name__ == '__main__':
    generate_all()
