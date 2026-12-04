import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Return Policy',
  description:
    'The Striloop return policy: how refunds and returns work for plans and credits bought in the story and faceless video studio.',
  alternates: { canonical: '/return-policy' },
};

export default function ReturnPolicyLayout({ children }: { children: React.ReactNode }) {
  return children;
}
