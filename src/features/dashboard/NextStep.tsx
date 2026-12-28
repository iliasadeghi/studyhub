import type { ReactNode } from 'react';
import type { ClassItem } from '@/types';
import { subjectVars } from '@/utils/colors';
import { SubjectArt } from '@/features/classes/art/SubjectArt';

interface Fact {
  label: string;
  value: ReactNode;
}

/** The one thing to do now: a big title, the facts behind it and one strong button. */
export function NextStep({
  cls,
  title,
  text,
  facts = [],
  actions,
}: {
  /** Sets the color and the drawing */
  cls?: ClassItem;
  title: string;
  text?: string;
  facts?: Fact[];
  actions?: ReactNode;
}) {
  return (
    <section
      aria-labelledby="next-step"
      className="grid grid-cols-1 overflow-hidden rounded-xl bg-surface-2 md:grid-cols-[minmax(0,5fr)_minmax(0,3fr)]"
      style={cls && { background: subjectVars(cls.color).soft }}
    >
      <div className="p-5 sm:p-8">
        <h2 id="next-step" className="max-w-[22ch] text-3xl font-bold break-words sm:text-4xl">
          {title}
        </h2>
        {text && <p className="mt-2 max-w-[55ch] text-muted">{text}</p>}
        {facts.length > 0 && (
          <dl className="mt-6 grid grid-cols-2 gap-x-8 gap-y-4 sm:flex sm:flex-wrap sm:gap-x-10">
            {facts.map((f) => (
              <div key={f.label} className="min-w-0">
                <dt className="text-sm text-muted">{f.label}</dt>
                <dd className="font-semibold break-words">{f.value}</dd>
              </div>
            ))}
          </dl>
        )}
        {actions && <div className="mt-7 flex flex-wrap gap-3">{actions}</div>}
      </div>
      {cls && (
        <div className="relative hidden md:block">
          <SubjectArt cls={cls} className="absolute inset-0 h-full w-full p-6" />
        </div>
      )}
    </section>
  );
}
