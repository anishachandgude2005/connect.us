import Alert from './Alert';
import Button from './Button';

/** Shown while a list is narrowed to the one record a link from another page pointed at. */
export default function SingleRecordNotice({ noun, onShowAll }) {
  return (
    <Alert variant="info">
      <span className="single-record-notice">
        Showing the {noun} you opened from a link.
        <Button variant="link" onClick={onShowAll}>
          Show all {noun}s
        </Button>
      </span>
    </Alert>
  );
}
