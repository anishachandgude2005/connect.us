import Avatar from '../../components/ui/Avatar';
import Badge from '../../components/ui/Badge';
import { formatTimestamp } from '../../utils/date';
import { toTelHref } from '../../utils/format';
import MedicalDetails from './MedicalDetails';

/** Read-only card for one family member, built to be scanned quickly in an emergency. */
export default function EmergencyMemberCard({ member, isCurrentUser }) {
  return (
    <article className="item-card">
      <div className="item-card-head">
        <div className="item-card-person">
          <Avatar name={member.full_name} />
          <div>
            <h3 className="item-card-title">
              {member.full_name} {isCurrentUser && <Badge variant="purple">You</Badge>}
            </h3>
            {member.relation && <div className="item-card-sub">{member.relation}</div>}
          </div>
        </div>
        {member.has_profile ? (
          <span className="blood-badge" title="Blood group">{member.blood_group}</span>
        ) : (
          <Badge variant="warning">Not added</Badge>
        )}
      </div>

      {member.has_profile ? (
        <>
          <MedicalDetails profile={member} />
          <div>
            <div className="detail-label">Emergency contacts</div>
            {member.contacts.length ? (
              <ul className="contact-list contact-list--compact">
                {member.contacts.map((contact) => (
                  <li key={contact.id}>
                    <span className="contact-name">{contact.contact_name}</span>
                    {contact.relationship && <span className="muted-text"> · {contact.relationship}</span>}
                    <a className="contact-phone" href={toTelHref(contact.contact_phone)}>
                      {contact.contact_phone}
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="detail-value muted-text">None listed</div>
            )}
          </div>
          <div className="item-card-footer">Updated {formatTimestamp(member.updated_at)}</div>
        </>
      ) : (
        <p className="item-card-sub">
          {isCurrentUser ? 'Add your details in “My emergency info” above.' : 'No emergency details yet.'}
        </p>
      )}
    </article>
  );
}
