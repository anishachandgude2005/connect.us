/** The asterisk after a required field's label; the field itself carries `required` for screen readers. */
export default function RequiredMark() {
  return (
    <span className="required-mark" aria-hidden="true">
      *
    </span>
  );
}
