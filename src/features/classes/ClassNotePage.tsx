import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, BookOpenText } from 'lucide-react';
import { useProfile } from '@/stores/authStore';
import { useClassStore } from '@/stores/classStore';
import { useNoteStore } from '@/stores/noteStore';
import { EmptyState } from '@/components/ui/Misc';
import { NoteEditor } from '@/features/notes/NoteEditor';
import { NoteReader } from '@/features/notes/NoteReader';
import { useClassContext } from './classContext';

/** A note, read or edited without leaving its class. */
export default function ClassNotePage() {
  const { noteId } = useParams();
  const [params] = useSearchParams();
  const { cls } = useClassContext();
  const note = useNoteStore((s) => s.notes.find((n) => n.id === noteId));
  const classes = useClassStore((s) => s.classes);
  const me = useProfile();
  const editing = params.get('edit') === '1' && note?.authorId === me.id;
  return (
    <>
      <Link
        to={`/classes/${cls.id}?tab=notes`}
        className="mb-4 inline-flex items-center gap-1.5 rounded-sm text-sm font-semibold text-muted hover:text-fg"
        data-print-hide
      >
        <ArrowLeft className="h-4 w-4" aria-hidden /> All {cls.name} notes
      </Link>
      {!note ? (
        <EmptyState
          icon={<BookOpenText className="h-8 w-8" />}
          title="Note not found"
          description="It may have been deleted."
        />
      ) : editing ? (
        <NoteEditor key={note.id} note={note} classes={classes} inClass />
      ) : (
        <NoteReader key={note.id} note={note} cls={cls} inClass />
      )}
    </>
  );
}
