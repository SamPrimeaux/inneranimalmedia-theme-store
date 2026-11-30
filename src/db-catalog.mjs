// The public theme catalog is a projection of the existing commerce and CMS
// records. Package manifests are build inputs only; they are never read here.
const SLUG = /^[a-z][a-z0-9-]{0,63}$/;
const VERSION = /^\d+\.\d+\.\d+(?:-[A-Za-z0-9.-]+)?$/;
const HASH = /^[a-f0-9]{64}$/;

function object(value) {
  if (value && typeof value === 'object' && !Array.isArray(value)) return value;
  if (typeof value !== 'string' || !value) return {};
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch { return {}; }
}
function strings(value) {
  if (typeof value === 'string') {
    try { value = JSON.parse(value); } catch { return []; }
  }
  return Array.isArray(value) ? value.filter(item => typeof item === 'string' && item.trim()) : [];
}
function text(value, fallback = '') {
  return typeof value === 'string' && value.trim() ? value.trim() : fallback;
}
function positiveInteger(value) {
  return Number.isSafeInteger(value) && value > 0 ? value : null;
}
function nonNegativeInteger(value) {
  return Number.isSafeInteger(value) && value >= 0 ? value : null;
}
function safeAssetUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return '';
  const candidate = value.trim();
  if (/^\/(?!\/)(?!.*(?:^|\/)\.\.(?:\/|$))[^\s<>"']*$/.test(candidate)) return candidate;
  try {
    const url = new URL(candidate);
    if (url.protocol === 'https:' && url.hostname === 'themes.inneranimalmedia.com' &&
        !url.username && !url.password) return url.href;
  } catch { /* Invalid product media references are omitted. */ }
  return '';
}
function galleryItems(raw, fallbackUrl, fallbackAlt) {
  let parsed = [];
  try { parsed = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch { parsed = []; }
  const items = Array.isArray(parsed) ? parsed.map(item => ({
    url: safeAssetUrl(item?.url),
    alt: text(item?.alt, fallbackAlt),
  })).filter(item => item.url) : [];
  if (!items.length && fallbackUrl) items.push({ url: fallbackUrl, alt: fallbackAlt });
  return items.slice(0, 12);
}

export async function loadThemeCatalog(db) {
  if (!db) throw Error('theme_catalog_database_unavailable');
  const { results = [] } = await db.prepare(`
    SELECT
      p.id,p.slug,p.title,p.description,p.image_url,p.price_cents,p.version AS product_version,
      p.sku,p.catalog_visibility,p.tags_json,p.metadata_json,
      s.name AS site_name,
      ci.sort_order AS collection_sort_order,ci.status AS collection_item_status,
      ci.presentation_json,
      cover.public_url AS cover_url,cover.alt_text AS cover_alt,cover.filename AS cover_filename,
      icon.public_url AS icon_url,
      (
        SELECT json_group_array(json_object(
          'url',gallery_asset.public_url,
          'alt',COALESCE(gallery_asset.alt_text,gallery_asset.filename)
        ))
        FROM json_each(
          CASE
            WHEN json_valid(ci.presentation_json) AND
                 json_valid(json_extract(ci.presentation_json,'$.gallery_asset_ids'))
            THEN json_extract(ci.presentation_json,'$.gallery_asset_ids')
            ELSE '[]'
          END
        ) gallery_ref
        JOIN cms_assets gallery_asset
          ON gallery_asset.id=gallery_ref.value
         AND gallery_asset.site_id=p.site_id
         AND gallery_asset.is_live=1
         AND gallery_asset.r2_bucket='theme-store'
        WHERE gallery_asset.public_url IS NOT NULL
      ) AS gallery_json,
      r.id AS release_id,r.sku AS release_sku,r.version AS release_version,
      r.r2_key,r.sha256,r.compatible_schema_version,r.preview_url,
      r.metadata_json AS release_metadata_json
    FROM products p
    JOIN cms_sites s ON s.id=p.site_id AND s.status='active'
    LEFT JOIN cms_collections c ON c.site_id=p.site_id AND c.slug='themes'
    LEFT JOIN cms_collection_items ci
      ON ci.collection_id=c.id
     AND ci.site_id=p.site_id
     AND ci.item_type='product'
     AND ci.item_ref=CAST(p.id AS TEXT)
    LEFT JOIN cms_assets cover
      ON cover.id=CASE WHEN json_valid(ci.presentation_json)
                       THEN json_extract(ci.presentation_json,'$.cover_asset_id') END
     AND cover.site_id=p.site_id AND cover.is_live=1 AND cover.r2_bucket='theme-store'
    LEFT JOIN cms_assets icon
      ON icon.id=CASE WHEN json_valid(ci.presentation_json)
                      THEN json_extract(ci.presentation_json,'$.icon_asset_id') END
     AND icon.site_id=p.site_id AND icon.is_live=1 AND icon.r2_bucket='theme-store'
    LEFT JOIN agentsam_product_releases r
      ON r.product_slug=p.slug
     AND (r.product_id=CAST(p.id AS TEXT) OR r.product_id=p.legacy_product_id)
     AND r.artifact_kind='theme_zip'
     AND r.channel='release'
     AND r.release_status='published'
     AND r.review_status='approved'
     AND r.r2_bucket='theme-store'
    WHERE p.site_id=?
      AND p.status='active'
      AND p.product_kind='theme'
      AND (c.id IS NULL OR (c.status='active' AND c.visibility='public'))
      AND (ci.id IS NULL OR (
        ci.status='active' AND
        COALESCE(CASE WHEN json_valid(ci.presentation_json)
                      THEN json_extract(ci.presentation_json,'$.visibility') END,'public')='public'
      ))
    ORDER BY COALESCE(ci.sort_order,100000+p.id),p.title,
      (r.version=p.version) DESC,r.published_at_unix DESC,r.created_at_unix DESC,r.id DESC
  `).bind('theme-store').all();

  const records = new Map();
  const releases = [];
  const seenReleases = new Set();
  for (const row of results) {
    if (!SLUG.test(row.slug) || typeof row.title !== 'string' || !row.title.trim() ||
        !Number.isSafeInteger(row.price_cents) || row.price_cents < 0) continue;

    const metadata = object(row.metadata_json);
    const catalog = object(metadata.catalog);
    const presentation = object(row.presentation_json);
    const releaseMetadata = object(row.release_metadata_json);
    const releaseVersion = text(row.release_version);
    const releaseHash = text(row.sha256);
    const expectedStorageKey = 'releases/' + row.slug + '/' + releaseVersion + '/' + releaseHash + '.zip';
    const releaseValid = VERSION.test(releaseVersion) && HASH.test(releaseHash) &&
      row.compatible_schema_version === '2' && typeof row.release_sku === 'string' &&
      row.release_sku.trim() && row.r2_key === expectedStorageKey;
    // Keep every approved immutable release available for historical URLs.
    // products.version is the current release pointer and controls what the
    // public product advertises; a newer historical row must not replace it.
    const approved = releaseValid && releaseVersion === text(row.product_version);

    if (releaseValid) {
      const releaseKey = row.slug + '@' + releaseVersion + ':' + releaseHash;
      if (!seenReleases.has(releaseKey)) {
        seenReleases.add(releaseKey);
        releases.push({ slug: row.slug, version: releaseVersion, sha256: releaseHash });
      }
    }

    // The first row for a product is its newest approved release because the
    // query orders approved release records newest-first after collection order.
    if (records.has(row.id)) continue;

    const name = text(presentation.title, text(presentation.caption, row.title.trim()));
    const summary = text(presentation.summary, text(row.description));
    const tags = strings(row.tags_json);
    const cardImage = safeAssetUrl(row.cover_url) || safeAssetUrl(row.image_url) ||
      safeAssetUrl(catalog.cardImage) || safeAssetUrl(metadata.coverUrl);
    const galleryUrls = galleryItems(row.gallery_json, cardImage, text(row.cover_alt, text(row.cover_filename, name)));
    const projectSha256 = HASH.test(text(releaseMetadata.project_sha256)) ? releaseMetadata.project_sha256 : null;
    const expectedProjectKey = projectSha256
      ? 'install-projects/' + row.slug + '/' + releaseVersion + '/' + projectSha256 + '.json'
      : null;
    const projectKey = approved && releaseMetadata.project_r2_key === expectedProjectKey ? expectedProjectKey : null;
    const editorial = object(catalog.editorial);
    const sitePublisher = text(row.site_name).replace(/\s+Theme Store$/i, '').trim();
    const sortOrder = Number.isSafeInteger(row.collection_sort_order)
      ? row.collection_sort_order
      : (Number.isSafeInteger(catalog.sortOrder) ? catalog.sortOrder : 100000 + Number(row.id));

    records.set(row.id, {
      slug: row.slug,
      sku: approved ? row.release_sku : text(row.sku),
      name,
      summary,
      category: text(catalog.category, text(metadata.themeCategory,
        metadata.category && metadata.category !== 'website-theme' ? metadata.category : 'Themes')),
      tags,
      pages: strings(catalog.pages),
      industries: strings(catalog.industries),
      features: strings(catalog.features).length ? strings(catalog.features) : tags,
      catalogSizes: strings(catalog.catalogSizes),
      colorway: ['wine','violet','paper'].includes(catalog.colorway) ? catalog.colorway : 'paper',
      version: approved ? releaseVersion : '',
      publisher: text(catalog.publisher, sitePublisher || 'InnerAnimalMedia'),
      priceUsd: row.price_cents / 100,
      catalogVisibility: text(row.catalog_visibility, 'internal'),
      cardImage,
      sortOrder,
      previewBuild: text(catalog.previewBuild, 'package'),
      minCmsSchema: approved ? row.compatible_schema_version : '2',
      ...(Object.keys(editorial).length ? { editorial } : {}),
      ...(safeAssetUrl(row.icon_url) ? { iconUrl: safeAssetUrl(row.icon_url) } : {}),
      galleryUrls,
      release: {
        status: approved ? 'published' : 'preview',
        sha256: approved ? releaseHash : null,
        storageKey: approved ? row.r2_key : null,
        previewUrl: approved ? text(row.preview_url) || null : null,
        projectKey,
        projectSha256: projectKey ? projectSha256 : null,
        editablePageCount: projectKey ? positiveInteger(releaseMetadata.editable_page_count) : null,
        manifestPageCount: projectKey ? nonNegativeInteger(releaseMetadata.manifest_page_count) : null,
      },
    });
  }
  return { themes: [...records.values()], releases };
}
