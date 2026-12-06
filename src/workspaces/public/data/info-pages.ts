import {
  Building2,
  Cookie,
  FileText,
  HelpCircle,
  Mail,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react';
import { SITE, type PublicLink } from '../../../constants/site.js';

export interface InfoSection {
  id: string;
  title: string;
  paragraphs?: string[];
  bullets?: string[];
  steps?: string[];
  note?: string;
  links?: PublicLink[];
}

export interface InfoPageData {
  eyebrow: string;
  title: string;
  summary: string;
  updated: string;
  icon: LucideIcon;
  sections: InfoSection[];
}

const POLICIES: PublicLink[] = [
  { label: 'Terms of Service', to: '/terms' },
  { label: 'Privacy Policy', to: '/privacy' },
  { label: 'Cookie Policy', to: '/cookies' },
];

export const aboutPage: InfoPageData = {
  eyebrow: 'About us',
  title: 'About MarksMint',
  summary:
    'MarksMint is a purpose-built academic records platform that helps schools keep records accurate, documents consistent and results easy to verify.',
  updated: SITE.policyUpdated,
  icon: Building2,
  sections: [
    {
      id: 'who-we-are',
      title: 'Who we are',
      paragraphs: [
        `MarksMint is an academic records platform used by schools to manage the everyday work behind student outcomes — classes, subjects, examinations, marks, published results and the documents that students carry with them.`,
        `We built it around a simple belief: a school's records should be accurate, consistent and trustworthy. When records are maintained with care, a result can be verified without a phone call, a marksheet looks the same for every student, and teachers spend less time on administration.`,
      ],
    },
    {
      id: 'developer',
      title: 'The developer behind MarksMint',
      paragraphs: [
        `MarksMint is designed and built by ${SITE.developerName}, with a focus on the unglamorous but important parts of school administration: getting the data right, keeping it consistent and making it easy to check.`,
        `The product grew out of a simple observation: too many schools still rely on spreadsheets, copied templates and loose files for records that need to be exact. Every screen in MarksMint is an attempt to replace that with one clear, reliable workflow.`,
      ],
      bullets: [
        'Built around real school workflows rather than a generic database with a login page.',
        'Small, careful releases: correctness and data safety come before novelty.',
        'A direct feedback loop — questions and feature requests reach the people who build the product.',
        'Product decisions stay close to the schools and families who depend on the records.',
      ],
    },
    {
      id: 'our-vision',
      title: 'Our vision',
      paragraphs: [
        `A world where a school's academic record is trustworthy by default: accurate at source, consistent in presentation and verifiable in minutes by the families it belongs to.`,
        `We want every school — whatever its size, budget or location — to be able to publish a result without a visit to the office, and every student to carry documents that look professional and reflect the same carefully checked data.`,
      ],
    },
    {
      id: 'our-mission',
      title: 'Our mission',
      paragraphs: [
        `To give schools a practical, secure workspace for the records that matter most, and to keep the public side of those records simple, private and easy to verify.`,
      ],
      bullets: [
        'Make routine record-keeping faster and less error-prone for administrators and teachers.',
        'Give schools control over exactly what is published and when.',
        'Generate marksheets, admit cards and ID cards from one verified set of details.',
        'Treat student information with restraint: collect what is needed, restrict access and be clear about every use.',
      ],
    },
    {
      id: 'what-we-do',
      title: 'What the platform does',
      bullets: [
        'Maintains a school’s classes, academic subjects and co-curricular activities in one place.',
        'Supports examination setup, marks entry and co-scholastic records with role-based access.',
        'Produces consistent marksheets, admit cards and ID cards from the same verified profile data.',
        'Lets an authorised school review and publish results to a public, read-only portal.',
        'Keeps sign-in sessions visible and revocable so account activity stays under the school’s control.',
      ],
    },
    {
      id: 'built-for-schools',
      title: 'Built for the people who use it',
      bullets: [
        'School administrators get a single place to set up the academic year, verify data, approve publication and manage staff access.',
        'Teachers get focused screens for the classes, examinations and marks they are responsible for — without access to unrelated school settings.',
        'Students and families get a public results portal with no account required: choose a published result and verify it with the details the school asks for.',
      ],
    },
    {
      id: 'how-results-work',
      title: 'How published results work',
      steps: [
        'The school prepares and checks the result internally. Nothing is visible publicly at this stage.',
        'An authorised school administrator confirms the result is ready and publishes it.',
        'A student or family member opens the public portal, selects the school and result, and enters the verification details requested by the school.',
        'The portal shows only the published record, with an option to download the document while the secure link is valid.',
      ],
      note: 'Each school decides what it publishes and when. MarksMint does not independently issue, grade or certify results — the school is the source of the academic record.',
    },
    {
      id: 'our-principles',
      title: 'What guides us',
      bullets: [
        'Accuracy before speed: records are checked before they are published.',
        'Least-privilege access: people see the records their role requires.',
        'Clarity over cleverness: plain language and predictable screens.',
        'Privacy by design: the minimum data needed, kept only for as long as it is needed.',
      ],
    },
    {
      id: 'why-free',
      title: 'Why MarksMint stays free',
      paragraphs: [
        `MarksMint's core is free, and we intend to keep it that way. Schools should be able to use a system that handles something as sensitive as academic records without a purchase decision, a procurement cycle or a credit card.`,
        `Keeping the core free also removes the barrier for families: checking a published result never needs a paid account, now or in the future. It lets us learn from real schools, fix the workflows that actually break and build a product people choose to use rather than one they feel obliged to buy.`,
        `We may add optional Pro products for schools that need more, but they will never be required to use the core workspace or the public results portal. Publishing a result and verifying one will always be free.`,
      ],
      note: 'The workspace and public results portal are free — always. There is no charge to publish a result or to verify one as a student, parent or guardian.',
    },
    {
      id: 'whats-next',
      title: 'What comes next',
      paragraphs: [
        `Our plan is to keep improving the core platform and, over time, introduce optional Pro products for schools that need more — for example, deeper reporting, larger-scale administration or additional document workflows. The core will always remain free; Pro will be opt-in and never required to publish or verify a result.`,
        `We also intend to introduce advertising in the public experience later. If and when that happens, it will be clearly labelled and kept separate from academic records: never inside a marksheet, admit card, ID card or result view, and never used to change what a school has published. We will update our Privacy Policy and Cookie Policy before any advertising technology is added, and ask for consent where the law requires it.`,
        `None of this is available today. We would rather be honest about the direction than surprise schools with it later. Feedback from the people using MarksMint will shape what we build and how we fund it.`,
      ],
      bullets: [
        'No advertisements inside official academic documents or published result details.',
        'No sale of student personal data and no advertising targeted using student record contents.',
        'Clear notice before paid or advertising features arrive, with consent where required.',
        'Schools stay in control of their data and their publication decisions.',
      ],
      links: [
        { label: 'Privacy Policy', to: '/privacy' },
        { label: 'Cookie Policy', to: '/cookies' },
        { label: 'Share your feedback', to: '/contact' },
      ],
    },
    {
      id: 'trust-and-privacy',
      title: 'Trust, security and privacy',
      paragraphs: [
        `Access to the workspace is protected by sign-in, role-based permissions, hashed session credentials and session controls that let users review and revoke devices. Public result downloads use short-lived, single-purpose links rather than open access to a school's records.`,
        `We explain exactly what data is handled, why, and who it is shared with in our policies. If you are a student, parent or guardian and have a question about a record, the school that published it is usually the fastest route to an answer.`,
      ],
      links: [
        { label: 'Privacy Policy', to: '/privacy' },
        { label: 'Cookie Policy', to: '/cookies' },
        { label: 'Contact us', to: '/contact' },
      ],
    },
  ],
};

export const termsPage: InfoPageData = {
  eyebrow: 'Legal',
  title: 'Terms of Service',
  summary:
    'These terms explain the rules for using MarksMint, the responsibilities of schools and staff, and how the public results portal may be used.',
  updated: SITE.policyUpdated,
  icon: FileText,
  sections: [
    {
      id: 'acceptance',
      title: '1. Acceptance of these terms',
      paragraphs: [
        `These Terms of Service ("Terms") govern your use of the MarksMint website, workspace and public results portal (together, the "Service"). By creating an account, signing in, registering a school, or using the public portal, you agree to these Terms and to our Privacy Policy.`,
        `If you use the Service on behalf of a school or another organisation, you confirm that you are authorised to do so and that your organisation accepts these Terms. If you do not agree, please do not use the Service.`,
      ],
      links: POLICIES,
    },
    {
      id: 'accounts',
      title: '2. Accounts and access',
      bullets: [
        'Provide accurate, current information when registering a school or profile, and keep it up to date.',
        'Keep sign-in credentials confidential. Do not share an account or allow unauthorised use of it.',
        'Use your assigned role only for the work that role covers. Role selection at sign-in is a workspace preference and does not grant permissions by itself.',
        'Tell your school administrator and contact us promptly if you suspect unauthorised access to your account.',
      ],
      note: 'Access is granted to individuals by the school. Deactivating or changing a role can remove access immediately.',
    },
    {
      id: 'acceptable-use',
      title: '3. Permitted and prohibited use',
      paragraphs: [
        `You may use the Service only for lawful, legitimate school administration and for viewing records that have been published to you. You agree not to:`,
      ],
      bullets: [
        'Attempt to gain unauthorised access to accounts, schools, records or underlying systems.',
        'Scrape, bulk-download, copy or redistribute published results beyond the purpose for which they were published.',
        'Upload unlawful, defamatory, discriminatory or infringing material, or record information you have no right to record.',
        'Interfere with the Service’s operation, security controls or availability, or bypass rate limits and verification steps.',
        'Use the Service to send unsolicited communications or misleading notices.',
      ],
    },
    {
      id: 'school-records',
      title: '4. School records and publication',
      paragraphs: [
        `The school remains responsible for the academic records it enters and publishes. This includes checking marks and student details, obtaining any permissions required for the data it handles, deciding which results are published, and correcting or withdrawing a publication when needed.`,
        `Publishing is restricted to authorised, verified school administrators. We do not review every record before publication and are not the issuer of the results shown in the public portal.`,
      ],
      note: `If you believe a published record is inaccurate, contact the school that published it. You can also reach us through the ${SITE.supportEmail} address.`,
    },
    {
      id: 'verification',
      title: '5. Result verification and downloads',
      paragraphs: [
        `The public portal may ask for a roll number, date of birth and, where the school requires it, a PIN or similar verification detail. These checks help ensure that a record is shown only to someone who can supply the details the school has designated.`,
        `Download links are short-lived and intended for the person who completed verification. Do not share them. A downloaded document reflects the record as published at that time.`,
      ],
    },
    {
      id: 'intellectual-property',
      title: '6. Intellectual property',
      paragraphs: [
        `The Service, its design, software, text and branding belong to MarksMint or its licensors. School-owned records, logos and document content remain the property of the school or its users; you give us only the limited rights needed to host, process and display them as part of providing the Service.`,
        `You may not copy, modify, distribute or create derivative works from the Service except where these Terms or applicable law expressly allow it.`,
      ],
    },
    {
      id: 'privacy',
      title: '7. Privacy and data protection',
      paragraphs: [
        `Our Privacy Policy explains the personal data we process, the purposes for which we use it, who it may be shared with and the choices available to you. By using the Service you agree to that processing as described in the policy.`,
      ],
      links: [{ label: 'Read the Privacy Policy', to: '/privacy' }],
    },
    {
      id: 'availability',
      title: '8. Availability and changes',
      paragraphs: [
        `We aim to keep the Service available and reliable, but access may be interrupted by maintenance, updates, network issues or events outside our control. Features may be added, changed or retired as the platform develops; we will make reasonable efforts to give notice of material changes that affect how schools use the Service.`,
      ],
    },
    {
      id: 'suspension',
      title: '9. Suspension and termination',
      paragraphs: [
        `We may restrict or suspend access where we reasonably believe it is necessary to protect the Service, its users or student data — for example, in cases of suspected unauthorised access, misuse, legal requirement or a material breach of these Terms. Where practicable, we will explain the reason and provide a route to resolve it.`,
        `You may stop using the Service at any time. A school that wishes to close its account should contact us so that data handling and retention can be agreed.`,
      ],
    },
    {
      id: 'liability',
      title: '10. Disclaimers and liability',
      paragraphs: [
        `The Service is provided with reasonable care, but we do not guarantee that it will always be uninterrupted or error-free. To the maximum extent permitted by law, MarksMint is not liable for indirect or consequential losses arising from use of the Service. Nothing in these Terms excludes or limits liability where it would be unlawful to do so.`,
      ],
    },
    {
      id: 'disputes',
      title: '11. Governing law and disputes',
      paragraphs: [
        `These Terms are governed by the law applicable to your use of the Service. If something goes wrong, please contact us first so we can try to resolve it directly. Consumer rights and mandatory legal protections remain unaffected.`,
      ],
    },
    {
      id: 'future-products',
      title: '12. Free access, Pro products and advertising',
      paragraphs: [
        `The core Service — including the workspace, publishing a result and verifying a published result — is free and will remain free. We may introduce optional paid Pro products and advertising in the public experience in the future. If we do, we will update these Terms and the Privacy Policy first, identify any paid feature clearly before you choose it, and obtain consent where required.`,
        `Advertising will not be placed inside official academic documents or published result details, and schools will remain in control of whether they adopt optional paid features. Nothing in this section requires you to buy anything or grants us the right to change a school's records.`,
      ],
      links: [{ label: 'Read why we are free on the About page', to: '/about' }],
    },
    {
      id: 'changes',
      title: '13. Changes to these Terms',
      paragraphs: [
        `We may update these Terms to reflect changes to the Service or to legal requirements. The current version is always available on this page with its last-updated date. Material changes will be communicated through the Service or by email where appropriate.`,
      ],
      links: [{ label: 'Contact us about these Terms', to: '/contact' }],
    },
  ],
};

export const privacyPage: InfoPageData = {
  eyebrow: 'Your data',
  title: 'Privacy Policy',
  summary:
    'This policy explains what information MarksMint handles, why we handle it, who it is shared with and what choices you have.',
  updated: SITE.policyUpdated,
  icon: ShieldCheck,
  sections: [
    {
      id: 'scope',
      title: '1. What this policy covers',
      paragraphs: [
        `This policy applies to visitors of the public results portal, school administrators and teachers using the workspace, and students whose records are entered into MarksMint by their school.`,
        `MarksMint acts as a service provider to schools. The school determines what student information is entered, why it is published and who may see it; we provide the platform and the safeguards around it.`,
      ],
    },
    {
      id: 'information-we-collect',
      title: '2. Information we collect',
      paragraphs: [
        `We collect only the information needed to provide the Service and keep it secure. Depending on how you use MarksMint, this may include:`,
      ],
      bullets: [
        'Account and profile details: name, email address, role, school association, designation, qualification and contact details supplied by you or your school.',
        'Profile documents: a photograph and signature when they are supplied for admit cards, marksheets or ID cards.',
        'Academic records: classes, subjects, co-curricular activities, examinations, marks, results and document details entered by authorised school staff.',
        'Verification details: the roll number, date of birth and any school-required PIN used to look up a published result. These are used for the lookup and are not displayed publicly.',
        'Technical and session information: browser and device type, IP address, sign-in times, recent activity, session identifiers and a locally generated device identifier used to label sessions.',
        'Support communications: messages you send us and the information needed to answer them.',
      ],
      note: 'We do not collect payment card details through the Service and we do not sell personal data.',
    },
    {
      id: 'how-we-use-it',
      title: '3. How we use information',
      paragraphs: [
        `We use the information above to provide and secure the Service. In particular, we use it to:`,
      ],
      bullets: [
        'Authenticate users, maintain sessions and show people only the records their role permits.',
        'Maintain school rosters, examinations, marks and co-scholastic records as instructed by the school.',
        'Generate marksheets, admit cards and ID cards from verified profile and academic data.',
        'Verify and display a published result to a member of the public who supplies the school’s requested details.',
        'Detect and investigate misuse, prevent fraud and protect the platform.',
        'Respond to support requests and meet legal or regulatory obligations.',
      ],
    },
    {
      id: 'legal-bases',
      title: '4. Why we are allowed to use it',
      paragraphs: [
        `Depending on the purpose and your relationship with MarksMint, processing is based on the need to perform the Service for a school, compliance with legal obligations, the legitimate interests of running a secure records platform, or consent where a school or user has provided it. Where processing relies on consent, it can be withdrawn by contacting us, subject to records we must keep for other reasons.`,
      ],
    },
    {
      id: 'sharing',
      title: '5. Who we share it with',
      paragraphs: [
        `We do not sell personal data and we do not use it for advertising today. Information may be shared only in these situations:`,
      ],
      bullets: [
        'Within your school: authorised administrators and teachers can see the records their role requires.',
        'Public publication: the details a school chooses to include in a published result are visible to people who complete the school’s verification step.',
        'Service providers: infrastructure, storage, email delivery and similar providers that support the Service, bound by confidentiality and data-protection obligations.',
        'Legal and safety: where disclosure is required by law, to protect rights and safety, or to investigate suspected misuse.',
        'At your direction: when you ask us to share information or connect the Service to another system.',
      ],
    },
    {
      id: 'public-portal',
      title: '6. The public results portal',
      paragraphs: [
        `Only results that a school has explicitly published appear in the portal. A lookup requires the verification details set by that school, and the portal is read-only: it cannot change a record. Download tokens are short-lived and kept in memory rather than stored in browser storage.`,
        `If you can see a result that should not be visible, or a record is wrong, contact the school that published it. You may also write to ${SITE.privacyEmail} and we will direct the request appropriately.`,
      ],
    },
    {
      id: 'retention',
      title: '7. How long we keep information',
      paragraphs: [
        `We keep account and academic information while the school needs it to maintain its records and for as long as applicable law or the school’s retention policy requires. Session records expire automatically, and temporary verification and download data is discarded after its short purpose is complete. When a school ends its use of MarksMint, we work with it on the appropriate return or deletion of data.`,
      ],
    },
    {
      id: 'security',
      title: '8. How we protect information',
      bullets: [
        'Role-based access so users see only the records relevant to their work.',
        'Passwordless sign-in with one-time codes or Google, hashed refresh tokens and rotating sessions, with cookies that are HTTP-only, SameSite and secure in production.',
        'Verification checks and rate limits on public lookups and sign-in flows.',
        'Session listings and revocation controls so users can review and close active devices.',
      ],
      note: 'No system can be perfectly secure. Please protect your credentials, sign out of shared devices and report suspicious activity.',
    },
    {
      id: 'cookies-storage',
      title: '9. Cookies and browser storage',
      paragraphs: [
        `We use essential cookies for sign-in continuity and cross-site request protection. The published-results portal keeps your current verification session in browser session storage so you can move between steps, and a device identifier in local storage helps label active sessions. We do not use advertising or analytics cookies today. See the Cookie Policy for details.`,
      ],
      links: [{ label: 'Read the Cookie Policy', to: '/cookies' }],
    },
    {
      id: 'your-rights',
      title: '10. Your choices and rights',
      paragraphs: [
        `You can ask to access, correct or delete personal information, request a copy, object to certain processing, or withdraw consent where it was given. You can also review and revoke active sessions from your profile settings. Depending on where you live, you may have additional rights under local law.`,
        `For student records, the school is usually best placed to action a request. You may also contact us and we will help route it. We may need to verify your identity before acting.`,
      ],
      links: [{ label: 'Make a privacy request', to: '/contact' }],
    },
    {
      id: 'third-parties',
      title: '11. Third-party resources',
      paragraphs: [
        `The site loads brand assets from a third-party image host and web fonts from Google Fonts. These providers may receive technical information such as your IP address when your browser requests those resources. We choose providers that support the secure delivery of the Service. If advertising is introduced later, its providers will be described here before any advertising technology is added.`,
      ],
    },
    {
      id: 'contact',
      title: '12. Contact and data controller',
      paragraphs: [
        `MarksMint is responsible for the personal data it collects directly through the Service. For student records entered by a school, the school decides what is recorded and how it is used, and MarksMint processes that data on the school's behalf.`,
        `For privacy questions, access or deletion requests, or concerns about how data is handled, email ${SITE.privacyEmail}. We may ask for information needed to verify your identity before acting on a request. If your request concerns a student record, please contact the school as well — the school can usually act fastest.`,
      ],
      links: [{ label: 'Contact us', to: '/contact' }],
    },
    {
      id: 'future-products',
      title: '13. Pro products and advertising',
      paragraphs: [
        `MarksMint's core is free and will remain free. We may introduce optional paid Pro products and, later, advertising in the public experience. Before we do, we will update this policy and the Cookie Policy, explain what data is involved, and ask for consent where the law requires it.`,
        `We do not intend to sell personal data, place advertising inside official academic documents or published result details, or use the contents of student records to target advertisements. If these plans change, we will tell users clearly and update this policy before a new practice begins.`,
        `Any Pro product will be optional and described separately from the core service. Publishing a result and verifying a published result will always be free and will not depend on making a purchase.`,
      ],
      links: [
        { label: 'Why we are free', to: '/about' },
        { label: 'Cookie Policy', to: '/cookies' },
      ],
    },
    {
      id: 'children',
      title: '14. Student and children’s data',
      paragraphs: [
        `Student information is entered and managed by the school. Schools are responsible for deciding what is recorded, ensuring an appropriate basis for handling it and responding to parents or guardians. If you are a parent or guardian with a question about your child’s record, please contact the school first.`,
      ],
    },
    {
      id: 'changes',
      title: '15. Changes to this policy',
      paragraphs: [
        `We may update this policy when the Service or legal requirements change. The latest version and its effective date will always appear on this page, and we will provide prominent notice of significant changes.`,
      ],
      links: [{ label: 'Contact our privacy team', to: '/contact' }],
    },
  ],
};

export const cookiesPage: InfoPageData = {
  eyebrow: 'Legal',
  title: 'Cookie Policy',
  summary:
    'A short explanation of the cookies and browser storage MarksMint uses, and how to manage them.',
  updated: SITE.policyUpdated,
  icon: Cookie,
  sections: [
    {
      id: 'what-cookies-are',
      title: 'What cookies and storage are',
      paragraphs: [
        `Cookies are small files a site stores in your browser. Browser storage (local storage and session storage) works similarly but is managed by the site’s code. MarksMint uses these technologies only to make the Service work, keep it secure and remember short-lived state.`,
      ],
    },
    {
      id: 'essential-cookies',
      title: 'Essential cookies we use',
      bullets: [
        'Refresh session cookie: keeps you signed in across page loads so your access token can be renewed. It is HTTP-only, SameSite, scoped to the authentication API and secure in production.',
        'CSRF cookie: holds a token that protects sign-in and session actions from cross-site request forgery. It follows the same restrictions as the refresh cookie.',
      ],
      note: 'These cookies are required for the workspace to function. Because they contain security-sensitive values, they cannot be read by site scripts and are not used for tracking.',
    },
    {
      id: 'browser-storage',
      title: 'Browser storage we use',
      bullets: [
        'Session storage keeps the published result you are viewing while you move through verification and download steps. It is replaced when you start a new lookup and cleared automatically when you close the tab; you can also remove it in your browser settings.',
        'Local storage holds a randomly generated device identifier so the sessions screen can label a browser as a trusted device. It contains no personal or academic record.',
      ],
      note: 'Short-lived download tokens for result documents are deliberately kept in memory only — they are never written to cookies or browser storage.',
    },
    {
      id: 'what-we-do-not-use',
      title: 'What we do not use today',
      bullets: [
        'No advertising or retargeting cookies.',
        'No analytics or behavioural tracking cookies.',
        'No third-party social media cookies on the public pages.',
      ],
      note: 'Our About page explains why the core is always free and our plans for optional Pro products and future advertising. If advertising is ever introduced, this policy will be updated first and consent will be requested where the law requires it.',
      links: [{ label: 'Read our plans', to: '/about' }],
    },
    {
      id: 'external-resources',
      title: 'External resources',
      paragraphs: [
        `The site requests logo images from a third-party image host and fonts from Google Fonts. Your browser connects to those providers to display the page; they may see standard connection information such as your IP address. We do not place their tracking on MarksMint pages.`,
      ],
    },
    {
      id: 'managing-cookies',
      title: 'Managing cookies',
      paragraphs: [
        `You can block or delete cookies in your browser settings, but the workspace relies on essential cookies for sign-in and security, so parts of it will stop working if they are disabled. The public results portal can still be browsed without them, although the verification flow may need to be restarted.`,
        `Clearing browser storage removes the remembered device label and any in-progress result session; it does not delete records held by your school.`,
      ],
      links: [
        { label: 'Privacy Policy', to: '/privacy' },
        { label: 'Contact us', to: '/contact' },
      ],
    },
  ],
};

export const faqPage: InfoPageData = {
  eyebrow: 'Help centre',
  title: 'Frequently Asked Questions',
  summary:
    'Find quick answers about published results, verification, accounts and the information MarksMint handles.',
  updated: SITE.policyUpdated,
  icon: HelpCircle,
  sections: [
    {
      id: 'what-is-marksmint',
      title: 'What is MarksMint?',
      paragraphs: [
        `MarksMint is a platform schools use to maintain academic records and publish results. School staff manage classes, examinations, marks and documents in the workspace; students and families use the public portal to verify results a school has published.`,
      ],
      links: [{ label: 'Learn more about us', to: '/about' }],
    },
    {
      id: 'is-it-free',
      title: 'Is MarksMint free?',
      paragraphs: [
        `Yes — MarksMint's core will always be free. The workspace and the public results portal are free to use, including publishing and verifying a result. There is no account or payment needed to check a result a school has published, and that will not change.`,
        `We may add optional Pro products later for schools that need more. These are extra tools, not a paywall: they will be clearly described, opt-in, and never required to publish or verify a result. Planned examples include:`,
        `We may also introduce advertising in the public experience later. If we do, it will be clearly labelled and kept separate from academic records — never inside a marksheet, admit card, ID card or result view, and never used to change what a school has published. We will update our policies and ask for consent where required before adding paid or advertising features.`,
      ],
      bullets: [
        'Deeper reporting for schools that want more insight from their records.',
        'Larger-scale administration for schools with more classes, staff or examinations.',
        'Additional document workflows beyond the standard marksheets, admit cards and ID cards.',
      ],
      note: 'Publishing a result and checking a published result will always be free, even if optional Pro products are introduced.',
      links: [
        { label: 'Why it is free', to: '/about' },
        { label: 'Privacy Policy', to: '/privacy' },
      ],
    },
    {
      id: 'need-account',
      title: 'Do I need an account to view a result?',
      paragraphs: [
        `No. The public results portal is open to everyone. Choose the school and the published result you are looking for, then enter the verification details the school requests — typically a roll number and date of birth, and sometimes a PIN.`,
      ],
      links: [{ label: 'Open the results portal', to: '/publishedresults' }],
    },
    {
      id: 'cannot-find-result',
      title: 'I cannot find my school or my result. What should I do?',
      paragraphs: [
        `A result appears only after the school has published it, so a missing entry usually means it has not been released yet. Check the spelling of the school name, try searching by city, or come back later. If you still cannot find it, contact the school directly.`,
      ],
    },
    {
      id: 'verification-failed',
      title: 'My verification details are not working.',
      paragraphs: [
        `Use exactly the details recorded by your school, including the roll number format and date of birth. Some schools require an additional PIN. If the check still fails, the school's records may need correcting — ask the school to confirm the details on file.`,
      ],
    },
    {
      id: 'download-document',
      title: 'Can I download a marksheet or admit card?',
      paragraphs: [
        `Where the school has made a document available with a published result, the portal offers a download after verification. Download links are short-lived: save the document when the link is shown, and do not share the link with others.`,
      ],
    },
    {
      id: 'correct-result',
      title: 'How do I report an incorrect result?',
      paragraphs: [
        `MarksMint shows the record published by the school; only the school can change it. Contact the school's office or the administrator who published the result with the details of the error. You can also contact us if you need help locating the right person.`,
      ],
    },
    {
      id: 'data-private',
      title: 'Is my personal information private?',
      paragraphs: [
        `Published results are visible only after the school's verification step, and they contain what the school chose to publish. Access to the workspace is role-based, sessions can be revoked, and security tokens are stored in protected cookies. Our Privacy Policy explains the details.`,
      ],
      links: [{ label: 'Read the Privacy Policy', to: '/privacy' }],
    },
    {
      id: 'account-access',
      title: 'I am school staff and cannot sign in.',
      paragraphs: [
        `Check that you are using the email address linked to your school account and that your account is still active. Access is granted by your school, so ask an administrator to confirm your role if it has changed. You can also use our contact page for help with a suspected technical issue.`,
      ],
      links: [{ label: 'Go to sign in', to: '/auth/login' }],
    },
    {
      id: 'more-help',
      title: 'I still need help.',
      paragraphs: [
        `Send us a short message describing what you were trying to do, the school involved (if relevant) and the exact error or screen you saw. Please do not include passwords or identity documents in an email.`,
      ],
      links: [{ label: 'Contact support', to: '/contact' }],
    },
  ],
};

export const contactPage: InfoPageData = {
  eyebrow: 'Get in touch',
  title: 'Contact Us',
  summary:
    'Questions about a published result, your account, privacy or the platform? Here is how to reach the right team.',
  updated: SITE.policyUpdated,
  icon: Mail,
  sections: [
    {
      id: 'support',
      title: 'Product support',
      paragraphs: [
        `For help with signing in, using the workspace, publishing a result or a technical problem, email ${SITE.supportEmail}. Tell us the school name, your role and what you were trying to do — without including passwords or ID documents.`,
      ],
      links: [{ label: 'Browse common questions first', to: '/faq' }],
    },
    {
      id: 'whatsapp',
      title: 'WhatsApp support',
      paragraphs: [
        `For a quicker answer, message us on WhatsApp at ${SITE.whatsappNumber}. We can help with the same topics — account access, using the workspace, publishing a result or a technical problem. Include your school name and what you were trying to do, and never send passwords, one-time codes or identity documents.`,
      ],
      note: 'For an incorrect result, contact the school that published it — only the school can change a record.',
    },
    {
      id: 'privacy-requests',
      title: 'Privacy and data requests',
      paragraphs: [
        `For access, correction, deletion or other privacy questions, email ${SITE.privacyEmail}. If your request concerns a student record, please contact the school that holds the record as well — the school is usually able to act fastest.`,
      ],
      links: [{ label: 'Read the Privacy Policy', to: '/privacy' }],
    },
    {
      id: 'result-questions',
      title: 'Questions about a published result',
      paragraphs: [
        `MarksMint displays results exactly as a school publishes them. For a missing, incorrect or disputed record, contact the school's office directly. Include the student's name, roll number, class and the examination or result you are asking about.`,
      ],
      links: [{ label: 'Open the results portal', to: '/publishedresults' }],
    },
    {
      id: 'feedback',
      title: 'Product feedback and ideas',
      paragraphs: [
        `MarksMint is shaped by the schools that use it. If a workflow is awkward or you have an idea that would save time, email ${SITE.supportEmail} with “Feedback” in the subject line. Describe the problem, the school context and what a better outcome would look like.`,
        `We read every message. Feedback also helps us decide which improvements and optional Pro features are worth building next, so please tell us what would genuinely help rather than what sounds impressive.`,
      ],
      links: [{ label: 'Read our vision and plans', to: '/about' }],
    },
    {
      id: 'what-to-expect',
      title: 'What to expect',
      bullets: [
        'We review every message and aim to reply within a reasonable time on working days.',
        'For security, we may ask you to verify who you are before discussing account or record details.',
        'We will never ask for your password, a one-time code or a full identity document by email.',
      ],
      note: `Do not send sensitive documents or payment information to these addresses. If you suspect a security issue with your account, mention it in the subject line so it can be prioritised.`,
    },
  ],
};
