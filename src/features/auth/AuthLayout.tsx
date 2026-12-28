import { useEffect, type ReactNode } from 'react';
import type { ClassItem } from '@/types';
import { Logo } from '@/layouts/Logo';
import { isSupabaseConfigured } from '@/lib/supabase';
import { useSchoolStore } from '@/stores/schoolStore';
import { subjectVars } from '@/utils/colors';
import { SubjectArt } from '@/features/classes/art/SubjectArt';

/** The app's own class drawings, as a school-poster grid. */
const SUBJECTS: Pick<ClassItem, 'name' | 'subject' | 'color'>[] = [
  { name: 'Chemistry', subject: 'Chemistry', color: 'green' },
  { name: 'Algebra', subject: 'Math', color: 'blue' },
  { name: 'History', subject: 'History', color: 'amber' },
  { name: 'English', subject: 'English', color: 'rose' },
];

export function AuthLayout({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const loadPublic = useSchoolStore((s) => s.loadPublic);
  useEffect(() => {
    if (isSupabaseConfigured) void loadPublic();
  }, [loadPublic]);
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <aside className="hidden bg-surface-2 lg:grid lg:grid-rows-[1fr_auto]">
        <div className="flex flex-col justify-between gap-10 p-12">
          <Logo />
          <p className="max-w-[17ch] text-5xl leading-[1.1] font-bold text-balance">
            See what to do first, hand it in, get your marks.
          </p>
        </div>
        <div aria-hidden className="grid grid-cols-2">
          {SUBJECTS.map((c) => (
            <div key={c.name} style={{ background: subjectVars(c.color).soft }}>
              <SubjectArt cls={c} className="h-[25vh] w-full p-5" />
            </div>
          ))}
        </div>
      </aside>

      <main className="flex flex-col items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <Logo />
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{title}</h1>
          {subtitle && <p className="mt-1.5 text-muted">{subtitle}</p>}
          {!isSupabaseConfigured && (
            <p
              role="alert"
              className="mt-4 rounded-md border border-warning/40 bg-warning-soft p-3 text-sm"
            >
              The backend isn't configured yet. Add <code>VITE_SUPABASE_URL</code> and{' '}
              <code>VITE_SUPABASE_ANON_KEY</code> to <code>.env.local</code> and restart the dev
              server.
            </p>
          )}
          <div className="mt-6">{children}</div>
          {footer && <div className="mt-6 text-center text-sm text-muted">{footer}</div>}
        </div>
      </main>
    </div>
  );
}
