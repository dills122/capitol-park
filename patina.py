"""Small-scale daylight relief for the fixed Stott view. All positions are metres."""
from math import cos, sin, hypot, tau, sqrt
from random import Random
import json
from pathlib import Path

import numpy as np

from summer import tint


def finish(quad, key, kind, v, col):
    """Work on the actual trim and fittings of the June model."""
    if key == 'Farwell south wall' and kind in ('light 0.6', 'light 0.7'):
        # Ivory strokes on the hanging sign, a little rubbed at the bottom.
        col[:, :3] *= np.interp(v[:, 2:3], [19, 30], [2.65, 3.65])
    if key == 'Farwell Building':
        if kind == 'plain':
            # The bronze relief and dark inset panels belong to the same mesh.
            # Pick up the raised green edges without lifting the recesses.
            ridge = (v[:, 0] > -34.3) & (abs(col[:, 1] - .0823) < .001)
            col[ridge, :3] *= (2.22, 2.25, 2.04)
        if kind == 'stone':
            sill = (v[:, 0] > -34.3) & (abs(col[:, 1] - .0502) < .0003)
            col[sill, :3] *= (2.42, 2.36, 2.21)
        if kind == 'light 1.4':
            col[:, :3] *= 1.9
    if kind == 'light 0.1' and key in ('La Lanterna', 'Leila', 'park tables', 'bakery corner'):
        # In daylight the fabric can catch the sun and cast a shadow on itself.
        # Let the existing ribs, seams and stripes describe the shape.
        col[:, :3] *= (.84 + .19 * (v[:, 2:3] - 2.35))
        return 'plain'
    if kind == 'stone' and key in ('The Albert', 'Farwell Building', 'Malcomson Building', '1211', '1212 Griswold', '1211-1213', 'Bamlet Building'):
        vents(quad, v, col)
    return kind


def vents(quad, v, col):
    """Dress each existing roof unit in its own axes, including the rotated Albert."""
    dark = (.037, .042, .041)
    zinc = (.256, .241, .214)
    # In the source roof generator each condenser is a five-face box followed
    # by a graphite fan ring. Use the box coordinates, never a screen overlay.
    fan = (abs(col[:, 0] - .0437) < .0001) & (abs(col[:, 1] - .0467) < .0001) & (v[:, 2] > 6)
    for i in np.flatnonzero(fan & ~np.roll(fan, 1)):
        if i < 20 or i + 20 > len(v) or not fan[i:i+20].all():
            continue
        body = v[i-20:i]
        a, b, c, d = body[8:12].astype(float)
        ux, uy = (b - a)[:2]
        length = hypot(ux, uy)
        depth = np.linalg.norm(c - b)
        floor = float(body[:, 2].min())
        top = a[2]
        if not (1.35 < length < 4.3 and abs(depth/length - .7) < .003 and top > floor + 1):
            continue
        ux /= length
        uy /= length
        def pt(x, y, z):
            return a[0]+ux*x-uy*y, a[1]+uy*x+ux*y, z
        def strip(x0, y0, x1, y1, z, h, colour):
            quad('iron', pt(x0,y0,z),pt(x1,y1,z),pt(x1,y1,z+h),pt(x0,y0,z+h),colour)
        for side in (-.012, depth+.012):
            gap = .017 if side > 0 else -.017
            strip(.09,side,length*.74,side,floor+.16,top-floor-.31,dark)
            for z in np.arange(floor+.195, top-.17, .114):
                strip(.11,side+gap,length*.74,side+gap,z,.048,zinc)
            strip(length*.82,side,length*.82+.032,side,floor+.06,top-floor-.13,dark)
            strip(.012,side,length-.012,side,top-.09,.04,dark)
        for end in (-.012,length+.012):
            strip(end,0,end,depth,top-.09,.04,dark)
            strip(end,0,end,depth,floor+.05,.09,dark)
        # Thin metal shroud and grille over the original nine-sided drum.
        r = .225*length
        def fanpt(theta, radius, z):
            return pt(length*.5+radius*cos(theta),depth*.5+radius*sin(theta),z)
        for j in range(24):
            t = tau*j/24
            u = tau*(j+1)/24
            quad('iron',fanpt(t,1.05*r,top),fanpt(u,1.05*r,top),
                 fanpt(u,1.05*r,top+.12),fanpt(t,1.05*r,top+.12),zinc)
            quad('iron',fanpt(t,1.05*r,top+.12),fanpt(u,1.05*r,top+.12),
                 fanpt(u,.94*r,top+.12),fanpt(t,.94*r,top+.12),(.49,.453,.392))
        for j in range(-5,6):
            y = .156*j
            dx = sqrt(.94**2-y**2)*r
            x = length*.5
            k = depth*.5+y*r
            quad('iron',pt(x-dx,k-.016,top+.118),pt(x+dx,k-.016,top+.118),
                 pt(x+dx,k+.016,top+.118),pt(x-dx,k+.016,top+.118),zinc)


def shopfront(rect, x, y, w, h, name):
    """Layer a few amber display lights and small objects just behind the glass."""
    if w < 1.32 or h < 2.4 or not (-36 < x < -33 and -46 < y < 64):
        return
    rng = Random(round(700*x + 47*y))
    warm = 'Farwell' in name or rng.random() < .56
    glass = (1.,.54,.212) if warm else (.65,.76,.84)
    shade = (.039,.026,.017)
    foot = min(.64,h*.19)
    # Counter and rows of glassware cut across reflections of the park.
    rect(.08*w,.91*w,foot-.12,foot,.56,shade)
    rect(.08*w,.91*w,foot,foot+.044,.55,tint(glass,.51))
    for _ in range(rng.randrange(4,10)):
        u = rng.uniform(.12,.84)*w
        rect(u,u+.093,foot,foot+rng.uniform(.1,.32),.54,rng.choice([shade,tint(glass,.38),(.032,.078,.062)]))
    count = max(1,round(w/1.45))
    for i in range(count):
        u = (i+.5)*w/count
        z = min(h-.45, 2.08+.22*rng.random())
        rect(u-.018,u+.018,z,h,.45,shade)
        rect(u-.13,u+.13,z,z+.108,.44,shade)
        rect(u-.196,u+.196,z-.084,z,.432,tint(glass,2.24))
        rect(u-.094,u+.094,z-.16,z-.08,.43,tint(glass,3.29))
    if warm:
        rect(.02*w,.98*w,h-.4,h-.332,.29,(1.1,.47,.124))


def coping(quad, rng, pts):
    """Follow each mapped bed, with individual capstones, a lip and a drip edge."""
    if sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(pts,pts[1:]+pts[:1])) < 0:
        pts = pts[::-1]
    for (x,y),(u,v) in zip(pts,pts[1:]+pts[:1]):
        length = hypot(u-x,v-y)
        if length < .12:
            continue
        dx,dy = (u-x)/length,(v-y)/length
        def p(t,s,h):
            return x+dx*t-dy*s,y+dy*t+dx*s,h
        count = max(1,round(length/1.07))
        for i in range(count):
            a,b = i*length/count,(i+1)*length/count-.019
            c = tint((.445,.366,.257),rng.uniform(.73,1.16))
            front = -.055-rng.random()*.018
            h = rng.uniform(.519,.531)
            quad('stone',p(a,front,h),p(b,front,h),p(b,.31,h),p(a,.31,h),c)
            quad('stone',p(a,front,.427),p(b,front,.427),p(b,front,h),p(a,front,h),tint(c,.85))
            quad('stone',p(a,-.026,.382),p(b,-.026,.382),p(b,-.026,.428),p(a,-.026,.428),tint(c,.19))
            quad('stone',p(a,-.025,.024),p(a+.038,-.025,.024),p(a+.038,-.025,.41),p(a,-.025,.41),tint(c,.41))
            # Small clumps of trailing leaves break the hard line of the stone.
            if rng.random() > .29 or b-a < .43:
                continue
            centre = (a+b)/2
            for j in range(12):
                t = centre+rng.uniform(-.22,.22)
                z = h+rng.uniform(.013,.12)
                end = rng.uniform(-.18,.15)
                leaf = tint((.085,.192,.032),rng.uniform(.68,1.69))
                quad('leaves',p(centre,.37,.56),p(t-.06,.14,z),p(t,end,z-.07),p(t+.083,.128,z),leaf)
                if end < -.06:
                    quad('leaves',p(t-.045,end,z-.07),p(t+.05,end,z-.07),
                         p(t+.066,end-.03,z-.18),p(t-.04,end,z-.24),tint(leaf,.84))


def streets(quad, rng):
    """Kerbs, grates, weathered patches and access covers along the two roads."""
    iron = (.065,.059,.051)
    seam = (.015,.015,.015)
    for (x,y),(u,v),half in [((19.59,-9.78),(-11.84,50.),6.1),
                              ((21.61,-13.87),(19.59,-9.78),6.1),
                              ((25.18,-21.12),(21.61,-13.87),6.1),
                              ((-11.84,50.),(-19.96,65.41),6.1),
                              ((-95.,-54.37),(-22.,-53.72),4.8)]:
        length = hypot(u-x,v-y)
        dx,dy = (u-x)/length,(v-y)/length
        def p(t,s,z):
            return x+dx*t-dy*s,y+dy*t+dx*s,z
        def band(t,b,w,d,z,c,kind='plain'):
            quad(kind,p(t,b,z),p(t+w,b,z),p(t+w,b+d,z),p(t,b+d,z),c)
        for side in [-1,1]:
            n = round(length/1.46)
            for j in range(n):
                a,b = j*length/n,(j+1)*length/n-.021
                curb = tint((.236,.218,.192),rng.uniform(.65,1.21))
                s = side*half
                band(a,s,b-a,.207*side,.102,curb,'stone')
                quad('stone',p(a,s,.02),p(b,s,.02),p(b,s,.102),p(a,s,.102),tint(curb,.43))
                band(a,s,b-a,-.217*side,.036,tint((.071,.063,.054),rng.uniform(.72,1.18)))
            for t in (np.arange(4.,length-1.,12.75) if half == 6.1 else ()):
                s = (half-.48)*side
                band(t,s,.84,.42*side,.043,seam,'iron')
                for j in range(7):
                    band(t+.017+.12*j,s,.041,.38*side,.045,iron,'iron')
            # Asphalt saw cuts and chips along the parking lane.
            for i in range(round(length*.54)):
                t = rng.uniform(.4,length-.7)
                s = side*rng.uniform(half-2.27,half-.54)
                tone = rng.uniform(.011,.033)
                band(t,s,rng.uniform(.09,.63),rng.uniform(.034,.19),.034,(tone,tone,tone*1.07))
        for t in np.arange(7.,length-2.,18.4):
            s = rng.choice((-1,1))*rng.uniform(.71,1.04)
            def ring(a,r,z):
                return p(t+cos(a)*r,s+sin(a)*r,z)
            for k in range(18):
                a,b = tau*k/18,tau*(k+1)/18
                quad('iron',ring(a,.36,.04),ring(b,.36,.04),ring(b,.305,.04),ring(a,.305,.04),seam)
            band(t-.2,s-.024,.4,.048,.043,iron,'iron')


def dress(quad):
    rng = Random(1249)
    data = json.loads(Path('data/plan.json').read_text())
    for bed in data['areas']:
        pts = bed['pts']
        if bed['kind']=='garden' and all(-28<x<21 and -39<y<53 for x,y in pts):
            coping(quad, rng, pts)
    streets(quad, rng)
    skylight(quad)
    # Fallen leaves gather near trunks and in the wake of a breeze along Shelby.
    # Stay almost flush with the bricks to preserve the cast's foot contacts.
    for x,y in data['trees']:
        if not (-30 < x < 9 and -40 < y < 43 and x + y*.5 < 6):
            continue
        for _ in range(57):
            a = rng.random()*tau
            radius = .25+2.4*rng.random()**1.8
            u = x+cos(a)*radius
            v = y+sin(a)*radius*.62
            dx = rng.uniform(.024,.098)
            dy = rng.uniform(-.074,.069)
            colour = rng.choice([(.22,.126,.035),(.107,.094,.021),(.31,.231,.068),(.071,.036,.015)])
            quad('plain',(u-dx,v-dy,.026),(u+.4*dy,v-.4*dx,.03),
                 (u+dx,v+dy,.026),(u-.4*dy,v+.4*dx,.044),colour)


def skylight(quad):
    """Standing seams and capping on the pitched glass over the Farwell light well."""
    # Follow the existing roof pitch in streetscape.dress.
    ox,oy = -49.3,20.
    for sign in (-1,1):
        def p(x,y,h):
            return ox+sign*x,oy+y,33.45-.31*x+h
        for i in range(12):
            y = 1.25*i
            colour = tint((.083,.142,.18),.69+.28*sin(i*1.78))
            quad('skyglass',p(.05,y,.023),p(4.99,y,.023),p(4.99,y+1.18,.023),p(.05,y+1.18,.023),colour)
            quad('iron',p(.025,y,.098),p(5,y,.098),p(5,y+.084,.098),p(.025,y+.084,.098),(.302,.278,.251))
            quad('iron',p(.025,y,0),p(5,y,0),p(5,y,.098),p(.025,y,.098),(.064,.058,.049))
        for x in (0,2.43,4.93):
            quad('iron',p(x,0,.111),p(x+.096,0,.111),p(x+.096,15,.111),p(x,15,.111),(.21,.196,.168))
