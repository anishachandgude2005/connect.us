import { useState } from 'react';
import OwnerSelect from '../../components/OwnerSelect';
import Alert from '../../components/ui/Alert';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import { EVENT_LOCATION_MAX_LENGTH, EVENT_TITLE_MAX_LENGTH, EVENT_TYPES } from '../../constants/calendar';
import { NOTES_MAX_LENGTH } from '../../constants/ui';
import { useCreateEvent, useUpdateEvent } from '../../hooks/useCalendar';
import { toEventForm, toEventPayload, validateEventForm } from '../../utils/calendar';

/** Adds an event on `defaultDate` when `event` is null, otherwise edits it. Admins only. */
export default function EventFormModal({ event, defaultDate, onClose }) {
  const createEvent = useCreateEvent();
  const updateEvent = useUpdateEvent();
  const saveEvent = event ? updateEvent : createEvent;
  const [form, setForm] = useState(() => toEventForm(event, defaultDate));
  const [formError, setFormError] = useState('');

  function updateField(field) {
    return (changeEvent) => {
      const { type, checked, value } = changeEvent.target;
      setFormError('');
      setForm((current) => ({ ...current, [field]: type === 'checkbox' ? checked : value }));
    };
  }

  function handleSubmit(submitEvent) {
    submitEvent.preventDefault();
    const error = validateEventForm(form);
    setFormError(error);
    if (error) {
      saveEvent.reset();
      return;
    }
    const details = toEventPayload(form);
    saveEvent.mutate(event ? { id: event.id, ...details } : details, { onSuccess: onClose });
  }

  return (
    <Modal title={event ? 'Edit event' : 'New event'} onClose={onClose} busy={saveEvent.isPending}>
      <form onSubmit={handleSubmit} noValidate>
        <fieldset className="setup-fieldset" disabled={saveEvent.isPending}>
          <div className="form-group">
            <label className="form-label" htmlFor="event-title">
              Event
            </label>
            <input
              id="event-title"
              type="text"
              className="form-input"
              placeholder="e.g. Grandma's birthday"
              maxLength={EVENT_TITLE_MAX_LENGTH}
              value={form.title}
              onChange={updateField('title')}
            />
          </div>
          <div className="form-grid-2">
            <div className="form-group">
              <label className="form-label" htmlFor="event-type">
                Type
              </label>
              <select id="event-type" className="form-select" value={form.event_type} onChange={updateField('event_type')}>
                {EVENT_TYPES.map((eventType) => (
                  <option key={eventType} value={eventType}>
                    {eventType}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="event-related-user">
                For <span className="muted-text">(optional)</span>
              </label>
              <OwnerSelect
                id="event-related-user"
                value={form.related_user_id}
                onChange={updateField('related_user_id')}
                emptyLabel="The whole family"
              />
            </div>
          </div>
          <div className="form-grid-2">
            <div className="form-group">
              <label className="form-label" htmlFor="event-date">
                Date
              </label>
              <input
                id="event-date"
                type="date"
                className="form-input"
                value={form.event_date}
                onChange={updateField('event_date')}
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="event-time">
                Time <span className="muted-text">(optional)</span>
              </label>
              <input
                id="event-time"
                type="time"
                className="form-input"
                value={form.event_time}
                onChange={updateField('event_time')}
              />
            </div>
          </div>
          <div className="form-group">
            <label className="checkbox-label">
              <input type="checkbox" checked={form.is_recurring_yearly} onChange={updateField('is_recurring_yearly')} />
              Repeat every year
            </label>
            <p className="field-hint">For birthdays and anniversaries. It shows on this date each year from now on.</p>
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="event-location">
              Where <span className="muted-text">(optional)</span>
            </label>
            <input
              id="event-location"
              type="text"
              className="form-input"
              placeholder="e.g. At home"
              maxLength={EVENT_LOCATION_MAX_LENGTH}
              value={form.location}
              onChange={updateField('location')}
            />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="event-description">
              Notes <span className="muted-text">(optional)</span>
            </label>
            <textarea
              id="event-description"
              rows={2}
              className="form-textarea"
              maxLength={NOTES_MAX_LENGTH}
              value={form.description}
              onChange={updateField('description')}
            />
          </div>
        </fieldset>

        <Alert>{formError || saveEvent.error?.message}</Alert>

        <div className="modal-footer">
          <Button variant="secondary" onClick={onClose} disabled={saveEvent.isPending}>
            Cancel
          </Button>
          <Button type="submit" loading={saveEvent.isPending}>
            {event ? 'Save changes' : 'Add event'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
