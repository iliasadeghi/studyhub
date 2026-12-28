import { format } from 'date-fns';
import { useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { useTaskStore } from '@/stores/taskStore';
import { useClassMap, useClassStore } from '@/stores/classStore';
import { useSettingsStore } from '@/stores/settingsStore';
import { useUIStore } from '@/stores/uiStore';
import { useProfile } from '@/stores/authStore';
import { useNow } from '@/hooks/useNow';
import { formatDue, greeting, isOverdue } from '@/utils/dates';
import { formatMinutes, pluralize } from '@/utils/format';
import { computePriority, rankTasks } from '@/utils/priority';
import { centerOf } from '@/utils/themeTransition';
import { useOpenTask } from '@/features/tasks/useOpenTask';
import { useTaskActions } from '@/features/tasks/useTaskActions';
import { Button } from '@/components/ui/Button';
import { PageHeader } from '@/components/ui/Misc';
import { NextStep } from './NextStep';
import { Agenda } from './Agenda';
import { ProgressCard } from './ProgressCard';
import { WorkloadCard } from './WorkloadCard';
import { RecentMessagesCard, RecentNotesCard } from './RecentCards';
import { TeacherDashboard } from './TeacherDashboard';

export default function DashboardPage() {
  const role = useProfile().role;
  return role === 'teacher' ? <TeacherDashboard /> : <StudentDashboard />;
}

function StudentDashboard() {
  const tasks = useTaskStore((s) => s.tasks);
  const classes = useClassStore((s) => s.classes);
  const classMap = useClassMap();
  const name = useProfile().fullName.split(' ')[0];
  const weekStartsOn = useSettingsStore((s) => s.weekStartsOn);
  const openTaskForm = useUIStore((s) => s.openTaskForm);
  const openTask = useOpenTask();
  const { toggleComplete } = useTaskActions();
  const navigate = useNavigate();
  const now = useNow();

  const ranked = rankTasks(tasks, now);
  const next = ranked[0];
  const overdue = ranked.filter((t) => isOverdue(t, now)).length;
  const step = next?.subtasks.find((s) => !s.done);

  return (
    <>
      <PageHeader
        title={name ? `${greeting(now)}, ${name}` : greeting(now)}
        description={
          <>
            {format(now, 'EEEE, MMMM d')}.{' '}
            {next && (
              <>
                {pluralize(ranked.length, 'open task')}
                {overdue > 0 && (
                  <span className="font-semibold text-danger-text">, {overdue} overdue</span>
                )}
                . Start with this one.
              </>
            )}
          </>
        }
      />
      {next ? (
        <NextStep
          cls={next.classId ? classMap[next.classId] : undefined}
          title={next.title}
          text={`First because: ${computePriority(next, now).reasons.join(', ').toLowerCase()}.`}
          facts={[
            { label: 'Due', value: formatDue(next.dueAt, now) },
            { label: 'Takes about', value: formatMinutes(next.estimatedMinutes) },
            ...(next.classId && classMap[next.classId]
              ? [{ label: 'Class', value: classMap[next.classId].name }]
              : []),
            ...(step
              ? [
                  {
                    label: `Step ${next.subtasks.indexOf(step) + 1} of ${next.subtasks.length}`,
                    value: step.title,
                  },
                ]
              : []),
          ]}
          actions={
            next.assignmentId ? (
              <Button size="lg" onClick={() => openTask(next)}>
                Hand in work
              </Button>
            ) : (
              <>
                <Button size="lg" onClick={(e) => toggleComplete(next, centerOf(e.currentTarget))}>
                  Mark as done
                </Button>
                <Button size="lg" variant="secondary" onClick={() => openTask(next)}>
                  Open task
                </Button>
              </>
            )
          }
        />
      ) : (
        <NextStep
          title="Nothing to do right now"
          text={
            classes.length
              ? 'New tasks from your teachers show up here.'
              : 'Join a class with the code from your teacher, or add a task of your own.'
          }
          actions={
            <>
              {classes.length === 0 && (
                <Button size="lg" onClick={() => navigate('/classes')}>
                  Join a class
                </Button>
              )}
              <Button
                size="lg"
                variant="secondary"
                leftIcon={<Plus className="h-4 w-4" />}
                onClick={() => openTaskForm()}
              >
                Add a task
              </Button>
            </>
          }
        />
      )}

      <div className="mt-10 grid grid-cols-1 gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,3fr)]">
        {next && (
          <Agenda
            tasks={ranked.slice(1)}
            openCount={ranked.length}
            classMap={classMap}
            now={now}
            weekStartsOn={weekStartsOn}
          />
        )}
        <div className={next ? 'space-y-10' : 'space-y-10 lg:col-start-1'}>
          <ProgressCard tasks={tasks} now={now} weekStartsOn={weekStartsOn} />
          <WorkloadCard tasks={tasks} classes={classes} />
          <RecentMessagesCard />
          <RecentNotesCard classMap={classMap} />
        </div>
      </div>
    </>
  );
}
