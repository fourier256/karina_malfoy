# -*- coding: utf-8 -*-
"""3티어 주문 / 인피니툼 주문의 육각 엠블럼 PNG 생성기."""
import json, math, os
from PIL import Image, ImageDraw, ImageFont, ImageFilter

OUT = 'assets/image/ui/spell_hex'
os.makedirs(OUT, exist_ok=True)
S = 512; SS = 2; W = S * SS
CX, CY = W/2, W/2 - 6*SS
R_OUT = 236*SS
BEZ = 15*SS
F_NAME = '/usr/share/fonts/truetype/nanum/NanumMyeongjoBold.ttf'
F_SUB  = '/usr/share/fonts/truetype/nanum/NanumSquareB.ttf'
GOLD   = (217, 180, 95)

def hexpts(cx, cy, r):
    return [(cx + r*math.cos(math.radians(90+60*i)), cy - r*math.sin(math.radians(90+60*i))) for i in range(6)]

def hx(c): return '#%02X%02X%02X' % c

def accent_rgb(h):
    h = h.lstrip('#'); return tuple(int(h[i:i+2],16) for i in (0,2,4))

def fit(draw, text, font_path, maxw, start, minimum=18*SS):
    size = start
    while size > minimum:
        f = ImageFont.truetype(font_path, size)
        if draw.textlength(text, font=f) <= maxw: return f
        size -= 2
    return ImageFont.truetype(font_path, minimum)

def wrap(draw, text, font_path, size, maxw):
    words, lines, cur = text.split(' '), [], ''
    for w in words:
        t = (cur + ' ' + w).strip()
        f = ImageFont.truetype(font_path, size)
        if draw.textlength(t, font=f) <= maxw or not cur: cur = t
        else: lines.append(cur); cur = w
    if cur: lines.append(cur)
    return lines

def emblem(sp):
    acc = accent_rgb(sp['accent'])
    img = Image.new('RGBA', (W, W), (0,0,0,0))
    # ── 바깥 번짐 ──
    glow = Image.new('RGBA', (W, W), (0,0,0,0))
    g = ImageDraw.Draw(glow)
    g.polygon(hexpts(CX, CY, R_OUT*1.02), fill=acc + (150,))
    glow = glow.filter(ImageFilter.GaussianBlur(26*SS))
    img.alpha_composite(glow)
    d = ImageDraw.Draw(img)
    # ── 금색 베젤 ──
    d.polygon(hexpts(CX, CY, R_OUT), fill=GOLD + (255,))
    d.polygon(hexpts(CX, CY, R_OUT - 4*SS), fill=(255, 240, 205, 255))
    d.polygon(hexpts(CX, CY, R_OUT - BEZ), fill=(10, 16, 14, 255))
    # ── 내부 액센트 테두리(이중 링: 인피니툼은 3중) ──
    rings = [(R_OUT - BEZ - 7*SS, 3*SS)] if sp['tier'] != 9 else [(R_OUT-BEZ-7*SS, 3*SS), (R_OUT-BEZ-17*SS, 2*SS)]
    for rr, wd in rings:
        d.line(hexpts(CX, CY, rr) + [hexpts(CX, CY, rr)[0]], fill=acc + (190,), width=wd, joint='curve')
    # ── 내부 은은한 방사 ──
    inner = Image.new('RGBA', (W, W), (0,0,0,0))
    di = ImageDraw.Draw(inner)
    di.polygon(hexpts(CX, CY, R_OUT - BEZ - 4*SS), fill=acc + (38,))
    inner = inner.filter(ImageFilter.GaussianBlur(30*SS))
    img.alpha_composite(inner)
    d = ImageDraw.Draw(img)

    # ── 텍스트 ──
    maxw = (R_OUT - BEZ) * 1.30
    if sp['tier'] == 9:
        base = sp['base']
        lines = wrap(d, base, F_NAME, 30*SS, maxw)[:3]
        fn = ImageFont.truetype(F_NAME, 30*SS)
        lh = 40*SS
        top = CY - (lh*len(lines))//2 - 26*SS
        for i, ln in enumerate(lines):
            f = fit(d, ln, F_NAME, maxw, 30*SS)
            d.text((CX, top + i*lh), ln, font=f, fill=(244, 236, 214, 255), anchor='mm')
        sub = '인피니툼'
        fs = fit(d, sub, F_SUB, maxw*0.8, 34*SS)
        d.text((CX, top + len(lines)*lh + 10*SS), sub, font=fs, fill=acc + (255,), anchor='mm')
    else:
        lines = wrap(d, sp['name'], F_NAME, 34*SS, maxw)[:3]
        fn = ImageFont.truetype(F_NAME, 34*SS)
        lh = 44*SS
        top = CY - (lh*len(lines))//2 - 8*SS
        for i, ln in enumerate(lines):
            f = fit(d, ln, F_NAME, maxw, 34*SS)
            d.text((CX, top + i*lh), ln, font=f, fill=(246, 238, 216, 255), anchor='mm')

    # ── 등급 + 티어 점 ──
    fy = CY + R_OUT*0.60
    fg = ImageFont.truetype(F_SUB, 30*SS)
    d.text((CX, fy), sp['grade'], font=fg, fill=GOLD + (255,), anchor='mm')
    return img.resize((S, S), Image.LANCZOS)

CAT = json.load(open('assets/json/magic.json', encoding='utf-8'))
made = []
for sp in CAT['spells']:
    if sp.get('icon') is None: continue
    im = emblem(sp)
    im.save(os.path.join(OUT, sp['icon']), 'PNG', optimize=True)
    made.append(sp['icon'])
print('icons:', len(made))

# ── 컨택트 시트 ──
cols, cell, pad, lab = 5, 512, 12, 34
rows = (len(made) + cols - 1)//cols
sheet = Image.new('RGBA', (cols*cell + (cols+1)*pad, rows*(cell+lab) + (rows+1)*pad), (12,14,16,255))
sd = ImageDraw.Draw(sheet)
lf = ImageFont.truetype(F_SUB, 22)
for i, fn in enumerate(made):
    r, c = divmod(i, cols)
    x = pad + c*(cell+pad); y = pad + r*(cell+lab+pad)
    sheet.alpha_composite(Image.open(os.path.join(OUT, fn)).convert('RGBA'), (x, y))
    sd.text((x + cell//2, y + cell + 8), fn.replace('spell_','').replace('.webp',''), font=lf, fill=(180,200,190,255), anchor='ma')
sheet.convert('RGB').save('/tmp/spell_sheet.webp', 'PNG', optimize=True)
print('sheet', sheet.size)
