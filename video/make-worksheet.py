"""Render a stand-in for a phone photo of the SAMPLE_EN school worksheet.

This is procedurally rendered with Pillow/numpy/OpenCV, not a real photograph.
No stock imagery, downloaded assets, image models or browser are used. The print
content is read directly from src/lib/samples.ts. Deterministic seed: 2027.

    python video/make-worksheet.py

Writes worksheet-photo.jpg (3024 x 4032), worksheet-photo-1600.jpg, and the
flat print master worksheet-flat.png under video-out/.
"""
import pathlib
import re

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'video-out'
W, H = 3024, 4032
PW, PH = 2480, 3508  # A4, 300 dpi
RNG = np.random.default_rng(2027)


def sample_questions():
    """Use the actual English fixture, preserving every prompt and option."""
    src = (ROOT / 'src/lib/samples.ts').read_text(encoding='utf-8')
    block = src.split('export const SAMPLE_EN')[1].split('export const SAMPLE_AZ')[0]
    title = re.search(r'title: "([^"]+)"', block).group(1)
    qs = []
    for m in re.finditer(r'\{ id: ids\[\d\], type: "(\w+)", prompt: "([^"]+)"(?:, choices: \[([^\]]*)\])?', block):
        kind, prompt, choices = m.groups()
        qs.append((kind, prompt, re.findall(r'"([^"]*)"', choices) if choices else []))
    assert len(qs) == 8 and sum(q[0] == 'choice' for q in qs) == 5
    return title, qs


def field(w, h, nx, ny):
    """Smooth random variation at a chosen physical scale."""
    a = RNG.normal(0, 1, (ny, nx)).astype(np.float32)
    return cv2.resize(a, (w, h), interpolation=cv2.INTER_CUBIC)


def font(size, bold=False):
    return ImageFont.truetype('C:/Windows/Fonts/' + ('timesbd.ttf' if bold else 'times.ttf'), size)


def print_master(title, qs):
    ink = Image.new('L', (PW, PH), 0)
    d = ImageDraw.Draw(ink)
    def text(x, y, s, size=49, bold=False):
        d.text((x, y), s, font=font(size, bold), fill=255, anchor='lt')
    text(210, 170, 'School: __________________________________________', 43)
    text(210, 285, title.split(',')[0], 62, True)
    text(210, 375, 'Mathematics  /  Grade 6', 43)
    text(210, 485, 'Name: __________________________', 44)
    text(1390, 485, 'Date: _________________', 44)
    text(210, 600, 'Circle one letter or write your answer on the line.', 42)
    y = 755
    for i, (kind, prompt, choices) in enumerate(qs, 1):
        text(210, y, f'{i}.', 51)
        text(285, y, prompt, 51)
        if kind == 'choice':
            for j, choice in enumerate(choices):
                text(285 + j * 425, y + 87, f'{"ABCD"[j]})  {choice}', 49)
        else:
            text(285, y + 87, 'Answer:', 47)
            d.line((470, y+130, 1100, y+130), fill=220, width=2)
        y += 277
    # Actual Times capital H is 34 pixels high at 51px, still >22px
    # after the smallest local projection in this camera framing.
    cap = font(51).getbbox('H')[3] - font(51).getbbox('H')[1]
    assert cap >= 30
    coverage = np.array(ink).astype(np.float32) / 255
    # Toner variation is correlated, with microscopic gaps rather than displaced text.
    density = np.clip(.89 + .027*field(PW, PH, 17, 27) + .035*field(PW, PH, 230, 320), .77, .98)
    coverage *= density
    coverage *= 1 - (RNG.random((PH, PW)) < .009).astype(np.float32)*.35
    paper = np.empty((PH, PW, 3), np.float32)
    texture = .65*field(PW, PH, 700, 950) + .45*field(PW, PH, 90, 130)
    texture += .25*RNG.normal(0, 1, (PH, PW)).astype(np.float32)
    yy, xx = np.mgrid[:PH, :PW].astype(np.float32)
    # Small height field: barely rippled paper, with the right edge lifting.
    illumination = 1 + .011*field(PW, PH, 5, 7)
    illumination -= .035*np.exp(-((xx-(PW-100))/65)**2)
    illumination += .018*np.exp(-((xx-(PW-29))/27)**2)
    illumination -= .013*np.exp(-((yy-(PH-130) + .12*xx)/24)**2)
    # A corner once bent back: paired dark/light crease, confined to blank paper.
    crease=yy-(PH-190 + .72*(xx-(PW-200)))
    corner=np.clip((xx-(PW-340))/100,0,1)*np.clip((yy-(PH-320))/70,0,1)
    illumination += corner*(.014*np.exp(-((crease-3)/4)**2)-.021*np.exp(-(crease/3)**2))
    for c, base in enumerate((244, 243, 235)):
        paper[..., c] = (base + texture)*illumination*(1 - coverage*.89)
    Image.fromarray(np.uint8(np.clip(paper, 0, 255))).save(OUT/'worksheet-flat.png')
    return paper


def desk():
    # Matte beech laminate: long vessels plus irregular growth bands, no gloss.
    y, x = np.mgrid[:H, :W].astype(np.float32)
    u = x + .055*y + 30*np.sin(y/820) + 16*field(W,H,18,7)
    # Growth rings widen and narrow around small buried knots. Multiple
    # frequencies prevent the repeated parallel lines of the original render.
    for kx, ky in ((60, 690), (2940, 3360), (1400, -750)):
        r=((x-kx)/240)**2+((y-ky)/850)**2
        u += 75*np.exp(-r)*np.sin((y-ky)/530)
    phase=u*.073 + 2.5*field(W,H,31,9)
    grain = -2.7*np.exp(-((np.sin(phase)+.93)/.16)**2)
    grain += .55*np.sin(u*.28 + 2*field(W,H,50,9))
    grain += 1.2*field(W,H,750,85) + 1.6*field(W,H,170,22)
    grain += 1.0*field(W,H,20,15)
    grain += .85*RNG.normal(0,1,(H,W)).astype(np.float32)
    # Sparse darker pores in the lengthwise grain.
    pores = np.maximum(field(W,H,1600,310)-1.2,0)
    grain -= pores*4.0
    out = np.empty((H,W,3),np.float32)
    for c, base in enumerate((159, 132, 101)):
        out[...,c] = base + grain*(1 if c==0 else .87)
    # Scuffs are extremely low contrast and only visible in the desk border.
    scuffs = np.zeros((H,W),np.uint8)
    for _ in range(34):
        sx, sy = int(RNG.integers(W)), int(RNG.integers(H))
        cv2.line(scuffs,(sx,sy),(sx+int(RNG.integers(-50,70)),sy+int(RNG.integers(25,230))),int(RNG.integers(2,6)),1,cv2.LINE_AA)
    out += cv2.GaussianBlur(scuffs,(0,0),.65)[...,None]
    return out


def add_pencil(scene):
    # A hexagonal school pencil, drawn in its own local coordinates, then laid on desk.
    pw, ph = 110, 1630
    p = Image.new('RGBA',(pw,ph),(0,0,0,0))
    d = ImageDraw.Draw(p)
    # Point at top, eraser at bottom.
    d.polygon([(50,6),(30,148),(80,148),(52,6)], fill=(183,146,100,255))
    d.polygon([(50,6),(30,148),(48,132),(54,35)],fill=(161,122,78,255))
    d.polygon([(54,35),(48,132),(63,145),(80,148)],fill=(202,167,119,255))
    for _ in range(55):
        gy=int(RNG.integers(42,140))
        half=int((gy-5)*.18)
        gx=int(RNG.integers(51-half,53+half))
        d.line((gx,gy,gx+1,gy+int(RNG.integers(2,12))),fill=(155,121,82,115),width=1)
    d.polygon([(50,6),(44,40),(59,43),(52,6)], fill=(48,47,43,255))
    d.line((51,10,48,36),fill=(83,82,77,255),width=2)
    d.polygon([(30,148),(47,124),(63,145),(80,130),(80,1430),(30,1430)],fill=(180,137,45,255))
    d.polygon([(30,148),(46,132),(46,1430),(30,1430)],fill=(137,102,33,255))
    d.polygon([(46,132),(63,145),(63,1430),(46,1430)],fill=(203,163,64,255))
    d.polygon([(63,145),(80,130),(80,1430),(63,1430)],fill=(170,127,40,255))
    d.line((47,154,47,1427),fill=(211,175,87,180),width=2)
    # Small paint chips; irregularities remain submillimetre.
    for _ in range(85):
        x,y=int(RNG.integers(31,80)),int(RNG.integers(155,1420))
        d.line((x,y,x+int(RNG.integers(1,3)),y+int(RNG.integers(1,10))), fill=(172,143,82,160),width=1)
    for yy in range(1430,1535):
        for xx in range(30,81):
            v=int(146+50*np.cos((xx-49)/29)+11*np.cos(yy*1.2))
            d.point((xx,yy),fill=(v,v-2,v-6,255))
    d.rounded_rectangle((30,1530,80,1610),radius=15,fill=(155,98,88,255))
    d.rectangle((30,1530,80,1586),fill=(155,98,88,255))
    d.line((36,1540,36,1592),fill=(172,115,104,255),width=4)
    # Faint stamped graphite-grade lettering, along the painted face.
    stamp=Image.new('RGBA',(430,28),(0,0,0,0))
    ImageDraw.Draw(stamp).text((0,0),'HB  2     SCHOOL PENCIL',font=font(20),fill=(85,70,41,200))
    p.alpha_composite(stamp.rotate(90,expand=True),(41,680))
    pa=np.asarray(p).copy()
    fleck=RNG.normal(0,1.8,pa.shape[:2]).astype(np.float32)
    pa[:,:,:3]=np.clip(pa[:,:,:3].astype(np.float32)+fleck[...,None],0,255).astype(np.uint8)
    p=Image.fromarray(pa)
    p = p.rotate(3, resample=Image.Resampling.BICUBIC, expand=True)
    a = np.asarray(p).astype(np.float32)
    x0,y0 = 2800,1440
    hh,ww=a.shape[:2]
    # Composite with a narrow contact shadow cast from upper left.
    mask=np.zeros((H,W),np.float32)
    right=min(W,x0+ww); bottom=min(H,y0+hh)
    alpha=a[:bottom-y0,:right-x0,3]/255
    mask[y0:bottom,x0:right]=alpha
    shadow=cv2.GaussianBlur(np.roll(np.roll(mask,9,0),9,1),(0,0),6)
    scene *= 1-.30*shadow[...,None]
    roi=scene[y0:bottom,x0:right]
    roi[:] = roi*(1-alpha[...,None])+a[:bottom-y0,:right-x0,:3]*alpha[...,None]
    return scene


def photograph(paper):
    scene=add_pencil(desk())
    src=np.float32([[0,0],[PW-1,0],[PW-1,PH-1],[0,PH-1]])
    dst=np.float32([[369,274],[2671,126],[2795,3651],[198,3848]])
    matrix=cv2.getPerspectiveTransform(src,dst)
    inv=np.linalg.inv(matrix).astype(np.float32)
    y,x=np.mgrid[:H,:W].astype(np.float32)
    denominator=inv[2,0]*x+inv[2,1]*y+inv[2,2]
    u=(inv[0,0]*x+inv[0,1]*y+inv[0,2])/denominator
    v=(inv[1,0]*x+inv[1,1]*y+inv[1,2])/denominator
    # Nonplanar sheet: a lifted right edge, a tiny waviness at the foot.
    edge=np.exp(-((u-PW)/115)**2)
    u += 12*edge*np.sin(v/1100+.4)
    v += 19*edge + 4*np.sin(u/630)*np.clip((v-3100)/408,0,1)**2
    alpha=np.ones((PH,PW),np.float32)
    # One ordinary punched hole, clear of the school/name lines.
    cv2.circle(alpha,(91,500),32,0,-1,cv2.LINE_AA)
    alpha=cv2.GaussianBlur(alpha,(0,0),.45)
    hole_y,hole_x=np.mgrid[:PH,:PW].astype(np.float32)
    hole_r=np.sqrt((hole_x-91)**2+(hole_y-500)**2)
    rim=np.exp(-((hole_r-33)/1.5)**2)*.11
    paper *= (1-rim[...,None])
    paper *= alpha[...,None]
    del hole_y,hole_x,hole_r,rim
    mask=cv2.remap(alpha,u,v,cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT)
    # Contact shadow, separated from the softer shadow under the lifted edge.
    shadow=cv2.GaussianBlur(np.roll(np.roll(mask,15,0),17,1),(0,0),13)
    broad=cv2.GaussianBlur(np.roll(np.roll(mask,27,0),28,1),(0,0),26)
    scene *= (1-.22*shadow[...,None])*(1-.13*broad[...,None])
    warped=cv2.remap(paper,u,v,cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT)
    scene=scene*(1-mask[...,None])+warped # remap includes alpha at antialiased edges
    del u,v,warped,mask,denominator
    # Room illumination and lens shading, applied to the whole physical scene.
    light=1.012-.055*x/W-.025*y/H + .016*field(W,H,4,5)
    radius=((x-W*.48)/(W*.76))**2+((y-H*.44)/(H*.82))**2
    light *= 1-.045*radius
    # Soft edge of the hand/phone intrudes into the unused lower-left margin.
    phone=np.zeros((H,W),np.float32)
    cv2.fillConvexPoly(phone,np.int32([[0,3250],[230,3390],[700,4032],[0,4032]]),1)
    light *= 1-.11*cv2.GaussianBlur(phone,(0,0),100)
    scene *= light[...,None]
    # Small focus falloff at far edge, never enough to lose question detail.
    soft=cv2.GaussianBlur(scene,(0,0),.78)
    mix=(.10+.45*np.clip((1300-y)/1300,0,1))[...,None]
    scene=scene*(1-mix)+soft*mix
    noise=RNG.normal(0,.70,(H,W)).astype(np.float32)
    scene += noise[...,None]
    scene += RNG.normal(0,.22,(H,W,3)).astype(np.float32)
    return np.uint8(np.clip(scene,0,255))


def main():
    OUT.mkdir(exist_ok=True)
    title, qs=sample_questions()
    image=Image.fromarray(photograph(print_master(title,qs)))
    image.save(OUT/'worksheet-photo.jpg',quality=94,subsampling=0,dpi=(72,72))
    small=image.resize((1600,2133),Image.Resampling.LANCZOS)
    small.save(OUT/'worksheet-photo-1600.jpg',quality=93,subsampling=0)
    print('Wrote',OUT/'worksheet-photo.jpg',image.size)
    print('Wrote',OUT/'worksheet-photo-1600.jpg',small.size)
    print('All 8 SAMPLE_EN prompts and 20 options rendered verbatim; Times New Roman 51px.')


if __name__=='__main__':
    main()
