// Product identity — Striloop (PROVISIONAL name)
// Location: src/lib/brand.ts
//
// The name "Striloop" is a PROVISIONAL working brand adopted for the
// Phase 1 build after a web/app-store/domain clash sweep on 2026-12-04
// found no existing product, app or brand using it, and striloop.com
// apparently unregistered. It is NOT a final name: the owner makes the
// final naming decision, and no trademark-register search has been done.
// Change the name in this one file and the product rebrands everywhere.

export const PRODUCT = {
  name: 'Striloop',
  nameUpper: 'STRILOOP',
  provisional: true,
  tagline: 'Stories that hold attention, built end to end.',
  shortDescription:
    'An all-in-one creation studio for storytellers, faceless channel operators and media teams — from idea to script, storyboard, voice and finished video in one workspace.',
  parent: 'A Brandavox Ltd product',
  parentName: 'Brandavox Ltd',
} as const;

export const PRODUCT_NAME = PRODUCT.name;
