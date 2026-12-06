export interface GuideStep {
  label: string;
  detail: string;
}

export interface GuideSection {
  id: string;
  title: string;
  description: string;
  roles: Array<'SCHOOL_ADMIN' | 'TEACHER'>;
  steps: GuideStep[];
  note?: string;
}

/**
 * Ordered by the academic year lifecycle so the guide reads like a workflow:
 * set up the structure, prepare students and exams, enter marks, publish,
 * then produce the printed records.
 */
export const USER_GUIDES: GuideSection[] = [
  {
    id: 'classes-subjects',
    title: 'Classes & Subjects',
    description: 'Set up the academic structure used by exams, marks, and reports.',
    roles: ['SCHOOL_ADMIN'],
    steps: [
      { label: 'Confirm the year', detail: 'The active academic year comes from the top bar and applies to new classes.' },
      { label: 'Create classes', detail: 'Add each class with its level, then review its assigned codes.' },
      { label: 'Add subjects', detail: 'Create academic subjects with normalised codes for use in examinations.' },
      { label: 'Keep activities separate', detail: 'Use the Co-curricular tab for activities outside marks and results.' },
    ],
    note: 'Subject assignments to teachers are managed from the Subjects tab; co-scholastic activities never enter academic marks.',
  },
  {
    id: 'students',
    title: 'Students',
    description: 'Register students, manage placements, and keep records ready for exams and ID cards.',
    roles: ['SCHOOL_ADMIN'],
    steps: [
      { label: 'Register or import', detail: 'Add a student one at a time or upload a prepared Excel sheet.' },
      { label: 'Place in class', detail: 'Set the academic year, class and roll number for the current placement.' },
      { label: 'Complete identity', detail: 'Add a photo, guardian details and optional subject choices.' },
      { label: 'Use the record', detail: 'Export the roster or print ID cards from the same student record.' },
    ],
    note: 'Roll numbers must be unique within a class. Changing a placement asks for a reason so the record stays traceable.',
  },
  {
    id: 'examinations',
    title: 'Examinations',
    description: 'Configure exams, class participation, subjects, and teacher assignments.',
    roles: ['SCHOOL_ADMIN'],
    steps: [
      { label: 'Create the exam', detail: 'Set the name, academic year and schedule. New examinations start unlocked.' },
      { label: 'Enable classes and subjects', detail: 'Choose participating classes, then configure components and grading for each subject.' },
      { label: 'Assign teachers', detail: 'Authorise teachers for the subjects they will mark and set entry windows.' },
      { label: 'Lock before release', detail: 'Locking closes configuration changes; publication still needs a readiness pass.' },
    ],
    note: 'Subject full marks are the sum of the component maxima you configure. Once an exam is configured, you can also prepare admit cards and hall plans from the sidebar.',
  },
  {
    id: 'marks-admin',
    title: 'Marks (Admin)',
    description: 'Review, verify, and correct marks before publishing results.',
    roles: ['SCHOOL_ADMIN'],
    steps: [
      { label: 'Pick a scope', detail: 'Select the class and examination whose marks you want to review.' },
      { label: 'Review evaluations', detail: 'Approve, complete, return or re-draft one evaluation at a time.' },
      { label: 'Correct with a reason', detail: 'Edits to accepted marks require a reason and stay attributable.' },
      { label: 'Publish when ready', detail: 'Results & Publish stays blocked while readiness issues remain.' },
    ],
    note: 'A submitted evaluation is read-only. Other evaluations on the same marksheet stay editable with their own drafts.',
  },
  {
    id: 'results-publish',
    title: 'Results & Publish',
    description: 'Run readiness checks and publish verified results as the public record.',
    roles: ['SCHOOL_ADMIN'],
    steps: [
      { label: 'Choose the scope', detail: 'The active year comes from the top bar; choose the examination whose classes you are publishing.' },
      { label: 'Read the report', detail: 'Readiness lists missing entries, unverified evaluations and configuration errors.' },
      { label: 'Resolve blockers', detail: 'Open the linked marksheets or settings, then re-run readiness.' },
      { label: 'Publish a version', detail: 'Confirmation creates a checksummed snapshot and makes it the active public record.' },
    ],
    note: 'Unpublishing stops public access and download links immediately. The original marks remain in the record.',
  },
  {
    id: 'marksheets',
    title: 'Marksheets',
    description: 'Preview, print, and export student marksheets and class summaries.',
    roles: ['SCHOOL_ADMIN'],
    steps: [
      { label: 'Choose a scope', detail: 'Select an examination or annual overall view, then a class.' },
      { label: 'Review a sheet', detail: "Open a student's marksheet to see finalised marks without browser recalculation." },
      { label: 'Check the class', detail: 'Search the roster for incomplete sheets before release or printing.' },
      { label: 'Print or export', detail: 'Preview a single sheet or all sheets, then print or download the combined PDF.' },
    ],
    note: 'Co-scholastic grades appear on annual sheets and stay outside academic marks and results.',
  },
  {
    id: 'teacher-exams',
    title: 'Exams (Teacher)',
    description: 'Review exam setup and move to mark entry for assigned subjects.',
    roles: ['TEACHER'],
    steps: [
      { label: 'Read the setup', detail: 'Open a card to see classes, subjects, evaluation types and schedules.' },
      { label: 'Check status', detail: 'Use the filters to find unlocked or locked examinations.' },
      { label: 'Move to marking', detail: 'Open My Marks to enter marks for the subjects assigned to you.' },
    ],
    note: 'Configuration is owned by your school administrator. This page is read-only by design.',
  },
  {
    id: 'marks-teacher',
    title: 'Marks (Teacher)',
    description: 'Enter marks for assigned subjects and submit them for review.',
    roles: ['TEACHER'],
    steps: [
      { label: 'Pick your scope', detail: 'Select a class and examination to see the marksheets assigned to you.' },
      { label: 'Enter marks', detail: 'Use the grid or Rapid Entry; values land in your own private draft.' },
      { label: 'Submit for review', detail: "Submit each evaluation so it enters the administrator's verification queue." },
      { label: 'Check the result', detail: 'After publication, view the class result sheet under Results.' },
    ],
    note: 'A submitted evaluation is read-only. Other evaluations on the same marksheet stay editable with their own drafts.',
  },
  {
    id: 'teacher-results',
    title: 'Results (Teacher)',
    description: 'Review published class results and compare totals, percentages and ranks.',
    roles: ['TEACHER'],
    steps: [
      { label: 'Choose a scope', detail: 'Select the examination and class you are allowed to view.' },
      { label: 'Read the class sheet', detail: 'Compare every student across subjects, totals, percentages and ranks.' },
      { label: 'Use the published record', detail: 'The sheet reflects the published snapshot; drafts and unpublished changes are not shown.' },
    ],
    note: 'A class appears here after your school administrator publishes the examination. Ask them to check readiness if a result is missing.',
  },
];
