import { AlertCircleIcon, CheckSquareIcon, CircleCheckIcon, ClockIcon } from '../../components/Icons';
import StatCards from '../../components/ui/StatCards';
import { TASK_STATUS, TASK_STATUS_BADGE_VARIANT, TASK_STATUS_OVERDUE } from '../../constants/tasks';

// The counts cover every task the viewer can see and ignore the table's search and filters. Each task
// counts once, so the cards add up: an open task past its due date is Overdue, not To do or In progress.
// Each card's key is also the status filter it applies, and its tone matches that status's badge.
const SUMMARY_CARDS = [
  { key: TASK_STATUS.pending, label: 'To do', icon: CheckSquareIcon, tone: TASK_STATUS_BADGE_VARIANT[TASK_STATUS.pending] },
  {
    key: TASK_STATUS.inProgress,
    label: 'In progress',
    icon: ClockIcon,
    tone: TASK_STATUS_BADGE_VARIANT[TASK_STATUS.inProgress],
  },
  { key: TASK_STATUS_OVERDUE, label: 'Overdue', icon: AlertCircleIcon, tone: 'danger' },
  {
    key: TASK_STATUS.completed,
    label: 'Completed',
    icon: CircleCheckIcon,
    tone: TASK_STATUS_BADGE_VARIANT[TASK_STATUS.completed],
  },
];

/** Choosing a card filters the list to its status; choosing it again shows every status. */
export default function TaskSummaryCards({ summary, isLoading, activeStatus, onSelectStatus }) {
  return (
    <StatCards
      label="Show tasks by status"
      cards={SUMMARY_CARDS}
      values={summary}
      isLoading={isLoading}
      activeKey={activeStatus}
      onSelect={(status) => onSelectStatus(status === activeStatus ? '' : status)}
    />
  );
}
