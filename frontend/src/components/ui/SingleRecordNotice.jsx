import { ArrowRightIcon, InfoIcon } from '../Icons';
import Alert from './Alert';
import Button from './Button';

/** Shown while a list is narrowed to the one record a link from another page pointed at. */
export default function SingleRecordNotice({ noun, onShowAll }) {
  return (
    <Alert variant="info">
      <span className="single-record-notice">
        <span className="single-record-notice-text">
          <InfoIcon className="single-record-notice-icon" size={16} />
          Showing the {noun} you opened from a link.
        </span>
        <Button variant="text" endIcon={ArrowRightIcon} onClick={onShowAll}>
          Show all {noun}s
        </Button>
      </span>
    </Alert>
  );
}
