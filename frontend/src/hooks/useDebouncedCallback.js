import { useEffect, useRef } from 'react';

/** Delays `callback` until calls stop for `delay` ms; a pending call is dropped on unmount. */
export function useDebouncedCallback(callback, delay) {
  const timeoutRef = useRef(null);

  useEffect(() => () => clearTimeout(timeoutRef.current), []);

  return (...args) => {
    clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => callback(...args), delay);
  };
}
