"""
Gera src/data/territorio.ts a partir das malhas municipais do IBGE (via tbrugz/geodata-br, CC0).

    python -I scripts/gerar-territorio.py assets-inbox/geo/geojs-15-mun.json assets-inbox/geo/geojs-21-mun.json

- Pará e Maranhão na mesma projeção (equiretangular com correção de cosseno na latitude central)
  e na mesma escala, ajustados à caixa do mapa no palco 1920×1080.
- Contorno de cada estado = união dos municípios. Divisas municipais simplificadas, como textura.
- Municípios das unidades: polígono e ponto representativo (centroide; se cair fora do polígono,
  ponto interno). Representa a localização municipal, não o endereço das unidades.
"""
import json
import math
import sys
import unicodedata

from shapely.geometry import shape
from shapely.ops import linemerge, unary_union

BOX = dict(left=700, right=1840, top=70, bottom=1010)
TOL_STATE = 0.012  # graus
TOL_MUN = 0.035

# Base conhecida: 14 unidades em 8 municípios (lista do solicitante, 11/12/2026).
MUNICIPIOS = [
    ('Paragominas', 'PA'), ('Açailândia', 'MA'), ('Dom Eliseu', 'PA'), ('Rondon do Pará', 'PA'),
    ('São Félix do Xingu', 'PA'), ('Tailândia', 'PA'), ('Redenção', 'PA'), ('Santa Luzia', 'MA'),
]


def norm(s):
    return unicodedata.normalize('NFC', s)


def load(path):
    return json.load(open(path, encoding='utf-8'))['features']


pa, ma = (load(p) for p in sys.argv[1:3])
states = {'PA': pa, 'MA': ma}
from shapely.validation import make_valid
geoms = {uf: [make_valid(shape(f["geometry"])).buffer(0) for f in fs] for uf, fs in states.items()}
union = {uf: unary_union(gs) for uf, gs in geoms.items()}
minx = min(u.bounds[0] for u in union.values())
miny = min(u.bounds[1] for u in union.values())
maxx = max(u.bounds[2] for u in union.values())
maxy = max(u.bounds[3] for u in union.values())
lat0 = (miny + maxy) / 2
k = math.cos(math.radians(lat0))
w_deg = (maxx - minx) * k
h_deg = maxy - miny
S = min((BOX['right'] - BOX['left']) / w_deg, (BOX['bottom'] - BOX['top']) / h_deg)
ox = BOX['left'] + ((BOX['right'] - BOX['left']) - w_deg * S) / 2
oy = BOX['top'] + ((BOX['bottom'] - BOX['top']) - h_deg * S) / 2


def proj(lon, lat):
    return ox + (lon - minx) * k * S, oy + (maxy - lat) * S


def ring_d(coords):
    pts = [proj(x, y) for x, y in coords]
    out = []
    last = None
    for x, y in pts:
        p = (round(x, 1), round(y, 1))
        if p != last:
            out.append(p)
            last = p
    if len(out) < 3:
        return ''
    return 'M' + 'L'.join(f'{x:g} {y:g}' for x, y in out) + 'Z'


def poly_d(g):
    polys = [g] if g.geom_type == 'Polygon' else list(g.geoms)
    d = ''
    for p in polys:
        if p.area * S * S < 4:  # ilhas menores que 2×2 px
            continue
        d += ring_d(p.exterior.coords)
    return d


def lines_d(g):
    parts = [g] if g.geom_type == 'LineString' else list(g.geoms)
    d = ''
    for ln in parts:
        pts = [proj(x, y) for x, y in ln.coords]
        if len(pts) < 2:
            continue
        d += 'M' + 'L'.join(f'{x:.1f} {y:.1f}' for x, y in pts)
    return d


out = {'estados': [], 'divisas': {}, 'destaques': []}
for uf in ('PA', 'MA'):
    u = union[uf].buffer(0)
    out['estados'].append({'uf': uf, 'd': poly_d(u.simplify(TOL_STATE, preserve_topology=True))})
    # Divisas internas: limites dos municípios menos o contorno do estado.
    borders = unary_union([g.boundary for g in geoms[uf]]).difference(u.boundary.buffer(0.01))
    if borders.geom_type == 'MultiLineString':
        borders = linemerge(borders)
    out['divisas'][uf] = lines_d(borders.simplify(TOL_MUN, preserve_topology=False))

names = {uf: {norm(f['properties']['name']): (f, g) for f, g in zip(states[uf], geoms[uf])} for uf in states}
for nome, uf in MUNICIPIOS:
    f, g = names[uf][norm(nome)]
    c = g.centroid
    p = c if g.contains(c) else g.representative_point()
    x, y = proj(p.x, p.y)
    out['destaques'].append({
        'nome': nome, 'uf': uf, 'ibge': f['properties']['id'],
        'x': round(x, 1), 'y': round(y, 1), 'lon': round(p.x, 4), 'lat': round(p.y, 4),
        'd': poly_d(g.simplify(TOL_MUN / 3, preserve_topology=True)),
    })

meta = {
    'escalaPxPorGrau': round(S, 3), 'latitudeCentral': round(lat0, 3),
    'limites': [round(v, 4) for v in (minx, miny, maxx, maxy)],
    'caixa': [round(ox, 1), round(oy, 1), round(ox + w_deg * S, 1), round(oy + h_deg * S, 1)],
}
ts = [
    '/**',
    ' * Gerado por scripts/gerar-territorio.py. Não editar à mão.',
    ' * Fonte: malhas municipais do IBGE, via tbrugz/geodata-br (CC0 1.0): geojs-15-mun.json (PA)',
    ' * e geojs-21-mun.json (MA). Mesma projeção equiretangular (cos da latitude central) e mesma',
    ' * escala para os dois estados. Pontos = localização municipal (centroide), não endereço.',
    ' */',
    f'export const PROJECAO = {json.dumps(meta, ensure_ascii=False)} as const;',
    f'export const ESTADOS = {json.dumps(out["estados"], ensure_ascii=False)} as const;',
    f'export const DIVISAS = {json.dumps(out["divisas"], ensure_ascii=False)} as const;',
    f'export const MUNICIPIOS_UNIDADES = {json.dumps(out["destaques"], ensure_ascii=False, indent=0)} as const;',
    '',
]
open('src/data/territorio.ts', 'w', encoding='utf-8').write('\n'.join(ts))
print(json.dumps(meta), {k: len(v['d']) for k, v in zip(('PA', 'MA'), out['estados'])},
      {k: len(v) for k, v in out['divisas'].items()})
for d in out['destaques']:
    print(d['nome'], d['uf'], d['x'], d['y'], d['lon'], d['lat'])
