import {
  AlertCircle,
  BadgeCheck,
  Building2,
  CalendarDays,
  ClipboardCheck,
  FileCheck2,
  FileText,
  GraduationCap,
  Keyboard,
  Layers,
  Lock,
  Printer,
  School,
  Search,
  ShieldCheck,
  Sparkles,
  User,
  Users,
  type LucideIcon,
} from 'lucide-react';

export interface PlatformCard {
  icon: LucideIcon;
  title: string;
  description: string;
}

export interface PlatformProofPoint {
  icon: LucideIcon;
  label: string;
}

export interface PlatformStep {
  title: string;
  description: string;
}

export interface PlatformWorkflowStep extends PlatformStep {
  owner: string;
  output: string;
}

export interface PlatformLane {
  icon: LucideIcon;
  title: string;
  subtitle: string;
  points: string[];
}

export interface PlatformLifecycleState {
  label: string;
  detail: string;
}

export interface PlatformReleaseStage {
  title: string;
  detail: string;
  artifact: string;
}

export interface PlatformDeepDive {
  icon: LucideIcon;
  eyebrow: string;
  title: string;
  description: string;
  bullets: string[];
  footnote: string;
}

export interface PlatformRoleGuide {
  icon: LucideIcon;
  label: string;
  audience: string;
  intro: string;
  steps: string[];
  note: string;
}

export interface PlatformFaq {
  question: string;
  answer: string;
}

/**
 * Marketing copy for the public "School Examination & Academic Records
 * Platform" page. Claims are limited to workflows that exist in the app.
 */
export const platformPage = {
  eyebrow: 'The MarksMint platform',
  title: 'Academic records your school can stand behind.',
  headlineLead: 'Academic records your',
  headlineAccent: 'school can stand behind.',
  summary:
    'MarksMint brings classes, examinations, marks, official documents and published results into one focused academic records platform — so every release is checked, frozen and easy for families to verify.',
  primaryCta: { label: 'Explore the platform', to: '#workflow' },
  secondaryCta: { label: 'Check a published result', to: '/publishedresults' },

  proofPoints: [
    { icon: BadgeCheck, label: 'Checked before release' },
    { icon: Lock, label: 'Versioned result snapshots' },
    { icon: Search, label: 'No account to verify' },
  ] satisfies PlatformProofPoint[],

  problems: [
    {
      icon: FileText,
      title: 'Records spread across files',
      description:
        'Student details, subject choices and marks live in separate sheets and documents that never quite agree.',
    },
    {
      icon: ClipboardCheck,
      title: 'Marking that takes too long',
      description:
        'Teachers repeat the same setup work for every exam and re-check totals by hand before submission.',
    },
    {
      icon: AlertCircle,
      title: 'Publication without a final check',
      description:
        'A result can go live with missing marks or a configuration mistake, and the school has to fix it in public.',
    },
    {
      icon: Users,
      title: 'Families left calling the office',
      description:
        'Parents cannot confirm a result without a phone call, even though the school already has the record.',
    },
  ] satisfies PlatformCard[],

  features: [
    {
      icon: School,
      title: 'One academic setup',
      description:
        'Keep the active year, classes, subjects and co-scholastic activities together. Activities are kept clearly outside marks and results.',
    },
    {
      icon: CalendarDays,
      title: 'Exam configuration that stays consistent',
      description:
        'Set class and subject configurations, assessment components and their maxima, grading bands, assigned teachers and entry windows. Subject full marks come from the components you configure.',
    },
    {
      icon: Sparkles,
      title: 'Fast, focused marks entry',
      description:
        'A keyboard-first rapid mode with a numeric keypad, FULL, COPY and Save & Next keeps marking steady. Every route writes the signed-in user’s own draft.',
    },
    {
      icon: ShieldCheck,
      title: 'Publication you can trust',
      description:
        'A server-side readiness audit lists missing entries and unverified evaluations. Publish stays disabled until the blockers are cleared.',
    },
    {
      icon: Printer,
      title: 'Documents from one source',
      description:
        'Marksheets, admit cards, ID cards and hall plans start from the same school records and exam setup, so the printed details agree.',
    },
    {
      icon: Search,
      title: 'Public verification, no login',
      description:
        'Families choose a published result and verify it with the exact details the school asks for — no student or parent account needed.',
    },
  ] satisfies PlatformCard[],

  lanes: [
    {
      icon: GraduationCap,
      title: 'The teacher’s desk',
      subtitle: 'Assigned work · private drafts',
      points: [
        'Only the examinations and subjects assigned to you appear in your workspace.',
        'Each evaluation has its own draft — submitting one does not lock the others on the sheet.',
        'FULL, COPY and Save & Next keep a long marking session moving without breaking rhythm.',
        'A submitted evaluation becomes read-only until it is accepted or returned for correction.',
      ],
    },
    {
      icon: Building2,
      title: 'The administrator’s desk',
      subtitle: 'Review · release · records',
      points: [
        'Teacher submissions and your own drafts meet in one verification queue.',
        'Approve, complete, return or re-draft one evaluation at a time, with a reason where required.',
        'Version conflicts are surfaced explicitly — concurrent edits are never silently merged.',
        'Publication stays disabled until the server-side readiness audit passes. There is no bypass.',
      ],
    },
  ] satisfies PlatformLane[],

  lifecycle: [
    { label: 'DRAFT', detail: 'Private to its owner and still editable.' },
    { label: 'SUBMITTED', detail: 'Locked for review; sibling evaluations stay open.' },
    { label: 'APPROVED', detail: 'Accepted marks become the shared record.' },
    { label: 'COMPLETED', detail: 'Final state for that evaluation.' },
  ] satisfies PlatformLifecycleState[],

  lifecycleNote:
    'Returned evaluations go back to draft with a reason. Approved marks can be re-drafted by an administrator when a correction is genuinely needed.',

  releaseStages: [
    {
      title: 'Readiness',
      detail:
        'The server counts eligible students, expected and completed entries, missing subjects and pending evaluations.',
      artifact: 'Readiness report',
    },
    {
      title: 'Resolve blockers',
      detail:
        'Open the exact marksheet or configuration issue listed in the report instead of guessing what is missing.',
      artifact: 'No open blockers',
    },
    {
      title: 'Lock and stage',
      detail:
        'The examination is locked and the result is staged with a checksum before it can be made public.',
      artifact: 'Staged snapshot',
    },
    {
      title: 'Activate version',
      detail:
        'Activation re-checks the source revision before the new version replaces the previous public record.',
      artifact: 'Version vN',
    },
    {
      title: 'Serve and retain',
      detail:
        'Families see only the active snapshot. Earlier versions stay in version history while retained.',
      artifact: 'Public snapshot',
    },
  ] satisfies PlatformReleaseStage[],

  releaseNote:
    'Annual results record the exact examination snapshots they came from. If a source examination changes, the annual result is flagged out of date and public serving stops until it is reviewed and republished.',

  deepDives: [
    {
      icon: Keyboard,
      eyebrow: 'Marks entry',
      title: 'Keyboard-first, with guardrails',
      description:
        'Rapid entry is the same marksheet workflow in a focused single-student view — not a separate, less careful way of marking.',
      bullets: [
        'Digits and decimals enter marks; F fills full marks and C copies the previous student’s value.',
        'Enter saves and moves on, ⌘/Ctrl+S saves in place, and arrow keys move without saving.',
        'Present, Absent and Exempted are explicit states — a missing mark is never treated as zero.',
        'Inputs close when an evaluation is submitted, approved or completed, or the entry window ends.',
      ],
      footnote: 'Fast entry writes the same private draft as the grid and Excel import.',
    },
    {
      icon: Printer,
      eyebrow: 'Official documents',
      title: 'Printouts that agree with the record',
      description:
        'The marksheet, admit card, ID card and hall plan each draw on the school details and exam setup behind them.',
      bullets: [
        'Marksheets are reviewed from finalized marks; the browser does not recalculate results.',
        'Admit and ID cards use the school details, photos and signatures supplied by the school.',
        'Hall plans use the examination’s enabled classes, rooms and seating layout.',
        'Co-scholastic grades are reported separately, outside academic marks and results.',
      ],
      footnote: 'A document can only be as reliable as the setup behind it.',
    },
    {
      icon: Layers,
      eyebrow: 'Annual results',
      title: 'An honest link to examination results',
      description:
        'Examination results and annual results are separate publications, connected by the exact snapshot versions used to build them.',
      bullets: [
        'Each annual publication records the source examination version ids and checksums.',
        'Republishing or unpublishing a source marks the annual result out of date.',
        'Public serving pauses until an administrator reviews and republishes the annual result.',
        'Nothing is silently recalculated in the background after a source changes.',
      ],
      footnote: 'The school stays in control of when a changed record becomes public again.',
    },
    {
      icon: FileCheck2,
      eyebrow: 'Public portal',
      title: 'Less data, more certainty',
      description:
        'Families get the record the school chose to publish, with the details the school chose to ask for — and nothing else.',
      bullets: [
        'Lookup asks for a class, roll number, date of birth and an optional PIN set by the school.',
        'Failed lookups give one generic message; they never reveal whether a student exists.',
        'Results come from the active snapshot only — never from live, editable marks.',
        'There is no permanent public link and no public directory of students.',
      ],
      footnote: 'Only the school that published a record can change it.',
    },
  ] satisfies PlatformDeepDive[],

  workflow: [
    {
      title: 'Set up the year',
      description:
        'Activate an academic year and define classes, subjects and co-scholastic activities.',
      owner: 'Administrator',
      output: 'A year with classes and subjects',
    },
    {
      title: 'Place students',
      description:
        'Add students, assign roll numbers, photos and optional subject choices to the right class.',
      owner: 'Administrator',
      output: 'A class roster ready for exams',
    },
    {
      title: 'Configure the exam',
      description:
        'Create the exam, set components and grading, assign teachers and set marking deadlines.',
      owner: 'Administrator',
      output: 'A locked-in assessment structure',
    },
    {
      title: 'Enter and verify marks',
      description:
        'Teachers submit drafts for assigned subjects; the admin verifies, returns or re-drafts each evaluation.',
      owner: 'Teacher → Administrator',
      output: 'Accepted marks on the marksheet',
    },
    {
      title: 'Audit and publish',
      description:
        'The readiness audit checks configuration and marksheets, then freezes a checksummed, versioned snapshot.',
      owner: 'Administrator',
      output: 'A versioned public record',
    },
    {
      title: 'Verify and print',
      description:
        'Families verify the published result online; the school prints documents from the frozen records.',
      owner: 'Family · School',
      output: 'A verified result and documents',
    },
  ] satisfies PlatformWorkflowStep[],

  roleGuides: [
    {
      icon: Building2,
      label: 'School Administrator',
      audience: 'For the person responsible for records and publication',
      intro: 'Start with the workspace, then move from setup to release in the same order every term.',
      steps: [
        'Open School profile and set the active academic year.',
        'Use Students, Classes & Subjects and Co-scholastic to build the roster.',
        'Create the exam under Examinations, then assign teachers and deadlines.',
        'Review marks under Marks; verify, reject or reopen marksheets as needed.',
        'Open Results & Publish, run the readiness audit and publish when it passes.',
        'Print marksheets, admit cards and hall plans from the records and exam setup.',
      ],
      note: 'Nothing is visible on the public portal until an authorised administrator publishes it.',
    },
    {
      icon: GraduationCap,
      label: 'Teacher',
      audience: 'For teachers entering marks',
      intro: 'Your workspace only shows the exams and marksheets you are assigned to.',
      steps: [
        'Sign in with the role selected as Teacher.',
        'Open My Marks to see assigned marksheets and their deadlines.',
        'Choose a marksheet and enter marks in the regular grid or open Rapid Entry.',
        'In Rapid Entry, use the numeric keypad, FULL, COPY and Save & Next to move quickly.',
        'Submit the marksheet so it appears in the admin verification queue.',
        'Use Results to view the class result sheet once it is available.',
      ],
      note: 'Teachers do not need school-wide settings access to do their work.',
    },
    {
      icon: User,
      label: 'Student or family',
      audience: 'For checking a published result',
      intro: 'No account, no dashboard — just the result the school has chosen to publish.',
      steps: [
        'Open the public results portal.',
        'Find the school and select the published result you want to check.',
        'Enter the exact roll number and date of birth requested by the school.',
        'Add any extra verification detail the school requires, then submit.',
        'View the verified result and download the published document as a PDF.',
      ],
      note: 'If a detail does not match, contact the school that published the record — only the school can change it.',
    },
  ] satisfies PlatformRoleGuide[],

  trustPoints: [
    {
      icon: ClipboardCheck,
      title: 'Readiness audit',
      description:
        'Configuration errors, unverified marksheets and missing entries are listed before publication.',
    },
    {
      icon: Lock,
      title: 'Frozen snapshots',
      description:
        'Each release is stored as a versioned, checksummed snapshot, so a published result stays stable.',
    },
    {
      icon: ShieldCheck,
      title: 'Role-scoped access',
      description:
        'Administrators manage the workflow; teachers work only inside their assignments.',
    },
    {
      icon: BadgeCheck,
      title: 'School remains the source',
      description:
        'MarksMint maintains and publishes records. It does not independently issue, grade or certify results.',
    },
  ] satisfies PlatformCard[],

  faqs: [
    {
      question: 'Do students or parents need an account?',
      answer:
        'No. The public results portal is read-only and verifies a published result using the exact details the school requests.',
    },
    {
      question: 'Can teachers see every record in the school?',
      answer:
        'No. Teachers see assigned exams, marksheets and class results. School-wide settings and publication stay with the administrator.',
    },
    {
      question: 'What stops an incomplete result from being published?',
      answer:
        'The publication readiness audit checks exam configuration and marksheet status, and lists missing or unverified entries before release. Publish remains disabled until the blockers are cleared.',
    },
    {
      question: 'Is MarksMint a full school ERP?',
      answer:
        'No. It is a focused academic records platform for classes, students, examinations, marks, documents and published results — not fees, transport, payroll or timetabling.',
    },
    {
      question: 'Can marks be changed after results are published?',
      answer:
        'Corrections require a reason and a new version. Unpublishing stops public access and existing download links immediately; the original marks remain in the record.',
    },
    {
      question: 'What happens if an annual result goes out of date?',
      answer:
        'If a source examination is republished or unpublished, the annual result is marked out of date and public serving stops until an administrator reviews and republishes it.',
    },
  ] satisfies PlatformFaq[],

  boundaryNote:
    'MarksMint is a focused academic records platform. The school is the source of record and decides what is published and when.',
} as const;
