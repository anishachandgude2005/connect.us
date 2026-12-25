import { useFamilyOverview } from '../../hooks/useFamily';

/**
 * Family members as owner options; shares the cached family overview with the members page.
 * While members load or if they fail, only the empty choice is offered, so a form can still be saved.
 */
export default function OwnerSelect({ id, value, onChange, emptyLabel, className = 'form-select', ...rest }) {
  const overview = useFamilyOverview();
  const members = overview.data?.members ?? [];
  const unavailableLabel = overview.isError ? 'Could not load members' : 'Loading members…';

  return (
    <select
      id={id}
      className={className}
      value={value}
      onChange={onChange}
      disabled={!overview.isSuccess}
      {...rest}
    >
      <option value="">{overview.isSuccess ? emptyLabel : unavailableLabel}</option>
      {members.map((member) => (
        <option key={member.id} value={String(member.id)}>
          {member.full_name}
        </option>
      ))}
    </select>
  );
}
