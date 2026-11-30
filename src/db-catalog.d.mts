import type { ThemeCatalogSource, ThemeReleaseSummary } from './catalog';
export function loadThemeCatalog(db: D1Database | undefined): Promise<{
  themes: ThemeCatalogSource[];
  releases: ThemeReleaseSummary[];
}>;
