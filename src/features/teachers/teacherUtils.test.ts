import { describe, expect, it } from 'vitest';
import { bookingErrorMessage, upcomingSlots } from './teacherUtils';

// Monday 1 Dec 2025, 08:00 local time
const now = new Date(2025, 11, 1, 8, 0);
const teacher = {
  officeHours: [{ id: 'oh1', day: 1, start: '09:00', end: '10:00', location: 'Room 12' }],
};

describe('upcomingSlots', () => {
  it('splits office hours into 15-minute slots', () => {
    const slots = upcomingSlots(teacher, now, 1);
    expect(slots.map((s) => s.start.getHours() * 60 + s.start.getMinutes())).toEqual([
      540, 555, 570, 585,
    ]);
    expect(slots[0].location).toBe('Room 12');
  });

  it('leaves out slots that are already booked', () => {
    const taken = new Set([new Date(2025, 11, 1, 9, 15).getTime()]);
    const slots = upcomingSlots(teacher, now, 1, taken);
    expect(slots).toHaveLength(3);
    expect(slots.some((s) => s.start.getTime() === new Date(2025, 11, 1, 9, 15).getTime())).toBe(
      false,
    );
  });

  it('skips slots in the past and repeats weekly', () => {
    const late = new Date(2025, 11, 1, 9, 20);
    const slots = upcomingSlots(teacher, late, 8);
    expect(slots[0].start.getHours() * 60 + slots[0].start.getMinutes()).toBe(570);
    expect(slots.filter((s) => s.start.getDate() === 8)).toHaveLength(4);
  });
});

describe('bookingErrorMessage', () => {
  it('explains a slot someone else just booked', () => {
    expect(
      bookingErrorMessage('duplicate key value violates unique constraint "bookings_one_per_slot"'),
    ).toBe('That slot was just taken. Pick another time.');
  });

  it('passes other messages through', () => {
    expect(bookingErrorMessage('Network error')).toBe('Network error');
  });
});
