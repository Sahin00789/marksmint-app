import { Building2 } from 'lucide-react';
import { PageHeader } from '../../../components/ui/PageHeader.js';
import { SCREEN_ACCENTS } from '../../../constants/nav.js';
import { SchoolProfilePanel } from '../../../components/profile/SchoolProfilePanel.js';

export function SchoolProfilePage() {
  return (
    <div>
      <PageHeader
        title="School profile"
        description="School identity, contact details and branding used on marksheets, admit cards and the public results portal."
        help="Changes here flow into printed documents. The academic year is changed from the top bar."
        breadcrumbs={[{ label: 'Workspace' }, { label: 'School profile' }]}
        icon={Building2}
        iconAccent={{ solid: '#0F766E', soft: SCREEN_ACCENTS.students!.soft }}
      />
      <SchoolProfilePanel />
    </div>
  );
}
