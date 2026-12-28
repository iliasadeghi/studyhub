import { useOutletContext } from 'react-router-dom';
import type { ClassItem, Contact, Note, Task } from '@/types';

export interface ClassContext {
  cls: ClassItem;
  tasks: Task[];
  notes: Note[];
  roster: Contact[];
}

/** The class a page belongs to. Only for pages inside ClassLayout. */
export const useClassContext = () => useOutletContext<ClassContext>();
