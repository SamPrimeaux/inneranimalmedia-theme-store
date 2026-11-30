import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { loadThemeCatalog } from '../src/db-catalog.mjs';

function fixture() {
  const sql = new DatabaseSync(':memory:');
  sql.exec(`
    CREATE TABLE cms_sites(id TEXT,name TEXT,status TEXT);
    CREATE TABLE cms_collections(id TEXT,site_id TEXT,slug TEXT,name TEXT,status TEXT,visibility TEXT);
    CREATE TABLE cms_collection_items(id TEXT,collection_id TEXT,site_id TEXT,item_type TEXT,item_ref TEXT,sort_order INTEGER,status TEXT,presentation_json TEXT);
    CREATE TABLE cms_assets(id TEXT,site_id TEXT,filename TEXT,public_url TEXT,alt_text TEXT,is_live INTEGER,r2_bucket TEXT);
    CREATE TABLE products(
      id INTEGER,slug TEXT,title TEXT,description TEXT,image_url TEXT,price_cents INTEGER,
      site_id TEXT,status TEXT,product_kind TEXT,legacy_product_id TEXT,sku TEXT,version TEXT,
      catalog_visibility TEXT,tags_json TEXT,metadata_json TEXT
    );
    CREATE TABLE agentsam_product_releases(
      id TEXT,product_id TEXT,product_slug TEXT,sku TEXT,version TEXT,r2_key TEXT,sha256 TEXT,
      compatible_schema_version TEXT,artifact_kind TEXT,channel TEXT,release_status TEXT,
      review_status TEXT,r2_bucket TEXT,preview_url TEXT,metadata_json TEXT,
      published_at_unix INTEGER,created_at_unix INTEGER
    );
    INSERT INTO cms_sites VALUES('theme-store','InnerAnimalMedia Theme Store','active'),('app-store','App Store','active');
    INSERT INTO cms_collections VALUES('themes','theme-store','themes','Themes','active','public');
    INSERT INTO products VALUES
      (1,'alpha','Database name','Database copy','https://themes.inneranimalmedia.com/old.webp',100,'theme-store','active','theme','old-alpha','product-alpha','2.0.0','public','["Community","Events"]','{"category":"website-theme","coverUrl":"/fallback.webp","catalog":{"category":"Services","pages":["Home","Contact"],"industries":["Services"],"features":["Bookings"],"catalogSizes":[],"colorway":"wine","publisher":"InnerAnimalMedia"}}'),
      (2,'draft','Draft','',NULL,0,'theme-store','draft','theme','old-draft','draft-sku','1.0.0','public','[]','{}'),
      (3,'foreign','Foreign','',NULL,0,'app-store','active','theme','old-foreign','foreign-sku','1.0.0','public','[]','{}'),
      (4,'new','New theme','New product copy',NULL,0,'theme-store','active','theme',NULL,'new-sku','1.0.0','public','["Journal"]','{"coverUrl":"/previews/new.webp","catalog":{"category":"Editorial","pages":["Home"]}}'),
      (5,'internal','Internal','',NULL,0,'theme-store','active','theme',NULL,'internal-sku','1.0.0','internal','[]','{}'),
      (6,'hidden','Hidden collection item','',NULL,0,'theme-store','active','theme',NULL,'hidden-sku','1.0.0','public','[]','{}'),
      (7,'unlisted','Unlisted','',NULL,0,'theme-store','active','theme',NULL,'unlisted-sku','1.0.0','unlisted','[]','{}');
    INSERT INTO cms_collection_items VALUES
      ('item-alpha','themes','theme-store','product','1',3,'active','{"schema":"iam.cms.product-presentation.v1","caption":"CMS caption override","summary":"CMS presentation summary","cover_asset_id":"cover-alpha","icon_asset_id":null,"gallery_asset_ids":["cover-alpha","gallery-alpha"],"visibility":"public"}'),
      ('item-hidden','themes','theme-store','product','6',4,'hidden','{"schema":"iam.cms.product-presentation.v1","visibility":"public"}');
    INSERT INTO cms_assets VALUES
      ('cover-alpha','theme-store','alpha-cover.webp','https://themes.inneranimalmedia.com/site-media/alpha/aaaaaaaaaaaaaaaa.webp','Alpha cover',1,'theme-store'),
      ('gallery-alpha','theme-store','alpha-gallery.webp','https://themes.inneranimalmedia.com/site-media/alpha/bbbbbbbbbbbbbbbb.webp','Alpha gallery',1,'theme-store');
  `);
  const insert = sql.prepare(`INSERT INTO agentsam_product_releases VALUES(?,?,?,?,?,?,?,'2','theme_zip','release',?,?,'theme-store',?,?,?,?)`);
  const projectHash = 'd'.repeat(64);
  const add = (id, productId, slug, version, hash, status, review, publishedAt) => {
    const projectKey = `install-projects/${slug}/${version}/${projectHash}.json`;
    const metadata = JSON.stringify({
      project_r2_key: projectKey,
      project_sha256: projectHash,
      editable_page_count: 5,
      manifest_page_count: 2,
    });
    insert.run(id, productId, slug, 'iam.theme.' + slug, version,
      `releases/${slug}/${version}/${hash}.zip`, hash, status, review,
      `https://themes.inneranimalmedia.com/theme-packages/${slug}/${version}/preview/`,
      metadata, publishedAt, publishedAt);
  };
  add('r1','old-alpha','alpha','1.0.0','a'.repeat(64),'published','approved',1);
  add('r2','old-alpha','alpha','2.0.0','b'.repeat(64),'published','approved',2);
  add('r3','old-alpha','alpha','3.0.0','c'.repeat(64),'published','unreviewed',3);
  add('r4','4','new','1.0.0','e'.repeat(64),'published','approved',4);
  const db = {
    prepare(query) {
      const statement = sql.prepare(query);
      return { bind(...args) { return { async all() { return { results: statement.all(...args) }; } }; } };
    },
  };
  return { sql, db };
}

test('D1 products, CMS presentation and approved releases own the catalog', async () => {
  const { sql, db } = fixture();
  try {
    const { themes, releases } = await loadThemeCatalog(db);
    assert.deepEqual(themes.map(theme => theme.slug), ['alpha','new','internal','unlisted']);
    const alpha = themes[0];
    assert.equal(alpha.name, 'CMS caption override');
    assert.equal(alpha.summary, 'CMS presentation summary');
    assert.equal(alpha.sku, 'iam.theme.alpha');
    assert.equal(alpha.priceUsd, 1);
    assert.equal(alpha.version, '2.0.0');
    assert.equal(alpha.category, 'Services');
    assert.deepEqual(alpha.tags, ['Community','Events']);
    assert.deepEqual(alpha.pages, ['Home','Contact']);
    assert.deepEqual(alpha.industries, ['Services']);
    assert.deepEqual(alpha.features, ['Bookings']);
    assert.equal(alpha.cardImage, 'https://themes.inneranimalmedia.com/site-media/alpha/aaaaaaaaaaaaaaaa.webp');
    assert.equal(alpha.galleryUrls.length, 2);
    assert.equal(alpha.sortOrder, 3);
    assert.equal(alpha.release.projectKey, `install-projects/alpha/2.0.0/${'d'.repeat(64)}.json`);
    assert.equal(alpha.release.editablePageCount, 5);
    assert.deepEqual(releases.map(release => release.version), ['2.0.0','1.0.0','1.0.0']);
    const newProduct = themes.find(theme => theme.slug === 'new');
    assert.equal(newProduct.cardImage, '/previews/new.webp');
    assert.deepEqual(newProduct.galleryUrls, [{url:'/previews/new.webp',alt:'New theme'}]);
    assert.equal(newProduct.catalogVisibility, 'public');
    assert.equal(themes.find(theme => theme.slug === 'internal').catalogVisibility, 'internal');
    assert.equal(themes.find(theme => theme.slug === 'unlisted').catalogVisibility, 'unlisted');
  } finally { sql.close(); }
});

test('database unavailable never falls back to package manifests', async () => {
  await assert.rejects(loadThemeCatalog(undefined), /database_unavailable/);
});
