import React from 'react';
import { ContactProfileManager } from './ContactProfileManager';
import { BatchFormFiller } from './BatchFormFiller';
import { useContactProfiles } from '@/hooks/useContactProfiles';

export function AutoFillPanel() {
  const { selectedProfile } = useContactProfiles();

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <ContactProfileManager />
      <BatchFormFiller profile={selectedProfile} />
    </div>
  );
}
