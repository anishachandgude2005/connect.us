import { useState } from 'react';
import AuthShell from '../../components/layout/AuthShell';
import { HomeIcon } from '../../components/Icons';
import { FamilyCouchIllustration } from '../../components/Illustrations';
import Alert from '../../components/ui/Alert';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import { useCreateFamily, useJoinFamily } from '../../hooks/useFamily';
import { useFormFields } from '../../hooks/useFormFields';
import { endSession } from '../../services/session';
import InviteCodeStep from './InviteCodeStep';

function LinkIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
    </svg>
  );
}

export default function FamilySetupPage() {
  const createFamily = useCreateFamily();
  const joinFamily = useJoinFamily();
  const { form: createForm, updateField: updateCreateField } = useFormFields({ name: '', city: '' });
  const { form: joinForm, updateField: updateJoinField } = useFormFields({ inviteCode: '', relation: '' });
  const [formError, setFormError] = useState('');

  // One request at a time: creating and joining both change which family the account belongs to.
  const isBusy = createFamily.isPending || joinFamily.isPending;
  const errorMessage = formError || createFamily.error?.message || joinFamily.error?.message;

  function clearErrors() {
    setFormError('');
    createFamily.reset();
    joinFamily.reset();
  }

  function handleCreate(event) {
    event.preventDefault();
    clearErrors();
    if (!createForm.name.trim()) {
      setFormError('Please enter a family name.');
      return;
    }
    createFamily.mutate({ name: createForm.name.trim(), city: createForm.city.trim() });
  }

  function handleJoin(event) {
    event.preventDefault();
    clearErrors();
    if (!joinForm.inviteCode.trim()) {
      setFormError('Please enter an invitation code.');
      return;
    }
    joinFamily.mutate({ invite_code: joinForm.inviteCode.trim(), relation: joinForm.relation.trim() });
  }

  const actions = (
    <>
      <span className="pill-tag pill-tag--inline">Family setup</span>
      <Button variant="text" onClick={endSession}>
        Log out
      </Button>
    </>
  );

  if (createFamily.data?.family) {
    return (
      <AuthShell actions={actions}>
        <InviteCodeStep family={createFamily.data.family} />
      </AuthShell>
    );
  }

  return (
    <AuthShell actions={actions}>
      <main className="family-setup-wrap">
        <div className="family-setup-hero">
          <div>
            <span className="pill-tag">LET&apos;S MAKE IT A FAMILY</span>
            <h1>Together starts here.</h1>
            <p>Create your family&apos;s space or join an existing one. Shared plans and everyday moments, all in one place.</p>
          </div>
          <FamilyCouchIllustration />
        </div>

        <Alert>{errorMessage}</Alert>

        <div className="setup-cards-grid">
          <form className="setup-option-card" onSubmit={handleCreate} noValidate>
            <fieldset disabled={isBusy} className="setup-fieldset">
              <div className="setup-icon-badge">
                <HomeIcon size={20} />
              </div>
              <h2>Create a Family</h2>
              <p className="setup-option-sub">A fresh start for your shared plans. Create a space and invite your people.</p>

              <Input
                id="setup-family-name"
                label="Family name"
                hint="Choose a name that feels like home."
                type="text"
                placeholder="e.g. The Sharma Family"
                value={createForm.name}
                onChange={updateCreateField('name')}
              />

              <Input
                id="setup-family-city"
                label="City / Location (optional)"
                type="text"
                placeholder="e.g. Pune"
                value={createForm.city}
                onChange={updateCreateField('city')}
              />
            </fieldset>

            <Button type="submit" size="large" fullWidth loading={createFamily.isPending} disabled={isBusy}>
              {createFamily.isPending ? 'Creating family…' : 'Create family'}
            </Button>
          </form>

          <form className="setup-option-card" onSubmit={handleJoin} noValidate>
            <fieldset disabled={isBusy} className="setup-fieldset">
              <div className="setup-icon-badge">
                <LinkIcon />
              </div>
              <h2>Join a Family</h2>
              <p className="setup-option-sub">Already have an invitation code? Your family&apos;s space is waiting for you.</p>

              <Input
                id="setup-invite-code"
                label="Invitation code"
                hint="Ask your family admin for the code."
                type="text"
                placeholder="e.g. FAM-8X2K9A"
                value={joinForm.inviteCode}
                onChange={updateJoinField('inviteCode')}
              />

              <Input
                id="setup-relation"
                label="Your relation (optional)"
                type="text"
                placeholder="e.g. Parent, Sibling, Spouse"
                value={joinForm.relation}
                onChange={updateJoinField('relation')}
              />
            </fieldset>

            <Button
              type="submit"
              variant={joinForm.inviteCode.trim() ? 'contained' : 'soft'}
              size="large"
              fullWidth
              loading={joinFamily.isPending}
              disabled={isBusy}
            >
              {joinFamily.isPending ? 'Joining family…' : 'Join family'}
            </Button>
          </form>
        </div>

        <p className="family-setup-footnote">One family space. More moments together.</p>
      </main>
    </AuthShell>
  );
}
