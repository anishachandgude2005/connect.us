import '../../styles/Modules.css';
import Button from '../../components/ui/Button';
import { useFinishFamilySetup } from '../../hooks/useFamily';
import { useCopyToClipboard } from '../../hooks/useCopyToClipboard';

/** Shown once, right after creating a family, so the admin can share the code before entering the app. */
export default function InviteCodeStep({ family }) {
  const finishSetup = useFinishFamilySetup();
  const { copied, copy } = useCopyToClipboard();

  return (
    <main className="center-page-wrap">
      <section className="center-card">
        <span className="pill-tag">FAMILY CREATED</span>
        <h1 className="auth-card-title">{family.name} is ready</h1>
        <p className="auth-card-sub">
          Share this invitation code with your family. They enter it after signing up to join your space.
        </p>

        <div className="invite-code-step">
          <span className="invite-code-pill">{family.invite_code}</span>
          <Button variant="outlined" color="neutral" onClick={() => copy(family.invite_code)}>
            {copied ? 'Copied!' : 'Copy code'}
          </Button>
        </div>

        <Button size="large" fullWidth onClick={() => finishSetup.mutate()} loading={finishSetup.isPending}>
          Continue to dashboard
        </Button>
        <p className="field-hint invite-code-step-hint">
          You can find this code again on the Family Members page.
        </p>
      </section>
    </main>
  );
}
