// Zreela — Privacy Policy
// Location: src/app/privacy/page.tsx
//
// Written from what Zreela actually does: accounts, per-user private
// stories, credits, and the theme preference stored on the visitor's
// device. Contact details mirror the Brandavox Ltd convention published
// on brandavox.com (contact@brandavox.com + the Aba head office).

import type { Metadata } from 'next';
import React from 'react';
import LegalPage, { type LegalSection } from '@/components/LegalPage';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description:
    'How Zreela, a Brandavox Ltd product, collects, uses and protects your information when you create story videos with us.',
  alternates: { canonical: '/privacy' },
};

const CONTACT_EMAIL = 'contact@brandavox.com';
const CONTACT_ADDRESS =
  'Brandavox Ltd, Off Old, Km6 Aba-Owerri Rd, Aba, 450252, Abia, Nigeria';

const SECTIONS: LegalSection[] = [
  {
    heading: 'Who we are',
    paragraphs: [
      <>
        Zreela is an AI story-video studio run by Brandavox Ltd, a company
        registered in Nigeria. When we say &ldquo;we&rdquo; in this policy, we
        mean Brandavox Ltd as the operator of Zreela. Our tagline is the whole
        idea: Write. Create. Post.
      </>,
      <>
        If you have a privacy question at any point, email us at{' '}
        <a href={`mailto:${CONTACT_EMAIL}`} className="text-accent hover:text-accent-hover underline underline-offset-4">
          {CONTACT_EMAIL}
        </a>{' '}
        or write to {CONTACT_ADDRESS}.
      </>,
    ],
  },
  {
    heading: 'What we collect',
    paragraphs: ['We collect only what we need to run your account and make your videos:'],
    bullets: [
      'Account details — your name and email address when you register, and your password, which is stored in protected form; we cannot read it.',
      'Your content — the stories and ideas you describe, and the scripts, storyboard pictures, voice material and finished videos Zreela creates from them.',
      'Plan and credit records — which plan you are on, your credit balance, and how credits are used, so your allowance is counted fairly.',
      'Basic usage and device data — the pages and features you use, your browser and device type, and error logs, so we can run the service, fix faults and understand what to improve.',
      'Preferences on your device — for example, your choice of light or dark theme is remembered in your browser\u2019s local storage so the site opens the way you left it.',
      'Analytics data — through Google Tag Manager and Google Analytics 4, the pages you visit, how you move through the site, and basic device and browser information, collected with cookies and similar identifiers as described under \u201cAnalytics and cookies\u201d below.',
    ],
  },
  {
    heading: 'Analytics and cookies',
    paragraphs: [
      'We use Google Tag Manager to load Google Analytics 4 on Zreela. Google Analytics uses cookies and similar identifiers to tell visits apart and to report, in aggregate, which pages people view, how they found the site, and what devices and browsers they use. We use those reports to understand what is working and what to improve; we do not use analytics to read your stories or your videos.',
      'You can block or delete cookies in your browser settings, and you can use browser tools that limit analytics tracking. Blocking analytics cookies does not stop you from using Zreela, although blocking the cookies the site needs to keep you signed in will.',
    ],
  },
  {
    heading: 'How we use it',
    bullets: [
      'To run your account and your studio, and to write, picture, voice and render your videos.',
      'To count credits and apply the rules of your plan.',
      'To keep the service secure and working, and to fix problems.',
      'To answer you when you contact us for help.',
      'To improve Zreela, based on how the service is used overall.',
    ],
  },
  {
    heading: 'What we do not do',
    paragraphs: [
      'We do not sell your personal information. We do not hand your stories to other customers, and your stories stay private to your account unless you choose to share or publish what you make.',
    ],
  },
  {
    heading: 'Your content stays yours',
    paragraphs: [
      'The stories you bring to Zreela, and the videos made from them, belong to you. By using the studio you give us the permission we need — and only that permission — to process, store, host and render your material so the service can work and deliver your videos back to you. That permission ends when you delete the content or close your account, apart from copies we must keep for the legal reasons described below.',
    ],
  },
  {
    heading: 'Who we share information with',
    paragraphs: [
      'We share information only with the service providers we need to operate the platform — for example, the providers behind our hosting, storage, AI processing and email delivery, and Google for the analytics described above — and only the pieces each one needs to do its job. We may also share information where the law requires it, or to protect the service and its users from abuse.',
    ],
  },
  {
    heading: 'How long we keep it',
    paragraphs: [
      'We keep your account information and content while your account is open. When you close your account, we delete or anonymise your personal information and content within a reasonable period, except for records we are required to keep by law — for example, billing and tax records.',
    ],
  },
  {
    heading: 'Your rights',
    paragraphs: [
      <>
        Under Nigeria&rsquo;s data protection law, you can ask us to show you
        the personal information we hold about you, to correct it if it is
        wrong, and to delete it. Email{' '}
        <a href={`mailto:${CONTACT_EMAIL}`} className="text-accent hover:text-accent-hover underline underline-offset-4">
          {CONTACT_EMAIL}
        </a>{' '}
        and we will respond within a reasonable time. You can also delete
        individual stories yourself, at any time, inside your account.
      </>,
    ],
  },
  {
    heading: 'Security',
    paragraphs: [
      'We protect accounts and content with reasonable technical and organisational measures, including protected password storage and per-account separation of stories, so one customer cannot see another\u2019s work. No online service is perfectly secure, so please use a strong password and keep it to yourself.',
    ],
  },
  {
    heading: 'Who Zreela is for',
    paragraphs: [
      'Zreela is built for adults and businesses. It is not aimed at children, and if we learn that a child has opened an account without the involvement of a parent, guardian or school acting for them, we will close it.',
    ],
  },
  {
    heading: 'Changes to this policy',
    paragraphs: [
      'As Zreela grows, this policy may change. When it does, we will publish the new version on this page with a new effective date at the top, and note significant changes on the site. Continuing to use Zreela after a change means the updated policy applies.',
    ],
  },
  {
    heading: 'Contact',
    paragraphs: [
      <>
        Brandavox Ltd (Zreela) — email{' '}
        <a href={`mailto:${CONTACT_EMAIL}`} className="text-accent hover:text-accent-hover underline underline-offset-4">
          {CONTACT_EMAIL}
        </a>
        ; post: {CONTACT_ADDRESS}.
      </>,
    ],
  },
];

export default function PrivacyPolicyPage() {
  return (
    <LegalPage
      label="Privacy"
      title="Privacy Policy"
      effectiveDate="15 December 2026"
      intro={[
        'This policy explains, in plain words, what information Zreela collects when you create story videos with us, why we collect it, and the choices you have. We have kept it short on purpose: if anything here is unclear, ask us.',
      ]}
      sections={SECTIONS}
      otherPage={{ href: '/terms', label: 'Terms of Service' }}
    />
  );
}
