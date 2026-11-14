"""Extract only photographed ink; never generate or redraw letterforms.

Pillow + NumPy. The source photograph stays outside the public directory.
Word gaps are retained as data so the original writing can reflow on phones.
"""
from pathlib import Path
import json
import sys
import numpy as np
from PIL import Image, ImageFilter, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
source = Path(sys.argv[1])
out = ROOT / 'public/landing/handwriting-v2'
out.mkdir(parents=True, exist_ok=True)
photo = Image.open(source).convert('RGB')
lines = [
    ('sound-on', 'Sound on', (296, 103, 410, 137)),
    ('sound-off', 'Sound off', (478, 101, 614, 137)),
    ('name', 'ADITYA SADASHIV', (33, 161, 284, 195)),
    ('role', 'UX designer & budding builder', (34, 198, 419, 228)),
    ('internship', 'I am currently interning at Optimas.AI Inc', (34, 265, 659, 297)),
    ('platform', 'redesigning user flows for their B2B GRC software.', (37, 299, 740, 331)),
    ('strengths-heading', 'Things I can work through myself:', (33, 364, 536, 395)),
    ('strengths', 'UI Design, asking questions, mapping user flows', (34, 397, 680, 430)),
    ('research', 'UX Research', (39, 430, 199, 458)),
    ('learning-heading', 'Things I am learning and getting better at:', (32, 493, 650, 528)),
    ('learning', 'Product thinking, usability testing, accessibility,', (31, 529, 716, 563)),
    ('system', 'Design systems.', (34, 562, 247, 591)),
    ('portfolio', 'Go to my portfolio →', (50, 690, 389, 738)),
    ('credit', 'Inspired by Brandon Strittmatter', (55, 922, 502, 958)),
]
manifest = {}
word_manifest = {}
# Hand-checked boundaries fall in the source's word spaces. No letter synthesis.
splits = {
    'sound-on': [76], 'sound-off': [83],
    'name': [120], 'role': [43,151,177,286],
    'internship': [37,81,207,345,399,550],
    'platform': [164,235,310,363,444,503,574],
    'strengths-heading': [109,139,191,278,383],
    'strengths': [51,150,241,383,494,564],
    'research': [47],
    'learning-heading': [102,141,191,305,370,472,566],
    'learning': [112,225,360,482], 'system': [100],
    'portfolio': [51,88,151,295], 'credit': [112,158,267],
}
proof = Image.new('RGB', (850, len(lines)*76), '#f5f2e9')
draw = ImageDraw.Draw(proof)
for row, (key, text, box) in enumerate(lines):
    crop = photo.crop(box)
    gray = crop.convert('L')
    values = np.asarray(gray, dtype=float)
    # Local paper exposure is removed, leaving the ink's original edge softness.
    background = np.asarray(gray.filter(ImageFilter.MaxFilter(17)).filter(ImageFilter.GaussianBlur(8)), dtype=float)
    # Preserve soft pen edges instead of saturating every stroke to black.
    alpha = np.clip((background-values-22)/125, 0, .95)
    # A horizontal opening isolates the long printed rules, not letter contours.
    from numpy.lib.stride_tricks import sliding_window_view
    eroded = sliding_window_view(np.pad(alpha,((0,0),(14,14))),29,axis=1).min(axis=-1)
    rule = sliding_window_view(np.pad(eroded,((0,0),(14,14))),29,axis=1).max(axis=-1)
    line_mask = rule > .08
    # Keep the photographed handwritten underline on the portfolio link.
    if key == 'portfolio':
        line_mask[34:45,:] = False
        line_mask[4:33,293:] = False
    if key in ('sound-on','sound-off'): line_mask[20:33,:] = False
    alpha[line_mask] = 0
    # Discard isolated fragments of the printed rules left at the crop boundary.
    visited = np.zeros_like(alpha,dtype=bool)
    for yy,xx in zip(*np.where(alpha>.12)):
        if visited[yy,xx]: continue
        stack=[(yy,xx)]; component=[]; visited[yy,xx]=True
        while stack:
            y,x=stack.pop(); component.append((y,x))
            for dy,dx in [(0,1),(0,-1),(1,0),(-1,0)]:
                ny,nx=y+dy,x+dx
                if 0<=ny<alpha.shape[0] and 0<=nx<alpha.shape[1] and not visited[ny,nx] and alpha[ny,nx]>.12:
                    visited[ny,nx]=True; stack.append((ny,nx))
        ys,xs=zip(*component)
        if len(component)<3 or (max(ys)-min(ys)<2 and max(xs)-min(xs)>7):
            for y,x in component: alpha[y,x]=0
    rgba = np.zeros((*values.shape,4), dtype=np.uint8)
    rgba[:,:,:3] = (67, 65, 59)
    rgba[:,:,3] = (alpha*255).astype(np.uint8)
    ink = Image.fromarray(rgba)
    ink.save(out / f'{key}.png', optimize=True)
    words = text.split(' ')
    edges=[0,*splits[key],ink.width]
    assert len(edges)==len(words)+1, key
    word_manifest[key]=[]
    for i,word in enumerate(words):
        piece=ink.crop((edges[i],0,edges[i+1],ink.height))
        filename=f'{key}-{i}.png'
        piece.save(out/filename,optimize=True)
        word_manifest[key].append({'text':word,'src':f'/landing/handwriting-v2/{filename}','width':piece.width,'height':piece.height})
    occupied = (alpha > .22).sum(axis=0) > 1
    gaps=[]
    start=None
    for x, active in enumerate(occupied):
        if not active and start is None: start=x
        if active and start is not None:
            if x-start>=6: gaps.append([start,x])
            start=None
    manifest[key] = {'text':text,'width':ink.width,'height':ink.height,'gaps':gaps}
    draw.text((8,row*76+3), key, fill='#777777')
    proof.paste(ink,(8,row*76+20),ink)
proof_path=ROOT/'docs/landing-v2-captures'
proof_path.mkdir(parents=True,exist_ok=True)
proof.save(proof_path/'handwriting-proof.png')
(out/'extraction.json').write_text(json.dumps(manifest,indent=2),encoding='utf-8')
target=ROOT/'src/components/landing'
target.mkdir(parents=True,exist_ok=True)
(target/'handwriting.json').write_text(json.dumps(word_manifest,indent=2),encoding='utf-8')
print('Extracted',sum(len(words) for words in word_manifest.values()),'original handwritten words; proof:',proof_path/'handwriting-proof.png')
