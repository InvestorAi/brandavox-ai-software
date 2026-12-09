import { PRODUCT } from '@/lib/brand';
import { SITE_URL, SITE_DESCRIPTION } from '@/lib/site';

// Plain factual details about the product and its publisher, written for
// readers and search tools. Only claims the product pages themselves make.
export default function JsonLd() {
  const data = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'SoftwareApplication',
        name: PRODUCT.name,
        url: SITE_URL,
        applicationCategory: 'MultimediaApplication',
        operatingSystem: 'Web',
        description: SITE_DESCRIPTION,
        featureList: [
          'Story planning and full script writing with scene breakdowns',
          'Storyboard image creation, one image per scene',
          'Image motion and scene timing for story videos',
          'Voiceover narration, including voice cloning',
          'Timeline assembly and finished video export (MP4)',
          'Script translation for rendering the same story in another language',
          'Story templates and a niche library for faceless channels',
        ],
        publisher: { '@id': `${SITE_URL}/#publisher` },
      },
      {
        '@type': 'Organization',
        '@id': `${SITE_URL}/#publisher`,
        name: PRODUCT.parentName,
        description:
          'Brandavox Ltd builds software products, including Zreela, a creation studio for story and faceless videos.',
      },
    ],
  };
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        // Escape `<` so a future dynamic value can never close the
        // script element and inject markup (defence in depth — the
        // payload is static constants today).
        __html: JSON.stringify(data).replace(/</g, '\\u003c'),
      }}
    />
  );
}
