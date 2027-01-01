import { ACCOUNT_STATUS } from '../constants/members';
import { useFamilyOverview } from '../hooks/useFamily';
import Select from './ui/Select';

/**
 * Family members as owner options; shares the cached family overview with the members page.
 * While members load or if they fail, only the empty choice is offered, so a form can still be saved.
 * Takes every Select prop (label, required, size…); `emptyLabel` names the empty choice.
 * `assignableOnly` leaves out members who haven't set up their account yet, as they can't sign in to see what
 * they're given; one already chosen stays listed, so editing the record doesn't drop them.
 */
export default function OwnerSelect({ emptyLabel, assignableOnly = false, ...selectProps }) {
  const overview = useFamilyOverview();
  const allMembers = overview.data?.members ?? [];
  const members = assignableOnly
    ? allMembers.filter(
        (member) => member.account_status !== ACCOUNT_STATUS.invited || String(member.id) === String(selectProps.value)
      )
    : allMembers;
  const unavailableLabel = overview.isError ? 'Could not load members' : 'Loading members…';

  return (
    <Select disabled={!overview.isSuccess} {...selectProps}>
      <option value="">{overview.isSuccess ? emptyLabel : unavailableLabel}</option>
      {members.map((member) => (
        <option key={member.id} value={String(member.id)}>
          {member.full_name}
        </option>
      ))}
    </Select>
  );
}
