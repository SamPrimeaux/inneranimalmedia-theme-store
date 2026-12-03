import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createTheme, createProductRow, createDefinitions, createTokens } from '../src/index.js';
import { materializePrebuild, resolvePrebuildRoot } from '../src/node.js';
import { SECTIONS } from '../content/sections.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const COLOR = /#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(|\boklch\(/;

test('exports a portable prebuild contract', () => {
  const t = createTheme();
  assert.equal(t.slug, 'pragmatics');
  assert.equal(t.portable, true);
  assert.equal(t.prebuildRoot, 'site');
  assert.equal(createProductRow().metadata.origin, 'package_prebuild');
});

test('no colour literal exists outside the token layer', () => {
  const css = read('runtime/pragmatics.css');
  assert.equal(COLOR.test(css), false, 'runtime/pragmatics.css must use tokens only');
  for (const d of SECTIONS) assert.equal(COLOR.test(d.html), false, d.key + ' markup must not carry colours');
  assert.equal(/#[0-9a-fA-F]{3,8}\b/.test(read('runtime/pragmatics.js').replace(/'#eeeeee'/, '')), false, 'runtime reads colours from tokens');
});

test('tokens resolve and every case tone has its variables', () => {
  const t = createTokens();
  for (const k of ['--page', '--ink', '--accent-a', '--accent-b-wash', '--accent-c-deeper', '--color-neutral-900']) assert.ok(t[k], k);
  const css = read('site/assets/pragmatics.css');
  for (const tone of ['neutral', 'dark', 'a', 'b', 'c']) assert.ok(css.includes('.tone-' + tone + '{'), 'tone ' + tone);
});

test('ships no real person, brand or customer data', () => {
  const banned = /inner\s?animal|meaux|primeaux|lafayette|louisiana|fuel\s?n|legendary|companions of|clay\.global|dreamhouse/i;
  for (const f of ['content/pages.json', 'content/theme.json', 'content/sections.mjs', 'runtime/pragmatics.js', 'runtime/pragmatics.css']) assert.equal(banned.test(read(f)), false, f);
  const mail = [...read('content/pages.json').matchAll(/[\w.-]+@[\w.-]+/g)].map((m) => m[0]);
  assert.ok(mail.every((m) => m.endsWith('.example')), 'only reserved .example addresses');
});

test('definitions are complete and editable', () => {
  const defs = createDefinitions();
  assert.equal(defs.length, SECTIONS.length);
  for (const d of defs) {
    assert.match(d.definition_key, /^pragmatics:[a-z-]+$/);
    assert.ok(d.template_html.includes('{{@section}}'), d.definition_key + ' needs an editor hook');
    assert.ok(Object.keys(d.settings_schema_json.properties).length > 0, d.definition_key + ' has fields');
  }
});

test('install project is a real, editable CMS project', () => {
  const p = JSON.parse(read('install-project.json'));
  assert.equal(p.schema, 'agentsam.theme-project.v1');
  assert.equal(p.id, 'theme_pragmatics');
  assert.ok(p.pages.length >= 8 && p.pages.length <= 80);
  assert.equal(new Set(p.pages.map((x) => x.slug)).size, p.pages.length);
  for (const page of p.pages) {
    assert.ok(page.template.includes('<!--theme-section:'), page.slug);
    assert.equal(/<script(?:\s|>)/i.test(page.template), false, page.slug + ' template has no scripts');
    assert.ok(page.sections.some((s) => s.schema.fields.length), page.slug + ' has editor fields');
    for (const s of page.sections) assert.ok(page.template.includes(`<!--theme-section:${s.key}-->`), s.key);
  }
});

test('preview site is complete, relative and does not hide content at rest', () => {
  const root = resolvePrebuildRoot();
  for (const f of fs.readdirSync(root).filter((n) => n.endsWith('.html'))) {
    const html = fs.readFileSync(path.join(root, f), 'utf8');
    assert.equal(/(?:href|src)="\//.test(html), false, f + ' uses root-absolute URLs');
    assert.equal(/https?:\/\/(?!example)/.test(html.replace(/https?:\/\/www\.w3\.org[^"']*/g, '')), false, f + ' makes no remote requests');
    assert.equal(/{{|}}/.test(html), false, f + ' has unresolved template tags');
  }
  const css = read('site/assets/pragmatics.css');
  assert.ok(css.includes('.reveal-ready [data-reveal]:not(.is-visible)'), 'hidden state only after the runtime is ready');
});

test('materializes under any base path', () => {
  const parent = fs.mkdtempSync(path.join(os.tmpdir(), 'agentsam-pragmatics-'));
  try {
    const r = materializePrebuild(path.join(parent, 'public'), { basePath: '/customer123/', canonicalOrigin: 'https://customer123.example/' });
    assert.equal(r.basePath, '/customer123/');
    assert.ok(fs.existsSync(path.join(parent, 'public', 'index.html')));
    assert.ok(fs.existsSync(path.join(parent, 'public', 'assets', 'vendor', 'three.min.js')));
  } finally { fs.rmSync(parent, { recursive: true, force: true }); }
});

test('built output matches its sources', async () => {
  const before = read('install-project.json');
  const { build } = await import('../scripts/build.mjs');
  build();
  assert.equal(read('install-project.json'), before, 'run npm run build and commit the result');
});
