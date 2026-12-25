import Input from './Input';

/** A password Input with a Show / Hide toggle. `shown` is controlled so a confirm field can follow the same toggle. */
export default function PasswordInput({ shown, onToggleShown, ...inputProps }) {
  return (
    <Input
      type={shown ? 'text' : 'password'}
      endAdornment={
        <button type="button" className="password-toggle" onClick={onToggleShown}>
          {shown ? 'Hide' : 'Show'}
        </button>
      }
      {...inputProps}
    />
  );
}
