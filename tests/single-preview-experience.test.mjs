import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolveDemoAlias } from '../src/preview-routes.mjs';

// This is a UI contract regression guard. All customer-facing preview
// actions operate on the existing live iframe, not a second demo tab.
test('Theme Store has one in-place interactive demo, with fullscreen and Add', () => {
  const src=readFileSync(new URL('../src/ThemeExperience.tsx',import.meta.url),'utf8');
  assert.equal((src.match(/<iframe\s/g)||[]).length,1);
  assert.match(src, /<iframe src=\{theme\.previewUrl!\}/);
  assert.match(src, /onClick=\{fullscreen\} className="experience-demo-button"/);
  assert.match(src, /Return to preview/);
  assert.match(src, /onClick=\{onTry\}>Add/);
  assert.doesNotMatch(src, /href=\{theme\.previewUrl!\}/);
  assert.doesNotMatch(src, /View demo/);
});

test('published Add eligibility is never held in a stale browser catalog cache',()=>{
  const worker=readFileSync(new URL('../src/worker.ts',import.meta.url),'utf8');
  const app=readFileSync(new URL('../src/main.tsx',import.meta.url),'utf8');
  assert.match(worker,/function response\(data: unknown, status = 200, cacheControl = 'public, max-age=120'\)/);
  assert.match(worker,/iam\.theme-catalog\.v1', products \}, 200, 'no-store'\)/);
  assert.match(worker,/agentsam\.website-theme-install-index\.v1',[^\n]+200, 'no-store'\)/);
  assert.match(app,/fetch\('\/api\/catalog', \{ cache: 'no-store' \}\)/);
  assert.match(app,/window\.addEventListener\('focus', refreshCatalog\)/);
  assert.match(app,/document\.addEventListener\('visibilitychange', onVisibilityChange\)/);
});

test('IAPJ preview URL is resolved from the exact published R2 release, not a package alias',()=>{
  const worker=readFileSync(new URL('../src/worker.ts',import.meta.url),'utf8');
  assert.match(worker,/theme\.release\.status !== 'published'/);
  assert.match(worker,/env\.THEME_PACKAGES\.head\(root \+ 'index\.html'\)/);
  assert.match(worker,/return publicDemoUrl\(origin, theme\.slug\)/);
  assert.doesNotMatch(worker,/previewAlias/);
});

test('catalog reads product, collection presentation, cover assets and approved release data from D1',()=>{
  const worker=readFileSync(new URL('../src/worker.ts',import.meta.url),'utf8');
  const loader=readFileSync(new URL('../src/db-catalog.mjs',import.meta.url),'utf8');
  assert.match(worker,/loadThemeCatalog\(env\.DB\)/);
  assert.doesNotMatch(worker,/packageDescriptors|collections\/themes\/current\.json/);
  assert.match(loader,/FROM products p/);
  assert.match(loader,/cms_collection_items/);
  assert.match(loader,/cms_assets/);
  assert.match(loader,/agentsam_product_releases/);
});

test('old IASF direct-demo URLs still resolve to the same versioned R2 preview',()=>{
  const themes=[{slug:'iasf',version:'2.6.19'}];
  assert.equal(resolveDemoAlias('/themes/iasf/presets/iasf/demo/',themes),
    '/theme-packages/iasf/2.6.19/preview/');
  assert.equal(resolveDemoAlias('/themes/iasf/presets/iasf/demo/shop',themes),
    '/theme-packages/iasf/2.6.19/preview/shop');
});
