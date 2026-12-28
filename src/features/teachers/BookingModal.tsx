import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { format } from 'date-fns';
import { bookingErrorMessage, upcomingSlots } from './teacherUtils';
import type { ClassItem, Teacher } from '@/types';
import { useEventStore } from '@/stores/eventStore';
import { supabase } from '@/lib/supabase';
import { useUIStore } from '@/stores/uiStore';
import { formatTime12 } from '@/utils/dates';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Field, Input, Select, Textarea } from '@/components/ui/Field';

function BookingForm({
  teacher,
  classItem,
  onDone,
}: {
  teacher: Teacher;
  classItem?: ClassItem;
  onDone: () => void;
}) {
  const bookOfficeHours = useEventStore((s) => s.bookOfficeHours);
  const bookings = useEventStore((s) => s.bookings);
  const pushToast = useUIStore((s) => s.pushToast);
  /** Start times (ms) already booked with this teacher, by anyone. */
  const [othersTaken, setOthersTaken] = useState<number[]>([]);
  useEffect(() => {
    let live = true;
    void supabase.rpc('booked_slots', { teacher: teacher.id }).then(({ data }) => {
      if (live && Array.isArray(data)) setOthersTaken((data as string[]).map((t) => Date.parse(t)));
    });
    return () => {
      live = false;
    };
  }, [teacher.id]);
  const slots = useMemo(() => {
    const taken = new Set(othersTaken);
    for (const b of bookings)
      if (b.teacherId === teacher.id && b.status === 'booked') taken.add(Date.parse(b.start));
    return upcomingSlots(teacher, new Date(), 14, taken);
  }, [teacher, bookings, othersTaken]);
  const days = [...new Set(slots.map((s) => format(s.start, 'yyyy-MM-dd')))];
  const [pickedDay, setDay] = useState('');
  const day = days.includes(pickedDay) ? pickedDay : (days[0] ?? '');
  const daySlots = slots.filter((s) => format(s.start, 'yyyy-MM-dd') === day);
  const [pickedSlot, setSlotKey] = useState('');
  const slotKey = daySlots.some((s) => s.key === pickedSlot)
    ? pickedSlot
    : (daySlots[0]?.key ?? '');
  const [topic, setTopic] = useState('');
  const [notes, setNotes] = useState('');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const slot = slots.find((s) => s.key === slotKey);
    if (!slot || busy) return;
    setBusy(true);
    setError('');
    try {
      await bookOfficeHours({
        teacherId: teacher.id,
        start: slot.start.toISOString(),
        end: new Date(slot.start.getTime() + 15 * 60_000).toISOString(),
        topic:
          [topic.trim(), notes.trim()].filter(Boolean).join(' — ') ||
          (classItem ? `${classItem.name} help` : 'Office hours'),
        location: slot.location,
      });
      pushToast({
        variant: 'success',
        title: 'Time booked',
        description: `${format(slot.start, 'EEE, MMM d')} at ${format(slot.start, 'h:mm a')}. ${teacher.name} can see it on their dashboard.`,
      });
      onDone();
    } catch (err) {
      const raw = err instanceof Error ? err.message : 'Could not book this slot.';
      const message = bookingErrorMessage(raw);
      setError(message);
      // Someone else got there first: drop that slot from the list.
      if (message !== raw && /taken/.test(message))
        setOthersTaken((t) => [...t, slot.start.getTime()]);
    } finally {
      setBusy(false);
    }
  };

  if (slots.length === 0)
    return <p className="text-sm text-muted">No open office-hour slots in the next two weeks.</p>;

  return (
    <form id="booking-form" onSubmit={(e) => void submit(e)} className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Day">
          {(id) => (
            <Select
              id={id}
              value={day}
              onChange={(e) => {
                setDay(e.target.value);
                setSlotKey(
                  slots.find((s) => format(s.start, 'yyyy-MM-dd') === e.target.value)?.key ?? '',
                );
              }}
            >
              {days.map((d) => (
                <option key={d} value={d}>
                  {format(new Date(`${d}T00:00`), 'EEEE, MMM d')}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Time (15 min)">
          {(id) => (
            <Select id={id} value={slotKey} onChange={(e) => setSlotKey(e.target.value)}>
              {daySlots.map((s) => (
                <option key={s.key} value={s.key}>
                  {formatTime12(format(s.start, 'HH:mm'))} · {s.location}
                </option>
              ))}
            </Select>
          )}
        </Field>
      </div>
      <Field label="What do you want to go over?">
        {(id) => (
          <Input
            id={id}
            data-autofocus
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="e.g. Synthetic division practice"
          />
        )}
      </Field>
      <Field label="Notes (optional)">
        {(id) => (
          <Textarea id={id} rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
        )}
      </Field>
      {error && (
        <p role="alert" className="text-sm font-medium text-danger-text">
          {error}
        </p>
      )}
      <p className="text-xs text-muted">
        The booking appears on your calendar and on your teacher's dashboard.
      </p>
    </form>
  );
}

export function BookingModal({
  open,
  onClose,
  teacher,
  classItem,
}: {
  open: boolean;
  onClose: () => void;
  teacher: Teacher;
  classItem?: ClassItem;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Book office hours`}
      description={`with ${teacher.name}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="booking-form">
            Book slot
          </Button>
        </>
      }
    >
      {open && <BookingForm teacher={teacher} classItem={classItem} onDone={onClose} />}
    </Modal>
  );
}
