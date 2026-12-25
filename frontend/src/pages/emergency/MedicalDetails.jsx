const NOTE_ROWS = [
  { field: 'allergies', label: 'Allergies' },
  { field: 'medications', label: 'Medications' },
  { field: 'medical_conditions', label: 'Conditions' },
];

/** Allergies, medications and conditions of a saved profile; shared by your own card and the family cards. */
export default function MedicalDetails({ profile }) {
  return (
    <div className="detail-grid detail-grid--single">
      {NOTE_ROWS.map(({ field, label }) => (
        <div key={field}>
          <div className="detail-label">{label}</div>
          <div className="detail-value detail-value--wrap">
            {profile[field] || <span className="muted-text">None listed</span>}
          </div>
        </div>
      ))}
    </div>
  );
}
