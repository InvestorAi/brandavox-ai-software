import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'About Brandavox Ltd, the team behind Striloop',
  description:
    'Brandavox Ltd is the company behind Striloop, the creation studio that turns an idea into a script, storyboard, voiceover and finished story video.',
  alternates: { canonical: '/about' },
  openGraph: {
    title: 'About Brandavox Ltd, the team behind Striloop',
    description:
      'Brandavox Ltd is the company behind Striloop, the creation studio that turns an idea into a script, storyboard, voiceover and finished story video.',
    url: '/about',
  },
};

export default function AboutLayout({ children }: { children: React.ReactNode }) {
  return children;
}
