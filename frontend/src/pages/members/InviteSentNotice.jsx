import Alert from '../../components/ui/Alert';
import Button from '../../components/ui/Button';

/**
 * After adding a member or resending their invitation: whether the email went out. In local development the API
 * also returns the set-password link, as the email (with its verification code) is printed in the server terminal.
 */
export default function InviteSentNotice({ notice, onDismiss }) {
  const { member, email_sent: emailSent, dev_setup_path: devSetupPath, resent } = notice;

  return (
    <div className="invite-sent-notice">
      {emailSent ? (
        <Alert variant="info">
          {resent ? `A new invitation was sent to ${member.email}.` : `${member.full_name} was added.`} They&apos;ll
          get an email with a verification code and a link to set their password.
          {devSetupPath && (
            <>
              {' '}
              Dev:{' '}
              <a href={devSetupPath} target="_blank" rel="noreferrer">
                open their set-password page
              </a>
              ; the code is printed in the Flask terminal.
            </>
          )}
        </Alert>
      ) : (
        <Alert>
          We couldn&apos;t email {member.email}. Use “Resend invite” on their row to try again.
        </Alert>
      )}
      <Button variant="text" size="small" onClick={onDismiss}>
        Dismiss
      </Button>
    </div>
  );
}
