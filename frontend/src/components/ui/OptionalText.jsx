/** A table or detail value that may be blank; blanks show a muted dash so the column stays readable. */
export default function OptionalText({ children }) {
  return children || <span className="muted-text">—</span>;
}
