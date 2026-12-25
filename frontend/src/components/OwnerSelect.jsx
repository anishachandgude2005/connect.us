import { useFamilyOverview } from '../hooks/useFamily';
import Select from './ui/Select';

/**
 * Family members as owner options; shares the cached family overview with the members page.
 * While members load or if they fail, only the empty choice is offered, so a form can still be saved.
 * Takes every Select prop (label, required, size…); `emptyLabel` names the empty choice.
 */
export default function OwnerSelect({ emptyLabel, ...selectProps }) {
  const overview = useFamilyOverview();
  const members = overview.data?.members ?? [];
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
