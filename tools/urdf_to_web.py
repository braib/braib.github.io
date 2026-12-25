#!/usr/bin/env python3
"""Turns an expanded URDF and its meshes into one small file for the website.

xacro robot.urdf.xacro > robot.urdf
python3 tools/urdf_to_web.py robot.urdf MESH_DIR public/robots/name.bin --move 'regex of joints that move' --grid 0.001

File: uint32 header length, JSON header, then int16 positions and uint32 triangle indices.
Only joints that match --move stay movable, everything else is merged. Needs numpy.
"""
import argparse, json, math, os, re, struct, sys
import xml.etree.ElementTree as ET
import numpy as np


def mat(o):
    xyz = [float(v) for v in (o.get('xyz') if o is not None and o.get('xyz') else '0 0 0').split()]
    r, p, y = [float(v) for v in (o.get('rpy') if o is not None and o.get('rpy') else '0 0 0').split()]
    cr, sr, cp, sp, cy, sy = math.cos(r), math.sin(r), math.cos(p), math.sin(p), math.cos(y), math.sin(y)
    m = np.eye(4)
    m[:3, :3] = [[cy*cp, cy*sp*sr-sy*cr, cy*sp*cr+sy*sr], [sy*cp, sy*sp*sr+cy*cr, sy*sp*cr-cy*sr], [-sp, cp*sr, cp*cr]]
    m[:3, 3] = xyz
    return m


def stl(path):
    d = open(path, 'rb').read()
    n = struct.unpack('<I', d[80:84])[0] if len(d) > 84 else -1
    if 84 + 50 * n == len(d):
        a = np.frombuffer(d, dtype=np.dtype([('n', '<3f4'), ('v', '<9f4'), ('a', '<u2')]), offset=84, count=n)
        return [(a['v'].reshape(-1, 3).astype(float), np.arange(n * 3).reshape(-1, 3), None)]
    v = np.array([l.split()[1:] for l in d.decode('latin1').splitlines() if l.strip().startswith('vertex')], float)
    return [(v, np.arange(len(v)).reshape(-1, 3), None)]


def obj(path):
    kd, cur = {}, None
    for l in (open(path[:-3] + 'mtl') if os.path.exists(path[:-3] + 'mtl') else []):
        w = l.split()
        if w[:1] == ['newmtl']: cur = w[1]
        if w[:1] == ['Kd']: kd[cur] = [float(x) for x in w[1:4]]
    v, groups, cur = [], {}, None
    for l in open(path):
        w = l.split()
        if not w: continue
        if w[0] == 'v': v.append([float(x) for x in w[1:4]])
        elif w[0] == 'usemtl': cur = w[1]
        elif w[0] == 'f':
            f = [int(x.split('/')[0]) for x in w[1:]]; f = [x - 1 if x > 0 else len(v) + x for x in f]
            groups.setdefault(cur, []).extend([f[0], f[i], f[i + 1]] for i in range(1, len(f) - 1))
    return [(np.array(v), np.array(t), kd.get(k)) for k, t in groups.items()]


def prim(g):
    if g.tag == 'box':
        s = np.array([float(x) for x in g.get('size').split()]) / 2
        v = np.array([[x, y, z] for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]) * s
        return [(v, np.array([[0,1,3],[0,3,2],[4,6,7],[4,7,5],[0,4,5],[0,5,1],[2,3,7],[2,7,6],[0,2,6],[0,6,4],[1,5,7],[1,7,3]]), None)]
    n, r = 28, float(g.get('radius'))
    a = np.arange(n) * 2 * math.pi / n
    if g.tag == 'cylinder':
        h = float(g.get('length')) / 2; ring = np.c_[np.cos(a) * r, np.sin(a) * r]
        v = np.vstack([np.c_[ring, np.full(n, -h)], np.c_[ring, np.full(n, h)], [[0, 0, -h], [0, 0, h]]]); t = []
        for i in range(n):
            j = (i + 1) % n; t += [[i, j, n + j], [i, n + j, n + i], [2 * n, j, i], [2 * n + 1, n + i, n + j]]
        return [(v, np.array(t), None)]
    m = 14; v = [[r * math.sin(math.pi * i / m) * math.cos(b), r * math.sin(math.pi * i / m) * math.sin(b), r * math.cos(math.pi * i / m)] for i in range(m + 1) for b in a]
    t = [q for i in range(m) for j in range(n) for q in ([i*n+j, (i+1)*n+j, (i+1)*n+(j+1) % n], [i*n+j, (i+1)*n+(j+1) % n, i*n+(j+1) % n])]
    return [(np.array(v), np.array(t), None)]


def simplify(v, t, grid):
    """Vertex clustering: points in one grid cell become their average, collapsed triangles go."""
    key = np.floor(v / grid + 0.5).astype(np.int64)
    _, inv = np.unique(key, axis=0, return_inverse=True); inv = inv.reshape(-1); n = inv.max() + 1
    c = np.stack([np.bincount(inv, v[:, i], n) for i in range(3)], 1) / np.bincount(inv, minlength=n)[:, None]
    t = inv[t]; t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])]
    _, keep = np.unique(np.sort(t, 1), axis=0, return_index=True)
    t = t[np.sort(keep)]; used, inv = np.unique(t, return_inverse=True)
    return c[used], inv.reshape(-1, 3)


def main():
    p = argparse.ArgumentParser(); p.add_argument('urdf'); p.add_argument('meshes'); p.add_argument('out')
    p.add_argument('--move', required=True); p.add_argument('--grid', type=float, default=0.001); p.add_argument('--skip', default='^$'); p.add_argument('--strip', default='')
    a = p.parse_args(); root = ET.parse(a.urdf).getroot()
    colours = {m.get('name'): [float(x) for x in m.find('color').get('rgba').split()] for m in root.findall('material') if m.find('color') is not None}
    files = {f: os.path.join(d, f) for d, _, fs in os.walk(a.meshes) for f in fs}
    up = {j.find('child').get('link'): j for j in root.findall('joint')}
    moving = lambda j: re.search(a.move, j.get('name'))

    def home(link):  # nearest link that moves, and the transform to it
        m = np.eye(4)
        while link in up and not moving(up[link]): m = mat(up[link].find('origin')) @ m; link = up[link].find('parent').get('link')
        return link, m
    nodes, parts, cache = [], {}, {}
    for j in root.findall('joint'):
        if not moving(j): continue
        parent, m = home(j.find('parent').get('link')); m = m @ mat(j.find('origin'))
        nodes.append({'name': j.get('name').replace(a.strip, ''), 'link': j.find('child').get('link'), 'parent': parent, 'm': [round(float(x), 6) for x in m.T.reshape(-1)], 'axis': [float(x) for x in (j.find('axis').get('xyz') if j.find('axis') is not None else '1 0 0').split()]})
    before = 0
    for l in root.findall('link'):
        for vis in l.findall('visual'):
            g = vis.find('geometry')[0]; name = os.path.basename(g.get('filename', ''))
            if re.search(a.skip, l.get('name')) or re.search(a.skip, name): continue
            link, m = home(l.get('name')); m = m @ mat(vis.find('origin'))
            if g.tag == 'mesh':
                if name not in files: print('missing', name); continue
                if name not in cache: cache[name] = (obj if name.lower().endswith('obj') else stl)(files[name])
                shapes, s = cache[name], np.array([float(x) for x in (g.get('scale') or '1 1 1').split()])
            else: shapes, s = prim(g), np.ones(3)
            mt = vis.find('material'); col = None
            if mt is not None: col = [float(x) for x in mt.find('color').get('rgba').split()] if mt.find('color') is not None else colours.get(mt.get('name'))
            for v, t, kd in shapes:
                before += len(t); v = v * s; v, t = simplify(v, t, a.grid) if g.tag == 'mesh' else (v, t)
                c = tuple(round(x, 3) for x in (kd or col or [0.7, 0.7, 0.7])[:3]) + ((col or [1] * 4)[3],)
                if np.linalg.det(m[:3, :3]) * np.prod(s) < 0: t = t[:, ::-1]
                parts.setdefault((link, c), []).append((v @ m[:3, :3].T + m[:3, 3], t))
    size = max(np.abs(v).max() for q in parts.values() for v, _ in q); blob, meta, total = b'', [], 0
    pos, idx = [], []; vo = io = 0
    for (link, c), q in parts.items():
        off = np.cumsum([0] + [len(v) for v, _ in q[:-1]]); v = np.vstack([v for v, _ in q]); t = np.vstack([t + o for (_, t), o in zip(q, off)])
        meta.append({'link': link, 'color': c, 'v': [vo, len(v)], 'i': [io, t.size]}); pos.append(np.round(v / size * 32767).astype('<i2')); idx.append(t.astype('<u4').reshape(-1)); vo += len(v); io += t.size; total += len(t)
    head = json.dumps({'scale': size / 32767, 'nodes': nodes, 'parts': meta, 'verts': vo, 'index': io}, separators=(',', ':')).encode(); head += b' ' * (-(len(head) + 4) % 4)
    P = np.vstack(pos).tobytes(); P += b'\0' * (-len(P) % 4)
    open(a.out, 'wb').write(struct.pack('<I', len(head)) + head + P + np.concatenate(idx).tobytes())
    print(f'{a.out}: {before} -> {total} triangles, {os.path.getsize(a.out) // 1024} kB, {len(nodes)} joints, {len(meta)} parts')


main()
