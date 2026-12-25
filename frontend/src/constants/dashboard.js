import { APPLIANCE_FILTERS, APPLIANCE_SERVICE_DUE } from './appliances';
import { CALENDAR_ITEM_TYPE } from './calendar';
import { DOCUMENT_FILTERS } from './documents';
import { EXPIRY_STATUS } from './expiry';
import { PURCHASE_FILTERS, PURCHASE_STATUS } from './purchases';
import { ROUTES, applianceDetailPath, documentPath, listPath, purchasePath, taskPath } from './routes';
import { TASK_FILTERS, TASK_STATUS_OPEN, TASK_STATUS_OVERDUE } from './tasks';

// Mirror DASHBOARD_UPCOMING_DAYS and DASHBOARD_ACTIVITY_LIMIT in backend/config/constants.py.
export const DASHBOARD_UPCOMING_DAYS = 30;
export const DASHBOARD_ACTIVITY_LIMIT = 20;
// Recent activity items shown before "View all".
export const ACTIVITY_PREVIEW_COUNT = 6;

/** Each count's card opens the list filtered to exactly what it counts (keys as the API sends them). */
export const DASHBOARD_STAT_PATH = {
  members: ROUTES.members,
  documents_expiring: listPath(ROUTES.documents, { [DOCUMENT_FILTERS.expiryStatus]: EXPIRY_STATUS.expiringSoon }),
  open_tasks: listPath(ROUTES.tasks, { [TASK_FILTERS.status]: TASK_STATUS_OPEN }),
  overdue_tasks: listPath(ROUTES.tasks, { [TASK_FILTERS.status]: TASK_STATUS_OVERDUE }),
  appliances_service_due: listPath(ROUTES.appliances, { [APPLIANCE_FILTERS.service]: APPLIANCE_SERVICE_DUE }),
  pending_purchases: listPath(ROUTES.purchases, { [PURCHASE_FILTERS.status]: PURCHASE_STATUS.pending }),
};

// Mirrors the activity types in backend/models/dashboard_model.py: the calendar's item types, plus purchases.
export const ACTIVITY_TYPE = {
  ...CALENDAR_ITEM_TYPE,
  purchase: 'purchase',
};

/** Where an activity item leads; for appliance and maintenance items reference_id is the appliance. */
export const ACTIVITY_PATH = {
  [ACTIVITY_TYPE.task]: taskPath,
  [ACTIVITY_TYPE.document]: documentPath,
  [ACTIVITY_TYPE.purchase]: purchasePath,
  [ACTIVITY_TYPE.event]: () => ROUTES.calendar,
  [ACTIVITY_TYPE.appliance]: applianceDetailPath,
  [ACTIVITY_TYPE.maintenance]: applianceDetailPath,
};
