import {
  Users,
  FileCheck,
  Award,
  BookOpen,
  GraduationCap,
  FileSpreadsheet,
  Building2,
  UserRound,
  FileText,
  Sparkles,
  IdCard,
  Armchair,
  type LucideIcon,
} from 'lucide-react';

export interface ScreenAccent {
  solid: string;
  soft: string;
  text: string;
}

export const SCREEN_ACCENTS: Record<string, ScreenAccent> = {
  students: { solid: '#0d9488', soft: '#d2f1ef', text: '#0f766e' },
  marks: { solid: '#4f46e5', soft: '#e2e2fd', text: '#4338ca' },
  examinations: { solid: '#7c3aed', soft: '#e9e0fd', text: '#6d28d9' },
  results: { solid: '#db2777', soft: '#fde2ee', text: '#be185d' },
  teachers: { solid: '#16a34a', soft: '#d6f2df', text: '#15803d' },
  classes: { solid: '#ea580c', soft: '#ffedd5', text: '#c2410c' },
  security: { solid: '#475569', soft: '#f1f5f9', text: '#334155' },
  marksheets: { solid: '#db2777', soft: '#fde2ee', text: '#be185d' },
  admitCards: { solid: '#0284c7', soft: '#e0f2fe', text: '#0369a1' },
  hallPlan: { solid: '#d97706', soft: '#fef3c7', text: '#b45309' },
  coScholastic: { solid: '#7c3aed', soft: '#ede9fe', text: '#6d28d9' },
};

export interface NavItemConfig {
  id: string;
  label: string;
  short: string;
  crumb: string;
  path: string;
  icon: LucideIcon;
  accent: ScreenAccent;
  isHighFrequency: boolean;
}

export const MOBILE_BOTTOM_NAV_IDS: Record<'SCHOOL_ADMIN' | 'TEACHER', readonly string[]> = {
  SCHOOL_ADMIN: ['students', 'examinations', 'marks'],
  TEACHER: ['exams', 'marks', 'results'],
};

export const ADMIN_NAV_ITEMS: NavItemConfig[] = [
  // Primary tabs (daily work & mobile bottom nav)
  {
    id: 'students',
    label: 'Students',
    short: 'Students',
    crumb: 'Operations',
    path: '/schooladmin/students',
    icon: Users,
    accent: SCREEN_ACCENTS.students!,
    isHighFrequency: true,
  },
  {
    id: 'examinations',
    label: 'Exams',
    short: 'Exams',
    crumb: 'Operations',
    path: '/schooladmin/exams',
    icon: FileCheck,
    accent: SCREEN_ACCENTS.examinations!,
    isHighFrequency: true,
  },
  {
    id: 'marks',
    label: 'Marks',
    short: 'Marks',
    crumb: 'Academic Records',
    path: '/schooladmin/marks',
    icon: FileSpreadsheet,
    accent: SCREEN_ACCENTS.marks!,
    isHighFrequency: true,
  },
  // Management & settings
  {
    id: 'classes',
    label: 'Classes & Subjects',
    short: 'Classes',
    crumb: 'Curriculum',
    path: '/schooladmin/classes',
    icon: BookOpen,
    accent: SCREEN_ACCENTS.classes!,
    isHighFrequency: false,
  },
  {
    id: 'teachers',
    label: 'Manage Teachers',
    short: 'Teachers',
    crumb: 'People',
    path: '/schooladmin/teachers',
    icon: GraduationCap,
    accent: SCREEN_ACCENTS.teachers!,
    isHighFrequency: false,
  },
  {
    id: 'admit-cards',
    label: 'Admit Cards',
    short: 'Admit',
    crumb: 'Academic Records',
    path: '/schooladmin/admit-cards',
    icon: IdCard,
    accent: SCREEN_ACCENTS.admitCards!,
    isHighFrequency: false,
  },
  {
    id: 'hall-plan',
    label: 'Hall Plan',
    short: 'Hall Plan',
    crumb: 'Academic Records',
    path: '/schooladmin/hall-plan',
    icon: Armchair,
    accent: SCREEN_ACCENTS.hallPlan!,
    isHighFrequency: false,
  },
  {
    id: 'marksheets',
    label: 'Marksheets',
    short: 'Marksheets',
    crumb: 'Academic Records',
    path: '/schooladmin/marksheets',
    icon: FileText,
    accent: SCREEN_ACCENTS.marksheets!,
    isHighFrequency: false,
  },
  {
    id: 'results',
    label: 'Results & Publish',
    short: 'Publish',
    crumb: 'Publication',
    path: '/schooladmin/results',
    icon: Award,
    accent: SCREEN_ACCENTS.results!,
    isHighFrequency: false,
  },
  {
    id: 'co-scholastic-records',
    label: 'Co-scholastic',
    short: 'Co-scholastic',
    crumb: 'Management',
    path: '/schooladmin/co-scholastic-records',
    icon: Sparkles,
    accent: SCREEN_ACCENTS.coScholastic!,
    isHighFrequency: false,
  },
];

const PROFILE_ACCENT: ScreenAccent = { solid: '#64748b', soft: '#e2e8f0', text: '#334155' };
const GUIDE_ACCENT: ScreenAccent = { solid: '#0d9488', soft: '#d2f1ef', text: '#0f766e' };

function profileScreenItems(workspace: 'schooladmin' | 'teacher'): NavItemConfig[] {
  return [
    {
      id: 'school-profile',
      label: 'School profile',
      short: 'School',
      crumb: 'Institute',
      path: `/${workspace}/school`,
      icon: Building2,
      accent: PROFILE_ACCENT,
      isHighFrequency: false,
    },
    {
      id: 'user-profile',
      label: 'My profile',
      short: 'Profile',
      crumb: 'Account',
      path: `/${workspace}/profile`,
      icon: UserRound,
      accent: PROFILE_ACCENT,
      isHighFrequency: false,
    },
    {
      // Opened from the account row rather than the workspace nav, but it still
      // renders through the secondary-screen adapter so mobile keeps a back
      // header instead of falling back to a primary screen title.
      id: 'guide',
      label: 'User guide',
      short: 'Guide',
      crumb: 'Workspace',
      path: `/${workspace}/guide`,
      icon: BookOpen,
      accent: GUIDE_ACCENT,
      isHighFrequency: false,
    },
  ];
}

export const ADMIN_PROFILE_SCREEN_ITEMS = profileScreenItems('schooladmin');
export const TEACHER_PROFILE_SCREEN_ITEMS = profileScreenItems('teacher');

export type ProfileScreenKind = 'school' | 'user';

export function profileKindForPath(
  pathname: string,
  items: NavItemConfig[],
): ProfileScreenKind | null {
  const item = items.find(
    (candidate) =>
      pathname === candidate.path || pathname.startsWith(`${candidate.path}/`),
  );
  return item?.id === 'school-profile' ? 'school' : item?.id === 'user-profile' ? 'user' : null;
}

export const TEACHER_NAV_ITEMS: NavItemConfig[] = [
  {
    id: 'exams',
    label: 'Exams',
    short: 'Exams',
    crumb: 'Teaching Duty',
    path: '/teacher/exams',
    icon: FileCheck,
    accent: SCREEN_ACCENTS.examinations!,
    isHighFrequency: true,
  },
  {
    id: 'marks',
    label: 'My Marks',
    short: 'Marks',
    crumb: 'Teaching Duty',
    path: '/teacher/marks',
    icon: FileSpreadsheet,
    accent: SCREEN_ACCENTS.marks!,
    isHighFrequency: true,
  },
  {
    id: 'results',
    label: 'Results',
    short: 'Results',
    crumb: 'Teaching Duty',
    path: '/teacher/results',
    icon: Award,
    accent: SCREEN_ACCENTS.results!,
    isHighFrequency: true,
  },
];
