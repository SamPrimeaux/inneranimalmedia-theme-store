#!/usr/bin/env node
/**
 * Build the Pragmatics package from its single content source.
 *
 *   content/theme.json     tokens: neutral + accent hues, fonts, motion      -> site/assets/pragmatics.css
 *   content/sections.mjs   section definitions (fields, blocks, markup)      -> definitions.json, every page
 *   content/pages.json     pages and the sample content that fills them      -> site/*.html, install-project.json
 *   runtime/*              layout CSS, behaviour, the 3D library             -> site/assets/*
 *
 * The static preview (site/) and the CMS install project are rendered from the same definitions and the
 * same content, so they cannot drift. Run: node scripts/build.mjs [--check]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SECTIONS, TONE_THEME } from '../content/sections.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const write = (p, data) => { const f = path.join(ROOT, p); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, data); };
const THEME = JSON.parse(read('content/theme.json'));
const CONTENT = JSON.parse(read('content/pages.json'));
const PKG = JSON.parse(read('package.json'));
const SLUG = PKG.agentsam.slug;
const VERSION = PKG.version;
const PREVIEW = `https://themes.inneranimalmedia.com/theme-packages/${SLUG}/${VERSION}/preview/`;
const DEFS = Object.fromEntries(SECTIONS.map((d) => [d.key, d]));

/* ---------- colour: OKLCH -> sRGB hex, reduced in chroma until it fits the gamut ---------- */
function oklchToHex(L, C, hDeg) {
  const h = (hDeg * Math.PI) / 180;
  for (let c = C; c >= 0; c -= 0.002) {
    const a = c * Math.cos(h), b = c * Math.sin(h);
    const l_ = L + 0.3963377774 * a + 0.2158037573 * b, m_ = L - 0.1055613458 * a - 0.0638541728 * b, s_ = L - 0.0894841775 * a - 1.2914855480 * b;
    const l = l_ ** 3, m = m_ ** 3, s = s_ ** 3;
    const rgb = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s];
    if (rgb.every((v) => v >= -0.0005 && v <= 1.0005)) {
      return '#' + rgb.map((v) => { const x = Math.min(1, Math.max(0, v)); const g = x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055; return Math.round(g * 255).toString(16).padStart(2, '0'); }).join('');
    }
  }
  return '#808080';
}

export function resolveTokens(theme = THEME) {
  const { hue, chroma } = theme.neutral;
  const steps = { 5: 0.975, 100: 0.93, 200: 0.86, 300: 0.78, 400: 0.70, 500: 0.62, 600: 0.52, 700: 0.42, 800: 0.32, 850: 0.25, 900: 0.19 };
  const v = {};
  for (const [k, L] of Object.entries(steps)) v[`--color-neutral-${k}`] = oklchToHex(L, chroma, hue);
  v['--color-black'] = oklchToHex(0.11, chroma, hue);
  v['--color-white'] = '#ffffff';
  v['--page'] = 'var(--color-white)'; v['--page-alt'] = 'var(--color-neutral-5)';
  v['--ink'] = 'var(--color-black)'; v['--ink-muted'] = 'var(--color-neutral-600)'; v['--line'] = 'var(--color-neutral-100)';
  v['--dark-section'] = 'var(--color-neutral-900)'; v['--on-dark'] = 'var(--color-white)';
  v['--accent'] = 'var(--accent-a)';
  v['--glass-light'] = 'color-mix(in srgb, var(--color-white) 50%, transparent)';
  v['--glass-dark'] = 'color-mix(in srgb, var(--color-black) 50%, transparent)';
  for (const [name, { hue: ah, chroma: ac }] of Object.entries(theme.accents)) {
    v[`--accent-${name}`] = oklchToHex(0.62, ac, ah);
    v[`--accent-${name}-soft`] = oklchToHex(0.86, ac * 0.45, ah);
    v[`--accent-${name}-deep`] = oklchToHex(0.30, ac * 0.55, ah);
    v[`--accent-${name}-deeper`] = oklchToHex(0.22, ac * 0.45, ah);
    v[`--accent-${name}-wash`] = oklchToHex(0.955, ac * 0.17, ah);
  }
  v['--font-text'] = theme.fonts.text; v['--font-display'] = theme.fonts.display;
  v['--weight-medium'] = String(theme.fonts.weightMedium); v['--weight-bold'] = String(theme.fonts.weightBold);
  v['--ease-primary'] = theme.motion.easePrimary; v['--reveal-distance'] = theme.motion.reveal;
  return v;
}
const tokenCss = (vars) => ':root {\n' + Object.entries(vars).map(([k, val]) => `  ${k}: ${val};`).join('\n') + '\n}\n';

/* ---------- mock frames: abstract, wordless, colourless ---------- */
const bars = (n) => Array.from({ length: n }, () => '<div class="rowl"><i></i><i></i><i></i></div>').join('');
const grid3 = '<div class="grid3"><span></span><span></span><span></span></div>';
function mockInner(kind) {
  switch (kind) {
    case 'dash': return bars(3) + grid3;
    case 'list': case 'form': return '<div class="big s"></div>' + bars(3) + '<span class="chip"></span>';
    case 'canvas': return '<div class="split"><div><div class="ln"></div><div class="ln" style="width:40%;margin-top:8px"></div></div><div><div class="ln" style="width:70%"></div></div></div>' + grid3;
    case 'cad': return '<div class="split"><canvas data-scene data-shape="ring" data-seed="7"></canvas><div><div class="ln"></div><div class="ln" style="width:80%;margin-top:8px"></div><div class="ln" style="width:50%;margin-top:8px"></div></div></div>';
    case 'store': return '<div class="big s"></div>' + grid3 + grid3;
    default: return '<div class="big"></div><div class="split"><div><div class="ln"></div><div class="ln" style="width:42%;margin-top:8px"></div><span class="chip" style="margin-top:14px"></span></div><canvas data-scene data-shape="orbs" data-seed="3"></canvas></div>';
  }
}
const mockHtml = (kind) => `<div class="frame"><div class="ui"><div class="bar"><i></i><i></i><i></i><b><i></i><i></i><i></i></b></div><div class="body">${mockInner(kind)}</div></div></div>`;
const phoneHtml = () => '<div class="phone"><div class="ui"><div class="bar"><i></i><i></i><i></i></div><div class="body"><div class="big"></div><div class="ln"></div><div class="ln" style="width:40%"></div>' + grid3 + '<span class="chip"></span></div></div></div>';

/* ---------- template renderer ---------- */
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/\{/g, '&#123;');
const nn = (n) => String(n).padStart(2, '0');

function renderScope(tpl, scope, meta, collect) {
  // 1. block loops (rendered first so every inner tag sees the item scope)
  let out = tpl.replace(/\{\{#each (\w+)\}\}([\s\S]*?)\{\{\/each\}\}/g, (_, list, body) => {
    const items = meta.blocks?.[list] || [];
    return items.map((item, i) => {
      const key = `${list}_${i + 1}`;
      const html = renderScope(body, { ...scope, ...item }, { ...meta, blockKey: key, n: i + 1 }, collect);
      collect?.push({ key, list, values: item, html });
      return html;
    }).join('');
  });
  // 2. conditionals on select values
  out = out.replace(/\{\{#is (\w+) ([\w-]+)\}\}([\s\S]*?)\{\{\/is\}\}/g, (_, f, val, body) => (String(scope[f]) === val ? body : ''));
  // 3. editor hooks and counters
  out = out.replace(/\{\{@section\}\}/g, `data-theme-section="${meta.sectionKey}" data-theme-project-field="__section"`)
    .replace(/\{\{@block\}\}/g, meta.blockKey ? `data-theme-block="${meta.blockKey}"` : '')
    .replace(/\{\{@theme\}\}/g, TONE_THEME[scope.tone] || 'light')
    .replace(/\{\{@nn\}\}/g, nn(meta.n || 0)).replace(/\{\{@n\}\}/g, String(meta.n || 0));
  // 4. frames
  out = out.replace(/\{\{>mock (\w+)\}\}/g, (_, f) => mockHtml(scope[f])).replace(/\{\{>phone (\w+)\}\}/g, () => phoneHtml());
  // 5. values, then editor bindings
  out = out.replace(/\{\{(\w+)\}\}/g, (_, k) => esc(scope[k]));
  return out.replace(/data-f="(\w+)"/g, 'data-theme-project-field="$1"');
}

function expandBlocks(blocks) {
  const r = {};
  for (const [k, v] of Object.entries(blocks || {})) r[k] = typeof v === 'string' && v.startsWith('@') ? CONTENT[v.slice(1)] : v;
  return r;
}

function defaultsOf(def) { return Object.fromEntries(def.fields.map((f) => [f.key, f.default ?? ''])); }

/** Render one section instance. Returns markup plus the editor description of it. */
export function renderSection(def, instance, sectionKey) {
  const content = { ...defaultsOf(def), ...(instance.content || {}) };
  const blocks = expandBlocks(instance.blocks);
  const collected = [];
  const html = renderScope(def.html, content, { sectionKey, blocks }, collected);
  return { def, sectionKey, content, blocks, html, collected };
}

/* ---------- editor schema (what the install project exposes) ---------- */
const binding = (f) => (f.type === 'link' ? { attribute: 'href' } : f.type === 'media' ? { attribute: 'src' } : {});
const editorField = (f) => ({ key: f.key, label: f.label, type: f.type === 'textarea' ? 'text' : f.type, group: f.group || 'Content', ...(f.type === 'textarea' ? { multiline: true } : {}), ...(f.options ? { options: f.options } : {}), binding: binding(f) });

function installSection(r, order) {
  const { def, sectionKey, content, collected } = r;
  const blockDefs = def.blocks || {};
  const editorBlocks = collected.map((b) => ({
    key: b.key, label: blockDefs[b.list].label, kind: 'block', list: b.list,
    fields: blockDefs[b.list].fields.map(editorField), settings: [], html: b.html
  }));
  const fieldKeys = new Set(def.fields.map((f) => f.key));
  const values = {};
  for (const k of fieldKeys) values[k] = content[k];
  for (const b of collected) values[b.key] = Object.fromEntries(blockDefs[b.list].fields.map((f) => [f.key, b.values[f.key] ?? f.default ?? '']));
  values.__editor = { templateKey: sectionKey, visibility: { enabled: true }, blocks: collected.map((b) => ({ id: b.key, templateKey: b.key })) };
  return {
    key: sectionKey, name: def.label, definitionKey: `${SLUG}:${def.key}`, zone: def.zone, sourceKind: `${SLUG}-section`,
    ...(def.key === 'site-header' ? { globalKey: 'site-header' } : def.key === 'site-footer' ? { globalKey: 'site-footer' } : {}),
    html: r.html, content: values, version: 0, status: 'draft', sort_order: order,
    schema: {
      key: sectionKey, label: def.label, zone: def.zone, sourceKind: `${SLUG}-section`,
      fields: def.fields.map(editorField), settings: [], blocks: editorBlocks,
      capabilities: { reorder: def.zone === 'BODY', duplicate: def.zone === 'BODY', reusable: true, maxBlocks: Object.fromEntries(Object.entries(blockDefs).map(([k, v]) => [k, v.max])) }
    }
  };
}

/* ---------- pages ---------- */
function caseSections(c, i, all) {
  const next = all[(i + 1) % all.length];
  const nextItem = CONTENT.workItems.find((w) => w.href === `case-${next.slug}.html`);
  return [
    { def: 'case-hero', content: { client: c.client, subtitle: c.subtitle, desc: c.desc, tone: c.tone, scene_shape: c.scene_shape, scene_seed: c.scene_seed, visit_href: c.visit_href }, blocks: { services: c.services.map((label) => ({ label })) } },
    { def: 'case-gallery', content: { tone: 'none', layout: 'g21' }, blocks: { items: c.gallery } },
    { def: 'case-text', content: { heading: c.story[0].heading, body: c.story[0].body, tone: 'none' } },
    { def: 'case-media', content: { mock: c.mock, tone: c.tone === 'dark' ? 'dark' : c.tone } },
    { def: 'case-text', content: { heading: c.story[1].heading, body: c.story[1].body, tone: 'none' } },
    { def: 'case-slider', content: { tone: c.tone }, blocks: { slides: c.slides } },
    { def: 'case-devices', content: { mock: c.device_mock, tone: c.tone } },
    { def: 'case-next', content: { title: next.client, outcome: nextItem?.outcome || next.subtitle, href: `case-${next.slug}.html` } }
  ];
}

function allPages() {
  const pages = CONTENT.pages.map((p) => ({ ...p }));
  CONTENT.caseStudies.forEach((c, i, all) => pages.push({ slug: `case-${c.slug}`, file: `case-${c.slug}.html`, title: c.client, description: c.subtitle, sections: caseSections(c, i, all) }));
  return pages;
}

const HEAD = (page, brand, css) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(page.title)} | ${esc(brand)}</title>${page.description ? `<meta name="description" content="${esc(page.description)}">` : ''}${css}</head>`;

function build() {
  const vars = resolveTokens();
  const css = read('runtime/scale.css') + '\n' + tokenCss(vars) + '\n' + read('runtime/pragmatics.css');
  write('site/assets/pragmatics.css', css);
  write('site/assets/pragmatics.js', read('runtime/pragmatics.js'));
  fs.mkdirSync(path.join(ROOT, 'site/assets/vendor'), { recursive: true });
  fs.copyFileSync(path.join(ROOT, 'runtime/three.min.js'), path.join(ROOT, 'site/assets/vendor/three.min.js'));
  fs.copyFileSync(path.join(ROOT, 'runtime/THREE-LICENSE.txt'), path.join(ROOT, 'site/assets/vendor/three.LICENSE.txt'));

  const header = renderSection(DEFS['site-header'], CONTENT.globals.header, 'section_header');
  const footer = renderSection(DEFS['site-footer'], CONTENT.globals.footer, 'section_footer');
  const brand = header.content.brand;
  const skip = THEME.strings?.skip || 'Skip to content';
  const project = {
    schema: 'agentsam.theme-project.v1', id: `theme_${SLUG}`, name: THEME.name, tokens: vars,
    sourceThemeId: SLUG, sourcePackage: PKG.name, sourcePackageVersion: VERSION, sourcePreviewUrl: PREVIEW, sourceReleaseSha256: null,
    sourceCmsManifestSchema: 'iam.theme-package.v1', sourceManifestPageCount: 0, sourceRoutesNotRendered: [], sourcePagesDetected: 0, sourceAssetErrors: [],
    revision: 0, version: '0.1.0',
    runtime: { styles: ['assets/pragmatics.css'], scripts: ['assets/vendor/three.min.js', 'assets/pragmatics.js'], note: 'Behaviour only (menu, reveal, filters, 3D scenes). Page markup is complete without it.' },
    pages: []
  };
  const pages = allPages();
  for (const page of pages) {
    const rendered = page.sections.map((s, i) => renderSection(DEFS[s.def], s, `section_${i + 1}`));
    const body = rendered.map((r) => r.html).join('');
    // Static preview: a normal multi-page site that works from any base path (relative links only).
    const html = HEAD(page, brand, '<link rel="stylesheet" href="assets/pragmatics.css">') +
      `<body><a class="sr" href="#main">${esc(skip)}</a>${header.html}<main id="main">${body}</main>${footer.html}<script src="assets/vendor/three.min.js"></script><script src="assets/pragmatics.js"></script></body></html>`;
    write(`site/${page.file}`, html.replace(/ data-theme-(?:section|block|project-field)="[^"]*"/g, ''));
    // Install project: the same sections, wrapped as editable theme sections with markers instead of markup.
    const secs = [installSection(header, 0), ...rendered.map((r, i) => installSection(r, i + 1)), installSection(footer, rendered.length + 1)];
    const keys = secs.map((s) => s.key);
    const template = HEAD(page, brand, `<base href="${PREVIEW}"><link rel="stylesheet" href="assets/pragmatics.css">`) +
      `<body><!--theme-section:${keys[0]}--><main>${keys.slice(1, -1).map((k) => `<!--theme-section:${k}-->`).join('')}</main><!--theme-section:${keys.at(-1)}--></body></html>`;
    project.pages.push({ slug: page.slug, title: page.title, route: page.slug === 'index' ? '/' : `/${page.file}`, sourceRoute: page.slug === 'index' ? '/' : `/${page.file}`, assetBase: PREVIEW, status: 'draft', template, sections: secs });
  }
  project.sourceManifestPageCount = project.sourcePagesDetected = project.pages.length;
  write('install-project.json', JSON.stringify(project, null, 1) + '\n');

  const definitions = SECTIONS.map((d) => ({
    definition_key: `${SLUG}:${d.key}`, kind: 'section', origin: 'package', status: 'draft', label: d.label, zone: d.zone,
    settings_schema_json: { type: 'object', properties: Object.fromEntries(d.fields.map((f) => [f.key, { title: f.label, type: f.type === 'select' ? 'string' : 'string', ...(f.options ? { enum: f.options } : {}), ...(f.type === 'link' ? { format: 'link' } : {}), default: f.default ?? '' }])) },
    allowed_blocks_json: Object.keys(d.blocks || {}),
    max_blocks: Math.max(0, ...Object.values(d.blocks || {}).map((b) => b.max)),
    block_schemas: d.blocks, template_html: d.html
  }));
  write('definitions.json', JSON.stringify({ schema: 'agentsam.pragmatics.definitions.v1', theme: SLUG, version: VERSION, definitions }, null, 1) + '\n');
  write('tokens.json', JSON.stringify({ schema: 'agentsam.pragmatics.tokens.v1', theme: SLUG, version: VERSION, source: 'content/theme.json', vars }, null, 1) + '\n');
  return { pages: pages.length, sections: SECTIONS.length };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const r = build();
  console.log(`pragmatics: ${r.pages} pages, ${r.sections} section definitions -> site/, install-project.json, definitions.json, tokens.json`);
}
export { build };
