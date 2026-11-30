import { PageHeader } from '../../../components/ui/PageHeader.js';
import { SCREEN_ACCENTS } from '../../../constants/nav.js';
import { ClassResultSheetPanel } from '../components/ClassResultSheetPanel.js';

/** Teacher Results dashboard: live, class-wide result sheet. */
export const TeacherResultsPage: React.FC = () => {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Results"
        description="Select an exam and class to view all students, all subjects, evaluation-wise marks, totals, overall percentage and ranks."
        breadcrumbs={[{ label: 'Teaching Duty' }, { label: 'Results' }]}
        iconAccent={SCREEN_ACCENTS.results}
      />

      <ClassResultSheetPanel />
    </div>
  );
};
