"""
Gera src/data/einstein.ts a partir de Albert.stl (arte de Einstein fornecida pelo solicitante).

    python -I scripts/gerar-einstein.py <Albert.stl> [variante] [--folha <dir>]

    variante: centro (padrão) | contorno | cortes
    --folha <dir>: grava também os três SVGs (contorno, cortes, centro) para a folha comparativa.

O STL não é um busto: é uma placa de 140 × 140 mm com um desenho de pinceladas em alto-relevo
(base em z = 1,1 mm, traço em z = 3 mm). Por isso a fonte é o corte do relevo em z = 2 mm, que dá
o contorno vetorial exato de cada pincelada. As três variantes do pedido foram adaptadas a isso:

- contorno: curva de nível no meio do relevo (contorno de cada pincelada).
- cortes:   linhas horizontais paralelas, presentes só onde há relevo.
- centro:   eixo central de cada pincelada (esqueleto da máscara), em monolinha.

Tudo é projetado direto nas coordenadas do palco 1920×1080 e simplificado com RDP.
Requer trimesh, shapely, numpy, scikit-image e scipy (venv fora do projeto).
"""
import json
import math
import sys
from pathlib import Path

import numpy as np
import trimesh
from scipy import ndimage
from shapely.geometry import LineString, Polygon
from shapely.ops import unary_union
from skimage.draw import polygon as fill_polygon
from skimage.measure import regionprops
from skimage.morphology import skeletonize

# Caixa do desenho no palco: à direita da frase, acima da régua (y = 889), sem tocar texto nem crédito.
BOX = dict(right=1752, bottom=826, height=470)
Z_CUT = 2.0          # mm, meio do relevo
RASTER = 4           # pixels de máscara por pixel de palco (variante centro)
SPUR = 7.0           # px de palco: ramos soltos menores que isso são ruído do esqueleto
MIN_STROKE = 6.0     # px de palco: traços menores que isso somem na escala da tela
TOL = 0.45           # px de palco, tolerância do RDP
HOLE = 25.0          # px² de palco: furo menor que isso é fresta entre pinceladas (vira laço falso no esqueleto)
IRIS = (10.0, 0.9)   # exceto furo redondo (área ≥ 10 px², circularidade ≥ 0,9): são as íris, que são desenho
CUT_STEP = 6.0       # px de palco entre cortes horizontais


def load_relief(path):
    mesh = trimesh.load(path, force='mesh')
    section = mesh.section(plane_origin=[0, 0, Z_CUT], plane_normal=[0, 0, 1])
    geom = Polygon()
    for loop in section.discrete:  # preenchimento par-ímpar dos laços do corte
        geom = geom.symmetric_difference(Polygon(np.asarray(loop)[:, :2]).buffer(0))
    return mesh, geom


def placement(geom):
    minx, miny, maxx, maxy = geom.bounds
    s = BOX['height'] / (maxy - miny)
    ox = BOX['right'] - (maxx - minx) * s
    oy = BOX['bottom'] - BOX['height']

    def to_stage(x, y):
        return ox + (x - minx) * s, oy + (maxy - y) * s

    return s, to_stage, (ox, oy, BOX['right'], BOX['bottom'])


def fmt(pts):
    return 'M' + 'L'.join(f'{x:.1f} {y:.1f}' for x, y in pts)


def rdp(pts, tol):
    if len(pts) < 3:
        return pts
    ls = LineString(pts).simplify(tol, preserve_topology=False)
    return list(ls.coords)


# ---------------------------------------------------------------- variante: contorno
def variant_contorno(geom, to_stage):
    paths = []
    for part in getattr(geom, 'geoms', [geom]):
        for ring in [part.exterior, *part.interiors]:
            pts = [to_stage(x, y) for x, y in ring.coords]
            if LineString(pts).length < MIN_STROKE * 2:
                continue
            paths.append(rdp(pts, TOL))
    return paths


# ---------------------------------------------------------------- variante: cortes
def variant_cortes(geom, to_stage, frame):
    ox, oy, x1, y1 = frame
    parts = [Polygon([to_stage(x, y) for x, y in p.exterior.coords],
                     [[to_stage(x, y) for x, y in r.coords] for r in p.interiors])
             for p in getattr(geom, 'geoms', [geom])]
    g = unary_union([p.buffer(0) for p in parts])
    paths = []
    y = oy + CUT_STEP / 2
    while y < y1:
        hit = g.intersection(LineString([(ox - 5, y), (x1 + 5, y)]))
        segs = [hit] if hit.geom_type == 'LineString' else list(getattr(hit, 'geoms', []))
        for sgm in segs:
            if sgm.geom_type == 'LineString' and sgm.length >= 1.2:
                (a, _), (b, _) = sgm.coords[0], sgm.coords[-1]
                paths.append([(min(a, b), y), (max(a, b), y)])
        y += CUT_STEP
    return paths


# ---------------------------------------------------------------- variante: centro
NB = [(-1, -1), (-1, 0), (-1, 1), (0, -1), (0, 1), (1, -1), (1, 0), (1, 1)]


def mask_of(geom, to_stage, frame):
    ox, oy, x1, y1 = frame
    w, h = int(math.ceil((x1 - ox) * RASTER)) + 8, int(math.ceil((y1 - oy) * RASTER)) + 8
    m = np.zeros((h, w), bool)
    for part in getattr(geom, 'geoms', [geom]):
        for k, ring in enumerate([part.exterior, *part.interiors]):
            pts = np.array([to_stage(x, y) for x, y in ring.coords])
            rr, cc = fill_polygon((pts[:, 1] - oy) * RASTER + 4, (pts[:, 0] - ox) * RASTER + 4, m.shape)
            m[rr, cc] = (k == 0)
    return m


def close_gaps(m):
    """Fecha frestas: furos pequenos entre pinceladas viram laços falsos no esqueleto.
    Furos pequenos e redondos são as íris e ficam (medido: circularidade 0,94–0,97; frestas ≤ 0,79
    ou menores que 10 px²)."""
    k2 = RASTER * RASTER
    holes, _ = ndimage.label(~m)
    out = m.copy()
    for rp in regionprops(holes):
        a = rp.area / k2
        if a >= HOLE:
            continue
        if a >= IRIS[0] and 4 * math.pi * rp.area / rp.perimeter ** 2 >= IRIS[1]:
            continue
        out[holes == rp.label] = True
    return out


def neighbours(sk, r, c):
    h, w = sk.shape
    return [(r + dr, c + dc) for dr, dc in NB if 0 <= r + dr < h and 0 <= c + dc < w and sk[r + dr, c + dc]]


def trace(sk):
    """Esqueleto → cadeias de pixels entre nós (pontas e junções)."""
    deg = ndimage.convolve(sk.astype(int), np.ones((3, 3), int), mode='constant') - 1
    deg[~sk] = 0
    node = sk & (deg != 2)
    seen = set()
    chains = []
    for r, c in zip(*np.nonzero(node)):
        for nb in neighbours(sk, r, c):
            if ((r, c), nb) in seen:
                continue
            chain = [(r, c), nb]
            prev, cur = (r, c), nb
            while not node[cur]:
                nxt = [p for p in neighbours(sk, *cur) if p != prev and p not in chain[-3:]]
                if not nxt:
                    break
                prev, cur = cur, nxt[0]
                chain.append(cur)
            seen.add((chain[0], chain[1]))
            seen.add((chain[-1], chain[-2]))
            chains.append(chain)
    # laços fechados sem nó
    rest = sk.copy()
    for ch in chains:
        for p in ch:
            rest[p] = False
    lab, n = ndimage.label(rest, np.ones((3, 3)))
    for i in range(1, n + 1):
        pts = list(zip(*np.nonzero(lab == i)))
        if len(pts) < 4:
            continue
        chain = [pts[0]]
        left = set(pts[1:])
        while left:
            r, c = chain[-1]
            nxt = [(r + dr, c + dc) for dr, dc in NB if (r + dr, c + dc) in left]
            if not nxt:
                break
            chain.append(nxt[0])
            left.discard(nxt[0])
        chain.append(chain[0])
        chains.append(chain)
    return chains, node


def cluster_nodes(node):
    lab, _ = ndimage.label(node, np.ones((3, 3)))
    return lab


def merge(chains, lab):
    """Une cadeias através das junções, emparelhando as continuações mais retas."""
    def end_dir(ch, at_start):
        seg = ch[:6] if at_start else ch[-6:][::-1]
        a, b = np.array(seg[0], float), np.array(seg[-1], float)
        v = b - a
        n = np.linalg.norm(v)
        return v / n if n else v

    ends = {}
    for i, ch in enumerate(chains):
        for at_start, p in ((True, ch[0]), (False, ch[-1])):
            k = lab[p]
            if k:
                ends.setdefault(k, []).append((i, at_start))
    parent = list(range(len(chains)))
    links = {}
    for k, lst in ends.items():
        used = set()
        pairs = []
        for a in range(len(lst)):
            for b in range(a + 1, len(lst)):
                if lst[a][0] == lst[b][0]:
                    continue
                da = end_dir(chains[lst[a][0]], lst[a][1])
                db = end_dir(chains[lst[b][0]], lst[b][1])
                pairs.append((float(da @ db), a, b))  # direções saindo da junção: opostas = reta
        for score, a, b in sorted(pairs):
            if a in used or b in used or score > -0.55:
                continue
            used |= {a, b}
            links.setdefault(lst[a], lst[b])
            links.setdefault(lst[b], lst[a])
    # Caminha pelos elos para montar traços longos.
    done = set()
    strokes = []
    for i in range(len(chains)):
        if i in done:
            continue
        # recua até uma ponta sem elo
        cur, at_start = i, True
        guard = 0
        while (cur, at_start) in links and guard < len(chains):
            j, j_start = links[(cur, at_start)]
            if j == i:
                break
            cur, at_start = j, not j_start
            guard += 1
        # avança montando
        pts = []
        start_end = (cur, at_start)
        visited = set()
        while True:
            ch_i, from_start = start_end
            if ch_i in visited:
                break
            visited.add(ch_i)
            ch = chains[ch_i] if from_start else chains[ch_i][::-1]
            pts.extend(ch)
            out_end = (ch_i, not from_start)
            if out_end not in links:
                break
            nxt, nxt_start = links[out_end]
            start_end = (nxt, nxt_start)
        done |= visited
        strokes.append(pts)
    return strokes


def smooth(pts, k=5):
    a = np.array(pts, float)
    if len(a) < k + 2:
        return a
    closed = np.allclose(a[0], a[-1])
    pad = k // 2
    if closed:
        ext = np.vstack([a[-pad - 1:-1], a, a[1:pad + 1]])
    else:
        ext = np.vstack([np.repeat(a[:1], pad, 0), a, np.repeat(a[-1:], pad, 0)])
    ker = np.ones(k) / k
    out = np.column_stack([np.convolve(ext[:, 0], ker, 'valid'), np.convolve(ext[:, 1], ker, 'valid')])
    out[0], out[-1] = a[0], a[-1]
    return out


def variant_centro(geom, to_stage, frame):
    ox, oy, _, _ = frame
    m = close_gaps(mask_of(geom, to_stage, frame))
    sk = skeletonize(m)
    for _ in range(3):  # poda de ramos curtos
        chains, node = trace(sk)
        deg = ndimage.convolve(sk.astype(int), np.ones((3, 3), int), mode='constant') - 1
        removed = False
        for ch in chains:
            free = (deg[ch[0]] == 1) or (deg[ch[-1]] == 1)
            attached = (deg[ch[0]] >= 3) or (deg[ch[-1]] >= 3)
            if free and attached and len(ch) < SPUR * RASTER:
                for p in ch[:-1] if deg[ch[-1]] >= 3 else ch[1:]:
                    sk[p] = False
                removed = True
        sk = skeletonize(sk)
        if not removed:
            break
    chains, node = trace(sk)
    strokes = merge(chains, cluster_nodes(node))
    paths = []
    for st in strokes:
        a = smooth([(c, r) for r, c in st], 2 * RASTER + 1)
        pts = [((x - 4) / RASTER + ox, (y - 4) / RASTER + oy) for x, y in a]
        if LineString(pts).length < MIN_STROKE:
            continue
        paths.append(rdp(pts, TOL))
    return paths


# ---------------------------------------------------------------- saída
def stats(paths):
    return len(paths), sum(len(p) for p in paths)


def ordered(paths):
    """Cada traço começa na ponta esquerda (a saída recolhe da direita para a esquerda)."""
    out = []
    for p in paths:
        if p[0][0] > p[-1][0]:
            p = p[::-1]
        out.append(p)
    return out


def svg(paths, width):
    body = ''.join(f'<path d="{fmt(p)}"/>' for p in paths)
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080" width="1920" height="1080">'
            f'<g fill="none" stroke="#2E3A33" stroke-width="{width}" stroke-linecap="round" stroke-linejoin="round">'
            f'{body}</g></svg>')


def main():
    args = sys.argv[1:]
    sheet = None
    if '--folha' in args:
        i = args.index('--folha')
        sheet = Path(args[i + 1])
        del args[i:i + 2]
    src = args[0]
    pick = args[1] if len(args) > 1 else 'centro'
    mesh, geom = load_relief(src)
    s, to_stage, frame = placement(geom)
    build = {
        'contorno': lambda: variant_contorno(geom, to_stage),
        'cortes': lambda: variant_cortes(geom, to_stage, frame),
        'centro': lambda: variant_centro(geom, to_stage, frame),
    }
    widths = {'contorno': 1.1, 'cortes': 1.4, 'centro': 1.4}
    results = {}
    for name in (build if sheet else [pick]):
        paths = ordered(build[name]())
        results[name] = paths
        n, pts = stats(paths)
        print(f'{name}: {n} paths, {pts} pontos')
        if sheet:
            sheet.mkdir(parents=True, exist_ok=True)
            (sheet / f'einstein-{name}.svg').write_text(svg(paths, widths[name]), encoding='utf-8')
    paths = results[pick]
    n, pts = stats(paths)
    data = [{'d': fmt(p), 'x': round(min(x for x, _ in p), 1), 'r': round(max(x for x, _ in p), 1), 'y': round(max(y for _, y in p), 1)} for p in paths]
    ox, oy, x1, y1 = frame
    meta = {
        'variante': pick, 'traco': widths[pick], 'caixa': [round(ox, 1), round(oy, 1), round(x1, 1), round(y1, 1)],
        'escalaPxPorMm': round(s, 4), 'paths': n, 'pontos': pts,
        'malha': {'triangulos': int(len(mesh.faces)), 'extensaoMm': [round(v, 2) for v in mesh.extents]},
    }
    ts = [
        '/**',
        ' * Gerado por scripts/gerar-einstein.py. Não editar à mão.',
        ' * Fonte: Albert.stl, desenho de Einstein em relevo fornecido pelo solicitante (ver',
        ' * docs/inventario-assets.md: obra derivada, uso não comercial, só nesta apresentação).',
        f' * Variante "{pick}": corte do relevo em z = {Z_CUT} mm, projetado no palco 1920×1080 e simplificado (RDP).',
        ' * Cada traço começa na ponta esquerda; `x` e `r` são os extremos horizontais e `y` o ponto mais baixo.',
        ' */',
        f'export const EINSTEIN = {json.dumps(meta, ensure_ascii=False)} as const;',
        f'export const TRACOS: readonly {{ d: string; x: number; r: number; y: number }}[] = {'[' + ','.join(chr(10) + json.dumps(e, ensure_ascii=False) for e in data) + chr(10) + ']'};',
        '',
    ]
    open('src/data/einstein.ts', 'w', encoding='utf-8').write('\n'.join(ts))


if __name__ == '__main__':
    main()
