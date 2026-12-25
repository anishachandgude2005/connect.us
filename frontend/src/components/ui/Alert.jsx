const ALERT_CLASS = {
  error: 'alert-box alert-box--error',
  info: 'alert-box alert-box--info',
};

export default function Alert({ variant = 'error', children }) {
  if (!children) return null;
  return (
    <div className={ALERT_CLASS[variant]} role={variant === 'error' ? 'alert' : 'status'}>
      {children}
    </div>
  );
}
