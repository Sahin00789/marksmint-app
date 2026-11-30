/**
 * Public-facing site details.
 *
 * Replace the contact addresses with the addresses your organisation actually
 * monitors before going live — they appear in the footer, contact page and
 * legal documents.
 */
export const SITE = {
  name: 'MarksMint',
  descriptor: 'Academic Records Platform',
  shortDescription:
    'A focused academic records platform for examinations, marks and verifiable published results.',
  description:
    'MarksMint brings classes, examinations, marks, official documents and published results into one focused academic records platform. Schools check and freeze each release; families verify it online without an account.',
  supportEmail: 'sahin401099@gmail.com',
  privacyEmail: 'sahin401099@gmail.com',
  whatsappNumber: '+919563401099',
  whatsappUrl: 'https://wa.me/919563401099',
  /** Replace with your name or studio name if you want to be credited on the About page. */
  developerName: 'an independent developer',
  policyUpdated: '22 November 2026',
} as const;

export interface PublicLink {
  label: string;
  to: string;
}

/** Primary navigation shown in the public header and footer. */
export const PRIMARY_PUBLIC_LINKS: PublicLink[] = [
  { label: 'Platform', to: '/academic-records-platform' },
  { label: 'Results', to: '/publishedresults' },
  { label: 'About', to: '/about' },
  { label: 'FAQ', to: '/faq' },
  { label: 'Contact', to: '/contact' },
];

/** Policies and legal documents, linked from the footer and info pages. */
export const LEGAL_PUBLIC_LINKS: PublicLink[] = [
  { label: 'Terms of Service', to: '/terms' },
  { label: 'Privacy Policy', to: '/privacy' },
  { label: 'Cookie Policy', to: '/cookies' },
];

export interface InfoCardLink extends PublicLink {
  description: string;
}

/** Discoverability cards on the public results (home) page. */
export const HOMEPAGE_INFO_LINKS: InfoCardLink[] = [
  {
    label: 'About MarksMint',
    to: '/about',
    description: 'Who builds MarksMint, what it covers, and why it stays focused.',
  },
  {
    label: 'Help & FAQ',
    to: '/faq',
    description: 'How lookup, verification, access and data handling work.',
  },
  {
    label: 'Privacy Policy',
    to: '/privacy',
    description: 'What we collect, why we collect it, and the choices you have.',
  },
  {
    label: 'Terms of Service',
    to: '/terms',
    description: 'The responsibilities and rules for schools and public visitors.',
  },
];
