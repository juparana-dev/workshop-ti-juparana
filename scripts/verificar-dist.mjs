/**
 * Verifica o artefato de produção antes da publicação.
 *
 *   node scripts/verificar-dist.mjs [pasta=dist]
 *
 * - index.html e presenter.html presentes; todo recurso referenciado existe no artefato.
 * - Só caminhos relativos: nada de localhost, IP, caminho absoluto da máquina ou raiz do domínio.
 * - Os mesmos arquivos de public/ (fontes, fotos, marca, vídeo), byte a byte.
 * - Retrato de Einstein e malha do território no bundle.
 * - Sem cifras da narrativa financeira removida (lista local opcional em scripts/local/).
 * Sai com código 1 em qualquer falha.
 */
import { readFile, readdir, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join, relative, resolve, dirname } from 'node:path';

const dist = resolve(process.argv[2] ?? 'dist');
const errors = [];
const fail = (m) => errors.push(m);

async function walk(dir) {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...await walk(p)); else out.push(p);
  }
  return out;
}
const sha = async (p) => createHash('sha256').update(await readFile(p)).digest('hex');

const files = await walk(dist);
const rel = new Set(files.map((f) => relative(dist, f).replaceAll('\\', '/')));
for (const need of ['index.html', 'presenter.html']) if (!rel.has(need)) fail(`falta ${need}`);

// Referências em HTML, CSS e JS.
const text = files.filter((f) => /\.(html|css|js)$/.test(f));
for (const f of text) {
  const src = await readFile(f, 'utf8');
  const name = relative(dist, f).replaceAll('\\', '/');
  for (const bad of ['localhost', '127.0.0.1', 'C:/', 'C:\\\\', '/Users/', 'file://']) {
    if (src.includes(bad)) fail(`${name}: contém "${bad}"`);
  }
  const refs = [...src.matchAll(/(?:src|href)="([^"]+)"|url\(([^)]+)\)/g)].map((m) => (m[1] ?? m[2]).replace(/^['"]|['"]$/g, ''));
  for (const r of refs) {
    if (/^(data:|https?:|#|mailto:)/.test(r) || r.includes('${')) continue;
    if (r.startsWith('/')) { fail(`${name}: caminho absoluto na raiz "${r}" (quebra no subcaminho do Pages)`); continue; }
    // CSS resolve em relação ao próprio arquivo; HTML e marcação gerada pelo JS, em relação ao documento.
    const base = f.endsWith('.css') ? dirname(f) : dist;
    const target = relative(dist, resolve(base, r.split(/[?#]/)[0])).replaceAll('\\', '/');
    if (!rel.has(target)) fail(`${name}: referência ausente "${r}"`);
  }
}

// Recursos públicos usados por caminho relativo no JS (marca, vídeo, último quadro).
const js = (await Promise.all(files.filter((f) => f.endsWith('.js')).map((f) => readFile(f, 'utf8')))).join('\n');
for (const m of js.matchAll(/"((?:brand|video|photo|fonts)\/[^"]+\.(?:svg|mp4|jpg|webp|woff2))"/g)) {
  if (!rel.has(m[1])) fail(`bundle referencia ${m[1]}, ausente no artefato`);
}

// public/ copiado sem alteração.
const pub = resolve('public');
for (const f of await walk(pub)) {
  const r = relative(pub, f).replaceAll('\\', '/');
  if (!rel.has(r)) { fail(`public/${r} não está no artefato`); continue; }
  if (await sha(f) !== await sha(join(dist, r))) fail(`public/${r} difere no artefato`);
}

// Conteúdo aprovado no bundle.
const portrait = js.match(/M\d+(?:\.\d)? \d+(?:\.\d)?L/g)?.length ?? 0;
if (!js.includes('q-art')) fail('retrato de Einstein ausente do bundle');
if (!js.includes('Paragominas')) fail('dados do território ausentes do bundle');
for (const need of ['video/fome-de-poder-recortes.mp4', 'video/fome-de-poder-ultimo-quadro.jpg', 'brand/logo-jup.svg']) {
  if (!rel.has(need)) fail(`falta ${need}`);
}

// Sem cifras financeiras.
const restricted = await readFile(resolve('scripts/local/termos-restritos.json'), 'utf8').then(JSON.parse, () => null);
for (const t of ['R$', ...(restricted ?? [])]) {
  for (const f of text) if ((await readFile(f, 'utf8')).includes(t)) fail(`${relative(dist, f)}: contém termo restrito`);
}

let total = 0;
for (const f of files) total += (await stat(f)).size;
console.log(`${files.length} arquivos, ${(total / 1048576).toFixed(1)} MB; ${portrait} trechos de traço no bundle; lista restrita ${restricted ? 'local aplicada' : 'local ausente (só termos genéricos)'}`);
if (errors.length) {
  console.error(errors.map((e) => `FALHA ${e}`).join('\n'));
  process.exit(1);
}
console.log('artefato verificado');
