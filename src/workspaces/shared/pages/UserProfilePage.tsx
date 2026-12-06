import { useState } from 'react';
import { UserRound } from 'lucide-react';
import { PageHeader } from '../../../components/ui/PageHeader.js';
import { SCREEN_ACCENTS } from '../../../constants/nav.js';
import { UserProfilePanel } from '../../../components/profile/UserProfilePanel.js';
import { LoggedDevicesModal } from '../../../components/profile/LoggedDevicesModal.js';

export function UserProfilePage() {
  const [devicesOpen, setDevicesOpen] = useState(false);

  return (
    <div>
      <PageHeader
        title="My profile"
        description="Your contact details, designation and uploaded photo or signature used on school documents."
        help="The PIN lookup fills state, district and post office — only the six-digit PIN is typed manually."
        breadcrumbs={[{ label: 'Workspace' }, { label: 'My profile' }]}
        icon={UserRound}
        iconAccent={{ solid: '#64748B', soft: SCREEN_ACCENTS.security!.soft }}
      />
      <UserProfilePanel onManageDevices={() => setDevicesOpen(true)} />
      <LoggedDevicesModal open={devicesOpen} onClose={() => setDevicesOpen(false)} />
    </div>
  );
}
