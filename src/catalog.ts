export type ReleaseState = 'preview' | 'published';

export type ThemeRelease = {
  status: ReleaseState;
  sha256: string | null;
  storageKey: string | null;
  previewUrl: string | null;
  projectKey: string | null;
  projectSha256: string | null;
  editablePageCount: number | null;
  manifestPageCount: number | null;
};

/** Product and merchandising fields are read from the Theme Store's D1 records. */
export type ThemeCatalogSource = {
  slug: string;
  sku: string;
  name: string;
  summary: string;
  category: string;
  tags: string[];
  pages: string[];
  industries: string[];
  features: string[];
  catalogSizes: string[];
  colorway: 'wine' | 'violet' | 'paper';
  version: string;
  publisher: string;
  priceUsd: number;
  catalogVisibility: string;
  cardImage: string;
  sortOrder: number;
  previewBuild: string;
  minCmsSchema: string;
  editorial?: { eyebrow: string; headline: string; body: string; notes: string[] };
  iconUrl?: string | null;
  galleryUrls?: { url: string; alt: string }[];
  release: ThemeRelease;
};

export type ThemeReleaseSummary = { slug: string; version: string; sha256: string };

export type ThemeRecord = ThemeCatalogSource & {
  /** Resolved per request only after the matching preview entry exists in R2. */
  previewUrl: string | null;
  downloadReady?: boolean;
  installUrl?: string | null;
};

export function publicTheme(theme: ThemeCatalogSource, previewUrl: string | null): ThemeRecord {
  return {
    ...theme,
    previewUrl,
    downloadReady: theme.release.status === 'published' &&
      !!theme.release.storageKey && !!theme.release.sha256 &&
      !!theme.release.projectKey && !!theme.release.projectSha256,
  };
}
