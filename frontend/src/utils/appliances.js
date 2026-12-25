import { MAINTENANCE_STATUS, MAINTENANCE_TYPES } from '../constants/appliances';
import { todayInputValue } from './date';

function toText(value) {
  return value === null || value === undefined ? '' : String(value);
}

/** Form fields hold strings, so empty API values become ''; a new appliance starts blank. */
export function toApplianceForm(appliance) {
  return {
    name: toText(appliance?.name),
    brand_model: toText(appliance?.brand_model),
    serial_number: toText(appliance?.serial_number),
    purchase_date: toText(appliance?.purchase_date),
    warranty_end_date: toText(appliance?.warranty_end_date),
    amc_start_date: toText(appliance?.amc_start_date),
    amc_end_date: toText(appliance?.amc_end_date),
    notes: toText(appliance?.notes),
  };
}

export function toAppliancePayload(form) {
  return {
    name: form.name.trim(),
    brand_model: form.brand_model.trim(),
    serial_number: form.serial_number.trim(),
    purchase_date: form.purchase_date || null,
    warranty_end_date: form.warranty_end_date || null,
    amc_start_date: form.amc_start_date || null,
    amc_end_date: form.amc_end_date || null,
    notes: form.notes.trim(),
  };
}

/** The API's checks that need no lookup, shown before a round trip; '' when the form is valid. */
export function validateApplianceForm(form) {
  if (!form.name.trim()) return 'Enter the appliance name.';
  if (form.purchase_date && form.warranty_end_date && form.warranty_end_date <= form.purchase_date) {
    return 'The warranty end date must be after the purchase date.';
  }
  if (form.amc_start_date && !form.amc_end_date) return 'Enter the AMC end date as well.';
  if (form.amc_start_date && form.amc_end_date <= form.amc_start_date) {
    return 'The AMC end date must be after its start date.';
  }
  return '';
}

/** Provider, phone, cost and notes: planned when scheduling, actual when a visit is done. */
function toVisitDetails(record) {
  return {
    service_provider: toText(record?.service_provider),
    contact_number: toText(record?.contact_number),
    cost: toText(record?.cost),
    notes: toText(record?.notes),
  };
}

function toVisitPayload(form) {
  return {
    service_provider: form.service_provider.trim(),
    contact_number: form.contact_number.trim(),
    cost: form.cost === '' ? null : form.cost,
    notes: form.notes.trim(),
  };
}

/**
 * One date field: when it is planned for a Scheduled visit, when it was done for a Completed one.
 * A new record starts Scheduled; the person can switch it to a visit that already happened.
 */
export function toMaintenanceForm(record) {
  const status = record?.status ?? MAINTENANCE_STATUS.scheduled;
  const isCompleted = status === MAINTENANCE_STATUS.completed;
  return {
    status,
    maintenance_type: record?.maintenance_type ?? MAINTENANCE_TYPES[0],
    date: toText(isCompleted ? record?.completion_date : record?.maintenance_date),
    ...toVisitDetails(record),
  };
}

export function toMaintenancePayload(form, record) {
  const isCompleted = form.status === MAINTENANCE_STATUS.completed;
  return {
    status: form.status,
    maintenance_type: form.maintenance_type,
    // A logged visit was planned for the day it happened; an edited one keeps its planned date.
    maintenance_date: isCompleted ? (record?.maintenance_date ?? form.date) : form.date,
    completion_date: isCompleted ? form.date : null,
    ...toVisitPayload(form),
  };
}

export function validateMaintenanceForm(form) {
  const isCompleted = form.status === MAINTENANCE_STATUS.completed;
  if (!form.date) return isCompleted ? 'Enter the date it was done.' : 'Enter the scheduled date.';
  if (isCompleted && form.date > todayInputValue()) return 'The date it was done cannot be in the future.';
  if (form.cost !== '' && Number(form.cost) < 0) return 'The cost cannot be negative.';
  return '';
}

/** Completing starts from what was planned, so only what changed needs typing. */
export function toCompletionForm(record) {
  return { completion_date: todayInputValue(), ...toVisitDetails(record) };
}

export function toCompletionPayload(form) {
  return { completion_date: form.completion_date, ...toVisitPayload(form) };
}

export function validateCompletionForm(form) {
  if (!form.completion_date) return 'Enter the date it was done.';
  if (form.cost !== '' && Number(form.cost) < 0) return 'The cost cannot be negative.';
  return '';
}
