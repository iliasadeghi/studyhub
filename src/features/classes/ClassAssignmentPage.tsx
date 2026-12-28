import { useParams } from 'react-router-dom';
import { AssignmentView } from '@/features/tasks/AssignmentPage';
import { useClassContext } from './classContext';

/** An assignment, opened inside its class. */
export default function ClassAssignmentPage() {
  const { taskId } = useParams();
  const { cls, tasks } = useClassContext();
  return <AssignmentView key={taskId} task={tasks.find((t) => t.id === taskId)} cls={cls} />;
}
