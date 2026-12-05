// Product identity — Zreela
// Location: src/lib/brand.ts
//
// The name "Zreela" is the ADOPTED brand, confirmed by the owner on
// 2026-12-05 after a full deep sweep (registry, app stores, social
// handles, companies) found no existing product, app or brand using it
// and zreela.com unregistered at the registry. It replaces the Phase 1
// provisional working name, which the owner rejected. A formal
// trademark-register search is still owed before major brand spend.
// Change the name in this one file and the product rebrands everywhere.

export const PRODUCT = {
  name: 'Zreela',
  nameUpper: 'ZREELA',
  provisional: false,
  tagline: 'Stories that hold attention, built end to end.',
  shortDescription:
    'An all-in-one creation studio for storytellers, faceless channel operators and media teams — from idea to script, storyboard, voice and finished video in one workspace.',
  parent: 'A Brandavox Ltd product',
  parentName: 'Brandavox Ltd',
} as const;

export const PRODUCT_NAME = PRODUCT.name;
