import { useState } from 'react';
import OwnerSelect from '../../components/OwnerSelect';
import Alert from '../../components/ui/Alert';
import Checkbox from '../../components/ui/Checkbox';
import FormActions from '../../components/ui/FormActions';
import Input from '../../components/ui/Input';
import Modal from '../../components/ui/Modal';
import Select from '../../components/ui/Select';
import Textarea from '../../components/ui/Textarea';
import { EVENT_LOCATION_MAX_LENGTH, EVENT_TITLE_MAX_LENGTH, EVENT_TYPES } from '../../constants/calendar';
import { NOTES_MAX_LENGTH } from '../../constants/ui';
import { useFormFields } from '../../hooks/useFormFields';
import { useCreateEvent, useUpdateEvent } from '../../hooks/useCalendar';
import { toEventForm, toEventPayload, validateEventForm } from '../../utils/calendar';

/** Adds an event on `defaultDate` when `event` is null, otherwise edits it. Admins only. */
export default function EventFormModal({ event, defaultDate, onClose }) {
  const createEvent = useCreateEvent();
  const updateEvent = useUpdateEvent();
  const saveEvent = event ? updateEvent : createEvent;
  const [formError, setFormError] = useState('');
  const { form, updateField } = useFormFields(() => toEventForm(event, defaultDate), () => setFormError(''));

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
          <Input
            id="event-title"
            label="Event"
            type="text"
            placeholder="e.g. Grandma's birthday"
            maxLength={EVENT_TITLE_MAX_LENGTH}
            value={form.title}
            onChange={updateField('title')}
          />
          <div className="form-grid-2">
            <Select
              id="event-type"
              label="Type"
              options={EVENT_TYPES}
              value={form.event_type}
              onChange={updateField('event_type')}
            />
            <OwnerSelect
              id="event-related-user"
              label="For"
              optional
              value={form.related_user_id}
              onChange={updateField('related_user_id')}
              emptyLabel="The whole family"
            />
          </div>
          <div className="form-grid-2">
            <Input
              id="event-date"
              label="Date"
              type="date"
              value={form.event_date}
              onChange={updateField('event_date')}
            />
            <Input
              id="event-time"
              label="Time"
              optional
              type="time"
              value={form.event_time}
              onChange={updateField('event_time')}
            />
          </div>
          <Checkbox
            label="Repeat every year"
            hint="For birthdays and anniversaries. It shows on this date each year from now on."
            checked={form.is_recurring_yearly}
            onChange={updateField('is_recurring_yearly')}
          />
          <Input
            id="event-location"
            label="Where"
            optional
            type="text"
            placeholder="e.g. At home"
            maxLength={EVENT_LOCATION_MAX_LENGTH}
            value={form.location}
            onChange={updateField('location')}
          />
          <Textarea
            id="event-description"
            label="Notes"
            optional
            rows={2}
            maxLength={NOTES_MAX_LENGTH}
            value={form.description}
            onChange={updateField('description')}
          />
        </fieldset>

        <Alert>{formError || saveEvent.error?.message}</Alert>

        <FormActions
          onCancel={onClose}
          submitLabel={event ? 'Save changes' : 'Add event'}
          loading={saveEvent.isPending}
        />
      </form>
    </Modal>
  );
}
