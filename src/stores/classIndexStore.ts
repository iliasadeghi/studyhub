import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { STORE_VERSION, storageKey } from './persist';

interface ClassIndexState {
  /** The contents list next to a class is showing (kept on this device) */
  open: boolean;
  /** Sections folded shut, as "classId/section" (until the page is reloaded) */
  closed: string[];
  setOpen: (open: boolean) => void;
  toggleSection: (key: string) => void;
  /** Fold exactly these sections of a class shut */
  setClosed: (classId: string, sectionIds: string[]) => void;
}

export const useClassIndexStore = create<ClassIndexState>()(
  persist(
    (set) => ({
      open: true,
      closed: [],
      setOpen: (open) => set({ open }),
      toggleSection: (key) =>
        set((s) => ({
          closed: s.closed.includes(key) ? s.closed.filter((k) => k !== key) : [...s.closed, key],
        })),
      setClosed: (classId, ids) =>
        set((s) => ({
          closed: [
            ...s.closed.filter((k) => !k.startsWith(`${classId}/`)),
            ...ids.map((id) => `${classId}/${id}`),
          ],
        })),
    }),
    {
      name: storageKey('class-index'),
      version: STORE_VERSION,
      partialize: ({ open }) => ({ open }),
    },
  ),
);
