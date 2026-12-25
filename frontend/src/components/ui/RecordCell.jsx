/** A table's leading cell: an icon tile or avatar (`media`) beside the record's title and details. */
export default function RecordCell({ media, children }) {
  return (
    <div className="record-cell">
      {media}
      <div className="record-cell-text">{children}</div>
    </div>
  );
}
