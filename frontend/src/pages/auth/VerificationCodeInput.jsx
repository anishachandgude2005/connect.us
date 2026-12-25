import { useRef, useState } from 'react';
import { VERIFICATION_CODE_LENGTH } from '../../constants/ui';

const EMPTY_DIGITS = Array(VERIFICATION_CODE_LENGTH).fill('');

/** One box per digit of an emailed code; pasting the whole code fills every box. `onChange` receives the code. */
export default function VerificationCodeInput({ id, onChange }) {
  const [digits, setDigits] = useState(EMPTY_DIGITS);
  const inputRefs = useRef([]);
  const labelId = `${id}-label`;

  function updateDigits(nextDigits) {
    setDigits(nextDigits);
    onChange(nextDigits.join(''));
  }

  function focusDigit(index) {
    inputRefs.current[Math.min(index, VERIFICATION_CODE_LENGTH - 1)]?.focus();
  }

  function handleDigitChange(index, value) {
    const clean = value.replace(/\D/g, '');
    if (clean.length > 1) {
      const pasted = clean.slice(0, VERIFICATION_CODE_LENGTH).split('');
      updateDigits([...pasted, ...EMPTY_DIGITS].slice(0, VERIFICATION_CODE_LENGTH));
      focusDigit(pasted.length);
      return;
    }
    updateDigits(digits.map((digit, position) => (position === index ? clean : digit)));
    if (clean) focusDigit(index + 1);
  }

  function handleKeyDown(index, event) {
    if (event.key === 'Backspace' && !digits[index] && index > 0) focusDigit(index - 1);
  }

  return (
    <>
      <span className="form-label" id={labelId}>
        Verification code
      </span>
      <div className="otp-row verify-email-otp-row" role="group" aria-labelledby={labelId}>
        {digits.map((digit, index) => (
          <input
            key={index}
            ref={(element) => {
              inputRefs.current[index] = element;
            }}
            type="text"
            inputMode="numeric"
            autoComplete={index === 0 ? 'one-time-code' : 'off'}
            maxLength={VERIFICATION_CODE_LENGTH}
            className="otp-box verify-email-otp-box"
            aria-label={`Digit ${index + 1}`}
            value={digit}
            onChange={(event) => handleDigitChange(index, event.target.value)}
            onKeyDown={(event) => handleKeyDown(index, event)}
          />
        ))}
      </div>
    </>
  );
}
