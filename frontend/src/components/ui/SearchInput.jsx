import { useState } from 'react';
import { SEARCH_DEBOUNCE_MS } from '../../constants/ui';
import { useDebouncedCallback } from '../../hooks/useDebouncedCallback';
import { SearchIcon, XIcon } from '../Icons';

/**
 * Keeps its own text so typing stays instant; `onSearch` fires once typing pauses.
 * When `value` changes from outside (browser back/forward, a cleared filter), the text follows it.
 */
export default function SearchInput({ value = '', onSearch, placeholder = 'Search', label = 'Search' }) {
  const [text, setText] = useState(value);
  const [lastValue, setLastValue] = useState(value);
  const debouncedSearch = useDebouncedCallback(onSearch, SEARCH_DEBOUNCE_MS);

  // Adjusting state during render (no effect): React re-renders immediately with the new text.
  // Comparing trimmed text keeps a trailing space the user is still typing after the URL is written.
  if (value !== lastValue) {
    setLastValue(value);
    if (value !== text.trim()) setText(value);
  }

  function handleChange(event) {
    setText(event.target.value);
    debouncedSearch(event.target.value);
  }

  function handleClear() {
    setText('');
    debouncedSearch('');
  }

  return (
    <label className="search-field">
      <span className="visually-hidden">{label}</span>
      <SearchIcon className="search-field-icon" size={15} />
      <input
        type="search"
        className="search-field-input"
        placeholder={placeholder}
        value={text}
        onChange={handleChange}
      />
      {text && (
        <button type="button" className="search-field-clear" onClick={handleClear} aria-label="Clear search">
          <XIcon size={14} />
        </button>
      )}
    </label>
  );
}
