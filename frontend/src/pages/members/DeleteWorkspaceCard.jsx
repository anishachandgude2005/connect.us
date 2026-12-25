import { useState } from 'react';
import { TrashIcon } from '../../components/Icons';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import PanelHeader from '../../components/ui/PanelHeader';
import { useFamilyOverview } from '../../hooks/useFamily';
import DeleteWorkspaceDialog from './DeleteWorkspaceDialog';

/** Shown only to the family's creator and its admins, the people the API lets delete it. */
export default function DeleteWorkspaceCard() {
  const overview = useFamilyOverview();
  const [isConfirming, setIsConfirming] = useState(false);
  const family = overview.data?.family;

  if (!family?.can_delete) return null;

  return (
    <Card className="danger-zone-card">
      <PanelHeader
        icon={TrashIcon}
        title="Delete this workspace"
        subtitle="Created this family by mistake, or everyone has moved to another one? Deleting it removes the family and all its records."
      >
        <Button variant="outlined" color="danger" startIcon={TrashIcon} onClick={() => setIsConfirming(true)}>
          Delete workspace
        </Button>
      </PanelHeader>
      {isConfirming && <DeleteWorkspaceDialog family={family} onClose={() => setIsConfirming(false)} />}
    </Card>
  );
}
