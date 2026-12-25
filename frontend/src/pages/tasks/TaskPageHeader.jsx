import { CheckSquareIcon, PlusIcon } from '../../components/Icons';
import { TasksIllustration } from '../../components/Illustrations';
import Button from '../../components/ui/Button';
import ModuleBanner from '../../components/ui/ModuleBanner';

export default function TaskPageHeader({ isAdmin, onAddTask }) {
  return (
    <ModuleBanner
      icon={CheckSquareIcon}
      eyebrow="TASKS"
      title="Family tasks"
      description={
        isAdmin
          ? 'Hand out chores and errands, and see what everyone has on. Renewals and maintenance visits add their own tasks.'
          : 'Your chores and errands, and the ones you added. Renewals and maintenance visits add their own tasks.'
      }
      actions={
        <Button startIcon={PlusIcon} onClick={onAddTask}>
          New task
        </Button>
      }
      illustration={TasksIllustration}
    />
  );
}
