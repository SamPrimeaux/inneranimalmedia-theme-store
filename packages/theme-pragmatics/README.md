# Pragmatics

A studio and portfolio theme where **nothing is baked in**. One token file sets every colour, a closed set of
22 editable sections builds every page, and case studies are assembled from blocks. It ships fictional sample
content only (placeholder names, `.example` addresses) so a new site starts clean.

## How it is put together

| Source | Holds | Becomes |
| --- | --- | --- |
| `content/theme.json` | neutral and accent hues, fonts, motion | `site/assets/pragmatics.css`, `tokens.json` (for `cms_themes.tokens_json`) |
| `content/sections.mjs` | each section's fields, blocks and markup | `definitions.json` (for `cms_definitions`, kind `section`), every page |
| `content/pages.json` | pages and sample content | `site/*.html`, `install-project.json` |
| `runtime/` | layout CSS, behaviour, vendored three.js (MIT) | `site/assets/` |

`npm run build` regenerates everything, and a test fails if the committed output is stale. The static preview
and the CMS install project come from the same definitions and content, so they cannot drift.

## Colour rule

No section, stylesheet or script contains a colour. Sections pick a **tone** (`neutral`, `dark`, `a`, `b`, `c`);
tones are made of tokens; 3D scenes read the same tokens at paint time. Change a hue in `content/theme.json`
(or the matching theme row) and the whole site follows. A test enforces this.

## Curating it

* Replace the sample copy in `content/pages.json`, or edit it in the CMS editor after install.
* Add a case study: one entry in `caseStudies`. It expands into hero, gallery, text, interface frame, slider,
  device and next-case sections.
* Add a section: one entry in `content/sections.mjs` (fields, blocks, markup). It appears in `definitions.json`.
* Fonts default to the system stack. Pick families from the store font library and set them in `theme.json`.
* Real photography and video go in as media fields (R2 assets); the 3D scenes are the placeholder art.

## Status

Preview release, not installable. Before enabling install: register `definitions.json` and `tokens.json` in the
CMS (D1 first), confirm the receiving installer maps `select`, `textarea` and `multiline` field types and loads
`install-project.json#runtime` (menu, reveal, filters and 3D need that script; the markup itself is complete
without it), then build the release ZIP and record its SHA-256.
