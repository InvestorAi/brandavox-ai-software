// Zreela — Terms of Service
// Location: src/app/terms/page.tsx
//
// Plan names, prices and credit figures match src/config/pricing.ts (the
// owner-approved ladder of 2026-12-08). Billing is not yet connected, so
// these terms describe how plans and credits work without naming or
// implying any payment provider. Contact details mirror brandavox.com.

import type { Metadata } from 'next';
import React from 'react';
import LegalPage, { type LegalSection } from '@/components/LegalPage';

export const metadata: Metadata = {
  title: 'Terms of Service',
  description:
    'The terms that govern your use of Zreela, the Brandavox Ltd studio that turns story ideas into finished videos.',
  alternates: { canonical: '/terms' },
};

const CONTACT_EMAIL = 'contact@brandavox.com';
const CONTACT_ADDRESS =
  'Brandavox Ltd, Off Old, Km6 Aba-Owerri Rd, Aba, 450252, Abia, Nigeria';

const SECTIONS: LegalSection[] = [
  {
    heading: 'Welcome to Zreela',
    paragraphs: [
      'Zreela is an AI story-video studio operated by Brandavox Ltd, a company registered in Nigeria. By opening an account or using Zreela, you agree to these terms. If you are using Zreela for a business or organisation, you agree on its behalf as well as your own.',
    ],
  },
  {
    heading: 'What Zreela does',
    paragraphs: [
      'You describe a story or an idea. Zreela writes the script, builds the storyboard, voices the narration, animates the scenes and renders a finished video you can download and publish — no camera, no editing timeline. Write. Create. Post.',
    ],
  },
  {
    heading: 'Your account',
    bullets: [
      'Zreela is for adults and businesses. You must be at least 18, or using the service for a business or organisation that has authorised you.',
      'Give accurate details when you register, and keep your password safe — you are responsible for everything done through your account.',
      'Your stories are private to your account. Do not share your login with anyone you would not trust with your work.',
    ],
  },
  {
    heading: 'Plans and credits',
    paragraphs: [
      'Zreela works on credits. Every plan carries a monthly pot of credits, and credits are spent as the work is done — writing the script, generating the storyboard pictures, voicing the narration and rendering the finished video. A finished story video of about 30 seconds costs roughly 15 credits, all in.',
    ],
    bullets: [
      'Free — ₦0, with 30 credits to start creating.',
      'Starter — ₦7,500 a month, or ₦75,000 a year.',
      'Creator — ₦15,000 a month, or ₦150,000 a year.',
      'Studio — ₦29,000 a month, or ₦290,000 a year.',
      'Agency — ₦69,000 a month, or ₦690,000 a year.',
      'A year is priced at ten months — twelve months for the price of ten — on every paid plan.',
      'On paid plans, unused credits roll over for one extra month.',
      'Credits have no cash value, cannot be transferred to another account, and are not refundable as money.',
    ],
  },
  {
    heading: 'Paying for a plan',
    paragraphs: [
      'Prices are in naira and are shown on the Pricing page. Where a plan is offered for purchase, the price shown when you buy is the price you pay for that period. We may change prices for future periods; a change will be published on the Pricing page and will not affect a period you have already paid for. If we ever fail to provide a paid plan at all, contact us and we will put it right or refund the charge for it.',
    ],
  },
  {
    heading: 'Your content and your rights',
    paragraphs: [
      'What you bring to Zreela — your ideas, stories, text, images and voice material — stays yours, and so do the videos made from them. You give us the permission we need, and only that permission, to process, store, host and render your material so the studio can work.',
      'You promise that you have the right to use everything you put into Zreela — including any voice you clone. Only clone your own voice, or the voice of someone who has clearly agreed to it.',
    ],
  },
  {
    heading: 'Using your videos',
    bullets: [
      'Videos made on a paid plan carry no Zreela watermark and come with full commercial-use rights — publish them, monetise them, use them for your business.',
      'Videos made on the Free plan carry the Zreela watermark and are for personal, non-commercial use.',
    ],
  },
  {
    heading: 'Acceptable use',
    paragraphs: ['You agree not to use Zreela to:'],
    bullets: [
      'Create unlawful content, or content that infringes anyone\u2019s copyright, trademark or other rights.',
      'Clone a voice, or imitate a real person, without their permission.',
      'Create content meant to deceive people about who made it or whether real events happened.',
      'Attack, overload, probe or pull apart the service, or use it to send spam.',
      'Break any law that applies to you or to us.',
    ],
  },
  {
    heading: 'A note on AI output',
    paragraphs: [
      'Scripts, pictures, voices and videos from Zreela are machine-generated. They can contain mistakes, and they can occasionally resemble material created by others. Review everything before you publish it — once you post a video, you are responsible for it as its publisher.',
    ],
  },
  {
    heading: 'Availability and changes to the service',
    paragraphs: [
      'We work to keep Zreela running and improving, but we do not promise the service will always be available or free of errors. Features may change as the product develops; where a change removes something central to a paid plan, we will say so on the site before it happens.',
    ],
  },
  {
    heading: 'Suspension and closing accounts',
    paragraphs: [
      'You may close your account at any time. We may suspend or close an account that breaks these terms, abuses the service, or puts other users or the platform at risk — normally with a warning first, unless the breach is serious. What happens to your information when an account closes is described in the Privacy Policy.',
    ],
  },
  {
    heading: 'Our responsibility',
    paragraphs: [
      'Zreela is provided as it is. To the fullest extent Nigerian law allows, we are not responsible for indirect or unexpected losses arising from use of the service — for example, lost revenue from a video that performed poorly or a launch that was delayed. Nothing in these terms limits responsibility that the law does not allow to be limited, and nothing removes your statutory rights.',
    ],
  },
  {
    heading: 'Governing law',
    paragraphs: [
      'These terms are governed by the laws of the Federal Republic of Nigeria. Any dispute arising from these terms, or from using Zreela, is subject to the courts of Nigeria.',
    ],
  },
  {
    heading: 'Changes to these terms',
    paragraphs: [
      'We may update these terms as Zreela develops. The updated version will be published on this page with a new effective date at the top and applies from then on. Continuing to use Zreela after a change means you accept the updated terms.',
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

export default function TermsOfServicePage() {
  return (
    <LegalPage
      label="Terms"
      title="Terms of Service"
      effectiveDate="8 December 2026"
      intro={[
        'These terms are the agreement between you and Brandavox Ltd for using Zreela. We have written them the way we would want to read them — plainly, and without hiding anything in fine print.',
      ]}
      sections={SECTIONS}
      otherPage={{ href: '/privacy', label: 'Privacy Policy' }}
    />
  );
}
