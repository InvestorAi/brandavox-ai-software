// Zreela watermark — brand stamp on generated output
// Location: src/lib/story/watermark.ts
//
// Owner directive 2026-12-11: generated images and videos carry the
// Zreela watermark. Plan gating follows the published pricing ladder
// (src/config/pricing.ts) and the Terms: Free-plan output is
// watermarked; Starter and above is clean. If the plan cannot be
// determined, output is watermarked rather than served clean.
//
// The stamp is the real Zreela lockup artwork (see watermark-logo.ts),
// scaled proportionally only — never redrawn, recoloured or distorted —
// set small at the bottom-right on a semi-transparent dark pill so the
// white wordmark reads on light and dark imagery alike.

import sharp from 'sharp';
import { WATERMARK_LOGO_PNG_BASE64 } from './watermark-logo';

const LOGO_PNG = Buffer.from(WATERMARK_LOGO_PNG_BASE64, 'base64');
// Lockup aspect (448×147 after proportional scaling of the 512×168 board crop).
const LOGO_ASPECT = 448 / 147;

/** Stamp width as a share of the frame width, clamped to stay tasteful. */
function stampLogoWidth(frameWidth: number): number {
  return Math.round(Math.min(300, Math.max(104, frameWidth * 0.16)));
}

/**
 * Render the watermark stamp (dark pill + lockup) as a transparent PNG
 * sized for a frame of the given width. Used directly for image
 * compositing and written to disk for the ffmpeg video overlay, so
 * both surfaces carry the identical stamp.
 */
export async function watermarkStampPng(frameWidth: number): Promise<Buffer> {
  const logoWidth = stampLogoWidth(frameWidth);
  const logoHeight = Math.round(logoWidth / LOGO_ASPECT);
  const padX = Math.round(logoWidth * 0.09);
  const padY = Math.round(logoHeight * 0.22);
  const pillWidth = logoWidth + padX * 2;
  const pillHeight = logoHeight + padY * 2;
  const radius = Math.round(pillHeight / 2);

  const pill = Buffer.from(
    `<svg width="${pillWidth}" height="${pillHeight}" xmlns="http://www.w3.org/2000/svg">` +
      `<rect x="0" y="0" width="${pillWidth}" height="${pillHeight}" rx="${radius}" ` +
      `fill="rgba(2,6,23,0.45)"/></svg>`
  );
  const logo = await sharp(LOGO_PNG).resize({ width: logoWidth }).png().toBuffer();

  return sharp({
    create: {
      width: pillWidth,
      height: pillHeight,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite([
      { input: pill, left: 0, top: 0 },
      { input: logo, left: padX, top: padY },
    ])
    .png()
    .toBuffer();
}

/**
 * Bake the watermark into image bytes (bottom-right, padded from the
 * edges). Returns JPEG bytes. Throws on failure — callers serving
 * watermark-required output must not silently fall back to the clean
 * image.
 */
export async function applyWatermarkToImage(bytes: Buffer): Promise<Buffer> {
  const image = sharp(bytes);
  const meta = await image.metadata();
  const width = meta.width ?? 0;
  const height = meta.height ?? 0;
  if (!width || !height) throw new Error('watermark: unreadable image dimensions');

  const stamp = await watermarkStampPng(width);
  const stampMeta = await sharp(stamp).metadata();
  const margin = Math.round(Math.max(12, width * 0.022));
  const left = Math.max(0, width - (stampMeta.width ?? 0) - margin);
  const top = Math.max(0, height - (stampMeta.height ?? 0) - margin);

  return image
    .composite([{ input: stamp, left, top }])
    .jpeg({ quality: 88 })
    .toBuffer();
}

/**
 * Whether this organization's generated output must carry the
 * watermark. Free plan → yes; paid plans → no (pricing.ts
 * `features.noWatermark`). Any lookup failure → yes: never serve
 * clean output on an unknown plan.
 */
export async function watermarkRequiredForOrg(organizationId: string): Promise<boolean> {
  try {
    const { getOrgPlan } = await import('@/lib/credits/server');
    const plan = await getOrgPlan(organizationId);
    return !plan.features.noWatermark;
  } catch {
    return true;
  }
}
