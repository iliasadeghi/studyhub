import { Link } from 'react-router-dom';
import { formatDistanceToNowStrict } from 'date-fns';
import type { ClassItem } from '@/types';
import { useNoteStore } from '@/stores/noteStore';
import { useTeacherStore } from '@/stores/teacherStore';
import { CardHeader } from '@/components/ui/Card';
import { Avatar } from '@/components/ui/Misc';

const more = 'text-sm font-semibold text-accent-text hover:underline';
const ago = (iso: string) => formatDistanceToNowStrict(new Date(iso), { addSuffix: true });

export function RecentNotesCard({ classMap }: { classMap: Record<string, ClassItem> }) {
  const notes = useNoteStore((s) => s.notes);
  const lastViewed = useNoteStore((s) => s.lastViewed);
  const recent = notes
    .filter((n) => lastViewed[n.id])
    .sort((a, b) => lastViewed[b.id].localeCompare(lastViewed[a.id]))
    .slice(0, 3);
  if (recent.length === 0) return null;

  return (
    <section>
      <CardHeader
        title="Notes you opened"
        action={
          <Link to="/notes" className={more}>
            All notes
          </Link>
        }
      />
      <ul className="space-y-3">
        {recent.map((n) => (
          <li key={n.id}>
            <Link to={`/notes/${n.id}`} className="group block rounded-sm">
              <span className="block truncate font-medium group-hover:underline">{n.title}</span>
              <span className="block truncate text-sm text-muted">
                {classMap[n.classId]?.name ?? 'Unsorted'}, {ago(lastViewed[n.id])}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function RecentMessagesCard() {
  const messages = useTeacherStore((s) => s.messages);
  const people = useTeacherStore((s) => s.teachers);
  const latest = people
    .map((person) => {
      const thread = messages.filter((m) => m.contactId === person.id);
      return {
        person,
        last: thread[thread.length - 1],
        unread: thread.filter((m) => !m.mine && !m.read).length,
      };
    })
    .filter((x) => x.last)
    .sort((a, b) => b.last.sentAt.localeCompare(a.last.sentAt))
    .slice(0, 3);

  return (
    <section>
      <CardHeader
        title="Messages"
        action={
          <Link to="/messages" className={more}>
            All messages
          </Link>
        }
      />
      {latest.length === 0 ? (
        <p className="text-muted">No messages yet.</p>
      ) : (
        <ul className="space-y-1">
          {latest.map(({ person, last, unread }) => (
            <li key={person.id}>
              <Link
                to={`/messages/${person.id}`}
                className="-mx-2 flex items-center gap-3 rounded-md px-2 py-2 hover:bg-surface-2"
              >
                <Avatar name={person.name} color={person.avatarColor} size="sm" />
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="truncate font-medium">{person.name}</span>
                    <span className="shrink-0 text-sm text-muted">{ago(last.sentAt)}</span>
                  </span>
                  <span className="block truncate text-sm text-muted">
                    {last.mine ? 'You: ' : ''}
                    {last.body}
                  </span>
                </span>
                {unread > 0 && (
                  <span className="grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1.5 text-xs font-semibold text-accent-fg">
                    {unread}
                    <span className="sr-only"> unread</span>
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
