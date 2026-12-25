const BUTTON_CLASS = {
  dark: 'btn-dark',
  secondary: 'btn-secondary',
  danger: 'btn-danger-soft',
  darkFull: 'btn-dark-full',
  softFull: 'btn-soft-full',
  link: 'text-link',
};

export default function Button({
  variant = 'dark',
  loading = false,
  disabled = false,
  type = 'button',
  className = '',
  children,
  ...rest
}) {
  return (
    <button
      type={type}
      className={`${BUTTON_CLASS[variant]} ${className}`.trim()}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading && <span className="spinner" aria-hidden="true" />}
      {children}
    </button>
  );
}
