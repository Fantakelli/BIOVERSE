#!/usr/bin/env python3
"""
Генератор схематической 3D-модели скелета волка (Canis lupus) для BIOVERSE.

Модель СОЗДАНА СКРИПТОМ из простых геометрических форм по общим сведениям об анатомии собачьих.
Это не скан и не реконструкция конкретного образца: пропорции приблизительные.
Скрипт и получаемый файл передаются в общественное достояние (CC0-1.0).

Запуск:  python3 tools/make_wolf_skeleton.py   (нужен numpy)
Результат: public/models/wolf-skeleton.glb

Система координат glTF: +Y вверх, волк смотрит в сторону +Z, левая сторона животного — +X. Единицы — метры.
Имена узлов совпадают с полем parts в src/data/animals.json; в extras узла записаны structure и layer.
"""
import json, math, struct, sys, os
import numpy as np

# ---------------------------------------------------------------- геометрия
class Geo:
    def __init__(self, pos=None, nrm=None, col=None, idx=None):
        self.pos = np.zeros((0, 3), np.float32) if pos is None else pos
        self.nrm = np.zeros((0, 3), np.float32) if nrm is None else nrm
        self.col = np.zeros((0, 3), np.float32) if col is None else col
        self.idx = np.zeros((0, 3), np.int64) if idx is None else idx

def merge(geos):
    geos = [g for g in geos if len(g.pos)]
    out, off = Geo(), 0
    P, N, C, I = [], [], [], []
    for g in geos:
        P.append(g.pos); N.append(g.nrm); C.append(g.col); I.append(g.idx + off); off += len(g.pos)
    out.pos = np.concatenate(P); out.nrm = np.concatenate(N); out.col = np.concatenate(C); out.idx = np.concatenate(I)
    return out

BONE = (0.90, 0.86, 0.76)
TOOTH = (0.97, 0.95, 0.89)

def rot_x(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[1,0,0,0],[0,c,-s,0],[0,s,c,0],[0,0,0,1]], float)
def rot_y(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[c,0,s,0],[0,1,0,0],[-s,0,c,0],[0,0,0,1]], float)
def rot_z(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[c,-s,0,0],[s,c,0,0],[0,0,1,0],[0,0,0,1]], float)
def trans(x, y, z):
    m = np.eye(4); m[:3, 3] = (x, y, z); return m

def xform(g, M):
    R = M[:3, :3]
    p = (g.pos @ R.T + M[:3, 3]).astype(np.float32)
    n = g.nrm @ np.linalg.inv(R).T
    n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
    return Geo(p, n.astype(np.float32), g.col, g.idx)

def mirror_x(g):
    p = g.pos.copy(); p[:, 0] *= -1
    n = g.nrm.copy(); n[:, 0] *= -1
    idx = g.idx[:, ::-1].copy()  # сохраняем направление обхода граней
    return Geo(p, n, g.col, idx)

def ellipsoid(c, r, color=BONE, nu=12, nv=8):
    pts, nrm = [], []
    for j in range(nv + 1):
        v = math.pi * j / nv
        for i in range(nu):
            u = 2 * math.pi * i / nu
            d = np.array([math.sin(v) * math.cos(u), math.cos(v), math.sin(v) * math.sin(u)])
            pts.append(np.array(c) + d * np.array(r))
            nn = d / np.array(r); nrm.append(nn / np.linalg.norm(nn))
    idx = []
    for j in range(nv):
        for i in range(nu):
            a = j * nu + i; b = j * nu + (i + 1) % nu; c2 = (j + 1) * nu + i; d2 = (j + 1) * nu + (i + 1) % nu
            if j != 0: idx.append((a, c2, b))
            if j != nv - 1: idx.append((b, c2, d2))
    return Geo(np.array(pts, np.float32), np.array(nrm, np.float32), np.tile(color, (len(pts), 1)).astype(np.float32), np.array(idx))

def tube(points, radii, color=BONE, sides=6, caps=True):
    P = np.array(points, float); K = len(P)
    R = np.broadcast_to(np.array(radii, float), (K,)).copy() if np.ndim(radii) == 0 else np.array(radii, float)
    T = np.zeros_like(P)
    for i in range(K):
        a = P[max(i - 1, 0)]; b = P[min(i + 1, K - 1)]
        d = b - a; T[i] = d / max(np.linalg.norm(d), 1e-9)
    up = np.array([0, 1, 0.0]) if abs(T[0][1]) < 0.9 else np.array([1, 0, 0.0])
    n = np.cross(T[0], up); n /= np.linalg.norm(n)
    verts, nrms = [], []
    for i in range(K):
        if i:
            n = n - np.dot(n, T[i]) * T[i]
            ln = np.linalg.norm(n)
            if ln < 1e-6:
                n = np.cross(T[i], np.array([0, 1, 0.0]) if abs(T[i][1]) < 0.9 else np.array([1, 0, 0.0]))
            n /= np.linalg.norm(n)
        b = np.cross(T[i], n)
        for s in range(sides):
            a = 2 * math.pi * s / sides
            d = math.cos(a) * n + math.sin(a) * b
            verts.append(P[i] + R[i] * d); nrms.append(d)
    idx = []
    for i in range(K - 1):
        for s in range(sides):
            a = i * sides + s; b = i * sides + (s + 1) % sides
            c2 = (i + 1) * sides + s; d2 = (i + 1) * sides + (s + 1) % sides
            idx += [(a, b, c2), (b, d2, c2)]
    nv = len(verts)
    if caps:
        for end, sgn in ((0, -1), (K - 1, 1)):
            ci = len(verts); verts.append(P[end]); nrms.append(T[end] * sgn)
            for s in range(sides):
                a = end * sides + s; b = end * sides + (s + 1) % sides
                idx.append((ci, a, b) if sgn < 0 else (ci, b, a))
    # шапки получают собственные нормали вдоль оси (чтобы не размывать)
    return Geo(np.array(verts, np.float32), np.array(nrms, np.float32), np.tile(color, (len(verts), 1)).astype(np.float32), np.array(idx))

def cone(base, tip, r, color=TOOTH, sides=5):
    return tube([base, tip], [r, 0.0004], color, sides, caps=False)

def loft_z(stations, color=BONE, sides=10):
    """Сечения вдоль оси Z: stations = [(z, rx, ry, cy)]."""
    verts, nrms, idx = [], [], []
    for (z, rx, ry, cy) in stations:
        for s in range(sides):
            a = 2 * math.pi * s / sides
            verts.append((rx * math.cos(a), cy + ry * math.sin(a), z))
            nn = np.array([math.cos(a) / max(rx, 1e-6), math.sin(a) / max(ry, 1e-6), 0]); nrms.append(nn / np.linalg.norm(nn))
    K = len(stations)
    for i in range(K - 1):
        for s in range(sides):
            a = i * sides + s; b = i * sides + (s + 1) % sides
            c2 = (i + 1) * sides + s; d2 = (i + 1) * sides + (s + 1) % sides
            idx += [(a, b, c2), (b, d2, c2)]
    for end, sgn in ((0, -1), (K - 1, 1)):
        z, rx, ry, cy = stations[end]
        ci = len(verts); verts.append((0, cy, z)); nrms.append((0, 0, sgn))
        for s in range(sides):
            a = end * sides + s; b = end * sides + (s + 1) % sides
            idx.append((ci, a, b) if sgn < 0 else (ci, b, a))
    return Geo(np.array(verts, np.float32), np.array(nrms, np.float32), np.tile(color, (len(verts), 1)).astype(np.float32), np.array(idx))

def box(c, h, color=BONE):
    """Параллелепипед с центром c и полуразмерами h."""
    cx, cy, cz = c; hx, hy, hz = h
    faces = [((1,0,0),[(1,-1,-1),(1,1,-1),(1,1,1),(1,-1,1)]), ((-1,0,0),[(-1,-1,1),(-1,1,1),(-1,1,-1),(-1,-1,-1)]),
             ((0,1,0),[(-1,1,-1),(-1,1,1),(1,1,1),(1,1,-1)]), ((0,-1,0),[(-1,-1,1),(-1,-1,-1),(1,-1,-1),(1,-1,1)]),
             ((0,0,1),[(1,-1,1),(1,1,1),(-1,1,1),(-1,-1,1)]), ((0,0,-1),[(-1,-1,-1),(-1,1,-1),(1,1,-1),(1,-1,-1)])]
    P, N, I = [], [], []
    for nrm, vs in faces:
        b = len(P)
        for v in vs: P.append((cx + v[0]*hx, cy + v[1]*hy, cz + v[2]*hz)); N.append(nrm)
        I += [(b, b+1, b+2), (b, b+2, b+3)]
    return Geo(np.array(P, np.float32), np.array(N, np.float32), np.tile(color, (len(P), 1)).astype(np.float32), np.array(I))

def lerp(a, b, t): return tuple(np.array(a) * (1 - t) + np.array(b) * t)

def bone(a, b, r_mid, r_a, r_b, cap_a=1.35, cap_b=1.35, sides=7, bow=(0, 0, 0)):
    """Кость: слегка расширенная к концам трубка + эпифизы-эллипсоиды."""
    m = tuple(np.array(lerp(a, b, 0.5)) + np.array(bow))
    q1 = tuple(np.array(lerp(a, b, 0.25)) + np.array(bow) * 0.75); q3 = tuple(np.array(lerp(a, b, 0.75)) + np.array(bow) * 0.75)
    g = [tube([a, q1, m, q3, b], [r_a, r_mid * 1.05, r_mid, r_mid * 1.05, r_b], sides=sides, caps=False)]
    g.append(ellipsoid(a, (r_a * cap_a,) * 3, nu=8, nv=6)); g.append(ellipsoid(b, (r_b * cap_b,) * 3, nu=8, nv=6))
    return merge(g)

# ---------------------------------------------------------------- части скелета
def skull_geo():
    """Череп в локальных координатах: начало у затылка, +Z вперёд, длина ≈ 0.26 м."""
    g = []
    g.append(ellipsoid((0, 0.012, 0.075), (0.043, 0.040, 0.072), nu=14, nv=10))            # мозговой отдел
    g.append(ellipsoid((0, 0.030, 0.008), (0.020, 0.017, 0.014), nu=8, nv=6))              # затылочный бугор
    g.append(box((0, 0.048, 0.070), (0.0025, 0.009, 0.055)))                                # сагиттальный гребень
    g.append(loft_z([(0.12, 0.040, 0.034, 0.000), (0.17, 0.030, 0.026, -0.006), (0.22, 0.024, 0.021, -0.009), (0.258, 0.021, 0.018, -0.011)], sides=10))  # морда
    g.append(ellipsoid((0, -0.018, 0.115), (0.036, 0.013, 0.085), nu=10, nv=6))            # основание, нёбо
    for sx in (1, -1):
        g.append(tube([(sx*0.040, 0.004, 0.050), (sx*0.062, 0.000, 0.080), (sx*0.062, -0.006, 0.115), (sx*0.042, -0.011, 0.138)], 0.0052, sides=6))   # скуловая дуга
        ring = [(sx*(0.034 + 0.013*math.cos(a)*0.5), 0.020 + 0.013*math.sin(a), 0.118 + 0.013*math.cos(a)*0.8) for a in np.linspace(0, 2*math.pi, 13)]
        g.append(tube(ring, 0.0028, sides=4, caps=False))                                   # глазница
        g.append(ellipsoid((sx*0.026, -0.030, 0.030), (0.013, 0.011, 0.016), nu=8, nv=6))   # слуховой пузырь
    # верхние зубы: 3 резца, клык, 4 премоляра, 2 моляра с каждой стороны = 20
    y0 = -0.025
    for sx in (1, -1):
        for k, x in enumerate((0.006, 0.012, 0.018)):
            g.append(cone((sx*x, y0, 0.255 - 0.001*k), (sx*x, y0 - 0.011, 0.258 - 0.001*k), 0.0032))
        g.append(cone((sx*0.021, y0 + 0.002, 0.238), (sx*0.021, y0 - 0.027, 0.243), 0.0055))
        for z, h, r in ((0.212, 0.008, 0.0028), (0.198, 0.011, 0.0032), (0.183, 0.012, 0.0035), (0.162, 0.016, 0.0055), (0.143, 0.011, 0.0055), (0.129, 0.007, 0.0035)):
            x = 0.0235 + (0.258 - z) * 0.045
            g.append(cone((sx*x, y0 + 0.002, z), (sx*x, y0 - h, z - 0.001), r, sides=4))
    return merge(g)

def mandible_geo():
    g = []
    y0 = -0.040
    for sx in (1, -1):
        body = [(sx*0.030, -0.048, 0.030), (sx*0.031, -0.046, 0.062), (sx*0.028, -0.046, 0.112), (sx*0.021, -0.045, 0.172), (sx*0.0135, -0.044, 0.236)]
        g.append(tube(body, [0.007, 0.0085, 0.009, 0.0085, 0.0075], sides=7))
        g.append(tube([(sx*0.031, -0.046, 0.060), (sx*0.031, -0.026, 0.056), (sx*0.030, -0.006, 0.058)], [0.0065, 0.0055, 0.0025], sides=5))   # венечный отросток
        g.append(ellipsoid((sx*0.030, -0.038, 0.026), (0.009, 0.008, 0.009), nu=8, nv=6))                                                      # суставной отросток
        g.append(ellipsoid((sx*0.031, -0.052, 0.020), (0.007, 0.007, 0.011), nu=8, nv=6))                                                      # угловой отросток
        # нижние зубы: 3 резца, клык, 4 премоляра, 3 моляра = 11 с каждой стороны = 22
        for k, x in enumerate((0.0045, 0.0085, 0.0125)):
            g.append(cone((sx*x, y0, 0.241 - 0.0015*k), (sx*x, y0 + 0.009, 0.243 - 0.0015*k), 0.003))
        g.append(cone((sx*0.0165, y0 - 0.001, 0.223), (sx*0.0165, y0 + 0.021, 0.228), 0.0052))
        for z, h, r in ((0.200, 0.008, 0.0028), (0.186, 0.010, 0.0032), (0.172, 0.011, 0.0035), (0.157, 0.012, 0.0038), (0.132, 0.015, 0.0055), (0.112, 0.009, 0.0045), (0.098, 0.006, 0.003)):
            x = 0.014 + (0.236 - z) * 0.05
            g.append(cone((sx*x, y0 - 0.001, z), (sx*x, y0 + h, z + 0.001), r, sides=4))
    g.append(ellipsoid((0, -0.045, 0.238), (0.0125, 0.0075, 0.010), nu=8, nv=6))   # симфиз
    m = merge(g)
    # челюсть слегка приоткрыта: поворот вокруг суставного отростка
    pivot = np.array([0, -0.038, 0.026])
    M = trans(*pivot) @ rot_x(math.radians(4)) @ trans(*(-pivot))
    return xform(m, M)

SPINE_Y = 0.678
def vertebra(z, y, length, body_r, spine_h, spine_tilt_deg, trans_w, trans_tilt_deg=0.0, sides=6, wings=False):
    """Позвонок вдоль оси Z в точке (0, y, z)."""
    g = [tube([(0, 0, -length/2), (0, 0, length/2)], body_r, sides=sides)]
    g.append(ellipsoid((0, body_r*0.85, 0), (body_r*0.75, body_r*0.55, length*0.42), nu=8, nv=5))
    t = math.radians(spine_tilt_deg)
    top = (0, body_r + spine_h * math.cos(t), -spine_h * math.sin(t))
    g.append(tube([(0, body_r*0.8, 0), top], [0.0042, 0.0028], sides=4, caps=True))
    for sx in (1, -1):
        tt = math.radians(trans_tilt_deg)
        tip = (sx*trans_w, body_r*0.2, length*0.5*math.sin(tt) + 0.0)
        g.append(tube([(sx*body_r*0.7, 0, 0), tip], [0.0042, 0.0028] if not wings else [0.007, 0.004], sides=4))
    return xform(merge(g), trans(0, y, z))

def spine_region(zs, ys, **kw):
    return merge([vertebra(z, y, **{k: (v[i] if isinstance(v, (list, tuple)) else v) for k, v in kw.items()}) for i, (z, y) in enumerate(zip(zs, ys))])

def cervical_geo():
    # C7 (z=0.44) ... C1 (z=0.63): шея слегка поднимается вперёд
    zs = np.linspace(0.442, 0.632, 7); ys = np.linspace(0.712, 0.765, 7)
    g = []
    for i, (z, y) in enumerate(zip(zs, ys)):
        atlas = (i == 6); axis = (i == 5)
        pitch = -math.atan2(ys[1] - ys[0], zs[1] - zs[0])
        v = vertebra(0, 0, 0.034 if not atlas else 0.030, 0.0135 if not atlas else 0.015, [0.016, 0.014, 0.013, 0.013, 0.014, 0.030, 0.004][i], 20 if not atlas else 0,
                     0.030 if not atlas else 0.055, trans_tilt_deg=15, wings=atlas)
        g.append(xform(v, trans(0, y, z) @ rot_x(pitch)))
    return merge(g)

def thoracic_geo():
    n = 13
    zs = np.linspace(0.395, 0.020, n); ys = np.linspace(SPINE_Y + 0.004, SPINE_Y - 0.004, n)
    heights = [0.072, 0.088, 0.092, 0.090, 0.085, 0.078, 0.070, 0.062, 0.054, 0.046, 0.040, 0.036, 0.034]
    tilts = [28, 28, 26, 24, 22, 18, 14, 8, 3, 0, -4, -8, -10]
    return merge([vertebra(z, y, 0.028, 0.0125, heights[i], tilts[i], 0.026, trans_tilt_deg=0) for i, (z, y) in enumerate(zip(zs, ys))])

def lumbar_geo():
    zs = [-0.012 - 0.0405*i for i in range(7)]; ys = np.linspace(SPINE_Y - 0.006, SPINE_Y - 0.012, 7)
    g = []
    for z, y in zip(zs, ys):
        v = vertebra(z, y, 0.036, 0.0145, 0.034, -12, 0.058, trans_tilt_deg=40, wings=True)
        g.append(v)
    return merge(g)

def sacrum_geo():
    g = [tube([(0, SPINE_Y - 0.014, -0.292), (0, SPINE_Y - 0.016, -0.335), (0, SPINE_Y - 0.019, -0.378)], [0.019, 0.019, 0.015], sides=7)]
    g.append(ellipsoid((0, SPINE_Y - 0.003, -0.335), (0.026, 0.020, 0.044), nu=10, nv=6))
    g.append(tube([(0, SPINE_Y + 0.016, -0.300), (0, SPINE_Y + 0.024, -0.335), (0, SPINE_Y + 0.014, -0.372)], [0.004, 0.005, 0.003], sides=4))
    return merge(g)

def tail_geo():
    g = []; p = np.array([0, SPINE_Y - 0.020, -0.392]); pitch = math.radians(-12)
    for i in range(20):
        L = 0.021 - 0.0004*i; r = max(0.013 - 0.00055*i, 0.0042)
        d = np.array([0, math.sin(pitch), -math.cos(pitch)])  # вперёд -Z, вниз — по pitch
        q = p + d * L * 0.86
        v = [tube([tuple(p), tuple(q)], r, sides=6)]
        if i < 6:
            for sx in (1, -1): v.append(tube([tuple(p + d*L*0.4), tuple(p + d*L*0.4 + np.array([sx*0.013, 0, 0]))], [0.003, 0.002], sides=4))
        g.append(merge(v)); p = p + d * L; pitch -= math.radians(2.6 if i < 12 else 3.2)
    return merge(g)

RIB_H = [0.16, 0.20, 0.235, 0.252, 0.262, 0.266, 0.264, 0.256, 0.242, 0.222, 0.200, 0.172, 0.140]
RIB_W = [0.046, 0.059, 0.068, 0.075, 0.080, 0.083, 0.084, 0.083, 0.080, 0.075, 0.069, 0.063, 0.056]
RIB_ZS = np.linspace(0.395, 0.020, 13)
def rib_path(i, phi_max):
    zs = RIB_ZS[i]; y0 = SPINE_Y - 0.010; h = RIB_H[i]; w = RIB_W[i]
    pts = []
    for phi in np.linspace(0.0, phi_max, 22):
        x = 0.014 + w * math.sin(phi) * (1.0 if phi < math.pi / 2 else 1.0)
        y = y0 - 0.5 * h * (1 - math.cos(phi))
        z = zs - 0.030 * (phi / math.pi)
        pts.append((x, y, z))
    return pts
def ribs_geo():
    g = []
    for i in range(13):
        phi_max = math.pi * (0.93 if i < 9 else (0.70, 0.62, 0.55, 0.48)[i - 9])
        pts = rib_path(i, phi_max)
        r = 0.0060 if i < 9 else 0.0050
        g.append(tube(pts, [r*0.8] + [r]*20 + [r*0.7], sides=5))
    left = merge(g)
    return merge([left, mirror_x(left)])

def sternum_geo():
    g = []
    a = np.array([0, 0.512, 0.398]); b = np.array([0, 0.418, 0.150])
    for k in range(8):
        t = k / 7; c = a * (1 - t) + b * t
        g.append(ellipsoid(tuple(c), (0.011 if k else 0.014, 0.008, 0.019 if k else 0.022), nu=8, nv=6))
    return merge(g)

def scapula_geo():
    top = np.array([0.050, 0.812, 0.312]); gl = np.array([0.100, 0.548, 0.402])
    c = (top + gl) / 2; ax = top - gl; L = np.linalg.norm(ax)
    tilt = -math.atan2(0.090, 0.264)  # верх лопатки отклонён назад
    blade = ellipsoid((0, 0, 0), (0.006, L * 0.5, 0.042), nu=12, nv=10)
    blade = xform(blade, trans(*c) @ rot_x(tilt) @ rot_z(math.radians(10)))
    spine = tube([tuple(gl + (top-gl)*0.18 + np.array([0.008, 0, 0])), tuple(gl + (top-gl)*0.55 + np.array([0.009, 0, -0.006])), tuple(gl + (top-gl)*0.92 + np.array([0.006, 0, -0.012]))], [0.004, 0.005, 0.003], sides=5)
    head = ellipsoid(tuple(gl), (0.017, 0.015, 0.017), nu=8, nv=6)
    return merge([blade, spine, head])

def humerus_geo():
    a = (0.100, 0.545, 0.405); b = (0.098, 0.425, 0.252)
    g = [bone(a, b, 0.0105, 0.016, 0.0135, sides=8, bow=(0.004, 0, 0))]
    g.append(ellipsoid((0.108, 0.557, 0.398), (0.010, 0.011, 0.011), nu=8, nv=6))   # большой бугор
    return merge(g)

def forearm_geo():
    carp = (0.086, 0.200, 0.290)
    radius = bone((0.096, 0.415, 0.268), carp, 0.0095, 0.0105, 0.0125, sides=7)
    ulna = bone((0.101, 0.452, 0.232), (0.087, 0.215, 0.276), 0.0065, 0.0095, 0.0045, cap_a=1.2, cap_b=1.0, sides=6)
    return merge([radius, ulna])

def paw_geo(x0, z_carp, y_carp, meta_len, spread, toe_scale=1.0, n_toes=4):
    """Лапа: запястье/предплюсна, пястные/плюсневые кости и пальцы, идущие вперёд-вниз."""
    g = []
    for k in range(3):
        g.append(ellipsoid((x0 + (k-1)*0.009, y_carp - 0.004, z_carp), (0.008, 0.007, 0.009), nu=8, nv=5))
    offs = np.linspace(-spread, spread, n_toes)
    for dx in offs:
        mc0 = (x0 + dx*0.55, y_carp - 0.008, z_carp + 0.002); mc1 = (x0 + dx, y_carp - meta_len, z_carp + 0.016)
        g.append(tube([mc0, mc1], [0.0042, 0.0035], sides=5, caps=True))
        p0 = mc1
        p1 = (x0 + dx*1.05, y_carp - meta_len - 0.030*toe_scale, z_carp + 0.016 + 0.020*toe_scale)
        p2 = (x0 + dx*1.08, y_carp - meta_len - 0.048*toe_scale, z_carp + 0.016 + 0.040*toe_scale)
        g.append(ellipsoid(p0, (0.0048,)*3, nu=6, nv=4))
        g.append(tube([p0, p1], [0.0036, 0.0032], sides=5, caps=False))
        g.append(ellipsoid(p1, (0.0040,)*3, nu=6, nv=4))
        g.append(tube([p1, p2], [0.0032, 0.0028], sides=5, caps=False))
        g.append(cone(p2, (p2[0], max(p2[1] - 0.010*toe_scale, 0.001), p2[2] + 0.014*toe_scale), 0.0034, color=BONE))
    return merge(g)

def forepaw_geo():
    return paw_geo(0.086, 0.290, 0.196, 0.118, 0.016)

def pelvis_geo():
    g = []
    for sx in (1, -1):
        ilium = ellipsoid((0, 0, 0), (0.007, 0.046, 0.066), nu=12, nv=8)
        g.append(xform(ilium, trans(sx*0.060, 0.640, -0.335) @ rot_x(math.radians(18)) @ rot_z(sx*math.radians(22))))
        g.append(ellipsoid((sx*0.082, 0.552, -0.425), (0.021, 0.021, 0.021), nu=10, nv=6))                              # вертлужная впадина
        g.append(tube([(sx*0.080, 0.560, -0.420), (sx*0.066, 0.575, -0.480), (sx*0.060, 0.572, -0.506)], [0.011, 0.010, 0.013], sides=6))    # седалищная
        g.append(tube([(sx*0.076, 0.545, -0.430), (sx*0.040, 0.515, -0.440), (sx*0.010, 0.505, -0.450)], [0.009, 0.008, 0.008], sides=6))    # лобковая
        g.append(tube([(sx*0.060, 0.600, -0.375), (sx*0.076, 0.572, -0.405)], 0.012, sides=6))                                                # шейка подвздошной
    g.append(ellipsoid((0, 0.503, -0.452), (0.016, 0.009, 0.012), nu=8, nv=6))   # лобковый симфиз
    return merge(g)

def femur_geo():
    a = (0.086, 0.552, -0.425); b = (0.080, 0.412, -0.300)
    g = [bone(a, b, 0.0115, 0.0195, 0.016, sides=8, bow=(0.002, 0, 0.012))]
    g.append(ellipsoid((0.095, 0.566, -0.428), (0.011, 0.013, 0.012), nu=8, nv=6))      # большой вертел
    g.append(ellipsoid((0.080, 0.405, -0.274), (0.010, 0.012, 0.007), nu=8, nv=6))      # надколенник
    return merge(g)

def lowerleg_geo():
    kn = (0.080, 0.412, -0.300); hock = (0.074, 0.196, -0.392)
    tibia = bone(kn, hock, 0.0092, 0.0165, 0.0105, sides=7)
    fibula = tube([(0.085, 0.395, -0.318), (0.080, 0.300, -0.352), (0.076, 0.205, -0.396)], [0.0040, 0.0036, 0.0045], sides=5)
    return merge([tibia, fibula])

def hindpaw_geo():
    g = [tube([(0.074, 0.200, -0.393), (0.074, 0.244, -0.432)], [0.011, 0.008], sides=6),   # пяточная кость
         ellipsoid((0.074, 0.246, -0.434), (0.009, 0.010, 0.010), nu=8, nv=6)]
    g.append(paw_geo(0.074, -0.388, 0.196, 0.118, 0.014, toe_scale=0.95))
    return merge(g)

# ---------------------------------------------------------------- сборка
def parts():
    P = []
    def add(name, structure, geo): P.append((name, structure, geo))
    add('skull', 'skull', xform(skull_geo(), trans(0, 0.742, 0.640) @ rot_x(math.radians(8))))
    add('mandible', 'mandible', xform(mandible_geo(), trans(0, 0.742, 0.640) @ rot_x(math.radians(8))))
    add('cervical-spine', 'cervical-spine', cervical_geo())
    add('thoracic-spine', 'thoracic-spine', thoracic_geo())
    add('lumbar-spine', 'lumbar-spine', lumbar_geo())
    add('sacrum', 'sacrum', sacrum_geo())
    add('tail', 'tail', tail_geo())
    add('ribs', 'ribs', ribs_geo())
    add('sternum', 'sternum', sternum_geo())
    add('pelvis', 'pelvis', pelvis_geo())
    for side, mir in (('l', False), ('r', True)):
        for name, fn in (('scapula', scapula_geo), ('humerus', humerus_geo), ('forearm', forearm_geo), ('forepaw', forepaw_geo),
                         ('femur', femur_geo), ('lower-leg', lowerleg_geo), ('hindpaw', hindpaw_geo)):
            g = fn()
            add(f'{name}-{side}', name, mirror_x(g) if mir else g)
    return P

COPYRIGHT = "BIOVERSE schematic wolf skeleton. Generated by tools/make_wolf_skeleton.py. CC0-1.0 (public domain dedication)."

def write_glb(path, parts_list):
    bin_chunks, views, accessors, meshes, nodes, materials = [], [], [], [], [], []
    materials.append({"name": "bone-vertex-color", "pbrMetallicRoughness": {"baseColorFactor": [1, 1, 1, 1], "metallicFactor": 0.0, "roughnessFactor": 0.62}})
    off = 0
    def add_view(data, target=None):
        nonlocal off
        pad = (-len(data)) % 4
        views.append({"buffer": 0, "byteOffset": off, "byteLength": len(data), **({"target": target} if target else {})})
        bin_chunks.append(data + b"\0" * pad); off += len(data) + pad
        return len(views) - 1
    tri_total = 0
    for name, structure, g in parts_list:
        pos = g.pos.astype('<f4'); nrm = g.nrm.astype('<f4')
        col = np.concatenate([np.clip(g.col * 255 + 0.5, 0, 255).astype(np.uint8), np.full((len(g.col), 1), 255, np.uint8)], axis=1)
        use32 = len(pos) > 65535
        idx = g.idx.reshape(-1).astype('<u4' if use32 else '<u2')
        a_pos = len(accessors); accessors.append({"bufferView": add_view(pos.tobytes(), 34962), "componentType": 5126, "count": len(pos), "type": "VEC3",
                                                  "min": [float(x) for x in pos.min(0)], "max": [float(x) for x in pos.max(0)]})
        a_nrm = len(accessors); accessors.append({"bufferView": add_view(nrm.tobytes(), 34962), "componentType": 5126, "count": len(nrm), "type": "VEC3"})
        a_col = len(accessors); accessors.append({"bufferView": add_view(col.tobytes(), 34962), "componentType": 5121, "normalized": True, "count": len(col), "type": "VEC4"})
        a_idx = len(accessors); accessors.append({"bufferView": add_view(idx.tobytes(), 34963), "componentType": 5125 if use32 else 5123, "count": int(idx.size), "type": "SCALAR"})
        meshes.append({"name": name, "primitives": [{"attributes": {"POSITION": a_pos, "NORMAL": a_nrm, "COLOR_0": a_col}, "indices": a_idx, "material": 0, "mode": 4}]})
        nodes.append({"name": name, "mesh": len(meshes) - 1, "extras": {"structure": structure, "layer": "skeleton"}})
        tri_total += int(idx.size // 3)
    root = {"name": "wolf-skeleton", "children": list(range(len(nodes)))}
    nodes.append(root)
    gltf = {"asset": {"version": "2.0", "generator": "BIOVERSE tools/make_wolf_skeleton.py", "copyright": COPYRIGHT},
            "scene": 0, "scenes": [{"nodes": [len(nodes) - 1], "name": "wolf-skeleton"}], "nodes": nodes, "meshes": meshes,
            "materials": materials, "accessors": accessors, "bufferViews": views, "buffers": [{"byteLength": off}]}
    js = json.dumps(gltf, separators=(",", ":")).encode(); js += b" " * ((-len(js)) % 4)
    bn = b"".join(bin_chunks)
    total = 12 + 8 + len(js) + 8 + len(bn)
    with open(path, "wb") as f:
        f.write(struct.pack("<III", 0x46546C67, 2, total))
        f.write(struct.pack("<II", len(js), 0x4E4F534A)); f.write(js)
        f.write(struct.pack("<II", len(bn), 0x004E4942)); f.write(bn)
    return tri_total, total

if __name__ == "__main__":
    out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), "..", "public", "models", "wolf-skeleton.glb")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    pl = parts()
    tris, size = write_glb(out, pl)
    print(f"{len(pl)} частей, треугольников: {tris}, размер: {size} байт ({size/1024:.0f} КБ) -> {os.path.abspath(out)}")
