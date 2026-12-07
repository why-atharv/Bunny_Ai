import React from "react";

/** Dashboard card frame shared by the newer widgets. */
export default function Card({
  icon,
  title,
  subtitle,
  right,
  children,
  className = "",
}: {
  icon: string;
  title: string;
  subtitle?: React.ReactNode;
  right?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`glass-strong neon-border rounded-2xl p-4 flex flex-col min-w-0 ${className}`} aria-label={title}>
      {/* Wraps the buttons onto their own line on narrow phones instead of squeezing the title */}
      <div className="flex flex-wrap items-center gap-2 mb-3">
        <div className="w-8 h-8 rounded-lg flex items-center justify-center text-base shrink-0" style={{ background: "color-mix(in srgb, var(--c-primary) 30%, transparent)" }}>
          {icon}
        </div>
        <div className="min-w-[11rem] flex-1">
          <h2 className="font-display text-sm tracking-widest text-white/85 uppercase truncate">{title}</h2>
          {subtitle && <div className="text-[10px] uppercase tracking-widest text-white/50 truncate">{subtitle}</div>}
        </div>
        {right && <div className="ml-auto flex gap-1 shrink-0">{right}</div>}
      </div>
      {children}
    </section>
  );
}

export function Seg<T extends string>({ value, options, onChange }: { value: T; options: { id: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="flex gap-1" role="tablist">
      {options.map((o) => (
        <button
          key={o.id}
          role="tab"
          aria-selected={value === o.id}
          onClick={() => onChange(o.id)}
          className={`btn text-[10px] px-2 py-1 ${value === o.id ? "btn-primary" : "btn-ghost"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
