/** Canonical AgentSam ready-built prebuild contract for Pragmatics. */
import definitions from '../definitions.json' with { type: 'json' };
import tokens from '../tokens.json' with { type: 'json' };

const THEME = {
  id: 'theme.pragmatics',
  slug: 'pragmatics',
  family: 'studio-portfolio',
  displayName: 'Pragmatics',
  version: '0.1.0',
  kind: 'prebuild',
  icon: 'theme',
  package: '@inneranimalmedia/theme-pragmatics',
  category: 'Portfolio',
  industries: ['Agency', 'Studio', 'Consulting'],
  tags: ['portfolio', 'case-studies', '3d', 'tokens'],
  description: 'A data-driven studio and portfolio theme: one token file, a closed set of editable sections, lit 3D scenes and case studies built from blocks.',
  features: ['Case studies', '3D scenes', 'Token-driven colour', 'Editable sections'],
  pages: ['Home', 'Work', 'Case study', 'Services', 'About', 'Contact'],
  installable: false,
  portable: true,
  prebuildRoot: 'site',
  capabilityHints: ['theme.storefront.shell']
};

export function createTheme() {
  return structuredClone(THEME);
}

/** Section definitions, ready to register as cms_definitions rows (kind "section"). */
export function createDefinitions() {
  return structuredClone(definitions.definitions);
}

/** Resolved design tokens (CSS custom properties) for cms_themes.tokens_json. */
export function createTokens() {
  return structuredClone(tokens.vars);
}

export default createTheme;

export function createProductRow({ accountId = null, repositoryId = null, status = 'package_ready' } = {}) {
  const theme = createTheme();
  return {
    account_id: accountId,
    slug: theme.slug,
    name: theme.displayName,
    kind: 'app',
    status,
    repository_id: repositoryId,
    canonical_path: `packages/theme-${theme.slug}`,
    package_name: theme.package,
    metadata: {
      origin: 'package_prebuild',
      normalization_state: 'package_ready',
      family: theme.family,
      package: theme.package,
      prebuild_root: theme.prebuildRoot,
      portable: true,
      preview_kind: 'static',
      capabilities: theme.capabilityHints || []
    },
    relationships: [
      { relationship_type: 'packaged_as', target_type: 'sdk-package', target_slug: `theme-${theme.slug}` },
      { relationship_type: 'depends_on', target_type: 'capability', target_slug: 'theme.storefront.shell' }
    ]
  };
}
