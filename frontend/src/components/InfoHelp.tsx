import { useEffect, useRef, useState } from 'react';
import { HelpCircle, X } from 'lucide-react';

export function InfoHelp({
  title,
  text,
  dark = false,
  align = 'right',
}: {
  title: string;
  text: string;
  dark?: boolean;
  align?: 'left' | 'right';
}) {
  const [open, setOpen] = useState(false);
  const [pinned, setPinned] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!pinned) return;
    const onDocClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setPinned(false);
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [pinned]);

  return (
    <div
      ref={ref}
      className="relative inline-flex items-center"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => {
        if (!pinned) setOpen(false);
      }}
    >
      <button
        type="button"
        aria-label={`Explicación: ${title}`}
        onClick={(e) => {
          e.stopPropagation();
          setPinned((p) => {
            const next = !p;
            setOpen(next);
            return next;
          });
        }}
        className={`inline-flex h-5 w-5 items-center justify-center rounded-full transition ${
          dark
            ? 'text-emerald-200/80 hover:bg-white/15 hover:text-white'
            : 'text-slate-400 hover:bg-emerald-50 hover:text-emerald-700'
        }`}
      >
        <HelpCircle className="h-4 w-4" />
      </button>

      {open && (
        <div
          role="dialog"
          className={`absolute top-7 z-40 w-72 rounded-xl border border-emerald-900/15 bg-white p-3.5 text-left text-slate-700 shadow-xl ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-start justify-between gap-2">
            <p className="text-xs font-bold text-[#0B3B24]">{title}</p>
            {pinned && (
              <button
                type="button"
                onClick={() => {
                  setPinned(false);
                  setOpen(false);
                }}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <p className="mt-1.5 text-[11px] leading-relaxed text-slate-600">{text}</p>
        </div>
      )}
    </div>
  );
}
