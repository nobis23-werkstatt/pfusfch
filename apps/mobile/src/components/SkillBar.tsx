import React from "react";

export interface SkillChip {
  id: string;
  label: string;
  active?: boolean;
}

interface SkillBarProps {
  chips: SkillChip[];
  onTrigger: (id: string) => void;
}

export default function SkillBar({ chips, onTrigger }: SkillBarProps) {
  return (
    <div className="glass-panel border-t border-slate-800/80 px-2.5 py-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar z-20">
      {chips.map((c) => (
        <button
          key={c.id}
          type="button"
          onClick={() => onTrigger(c.id)}
          className={`shrink-0 px-2.5 py-1 rounded-xl text-[11px] font-mono transition-all border ${
            c.active
              ? "bg-teal/20 border-teal/60 text-teal shadow-neon"
              : "bg-slate-900/90 border-slate-700/80 text-slate-300 hover:border-teal/40"
          }`}
        >
          {c.label}
        </button>
      ))}
    </div>
  );
}
