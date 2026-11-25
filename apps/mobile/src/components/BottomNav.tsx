import React from "react";
import { Activity, Cpu, Dna, ShieldAlert, SlidersHorizontal } from "lucide-react";

export type AppTab = "oracle" | "genesis" | "scale" | "vault" | "sync";

interface BottomNavProps {
  active: AppTab;
  onSelect: (tab: AppTab) => void;
}

const ITEMS: Array<{ id: AppTab; label: string; Icon: React.ComponentType<{ className?: string }> }> = [
  { id: "oracle", label: "Orakel", Icon: Cpu },
  { id: "genesis", label: "Genesis", Icon: Dna },
  { id: "scale", label: "Scale-It", Icon: Activity },
  { id: "vault", label: "Vault", Icon: ShieldAlert },
  { id: "sync", label: "Sync", Icon: SlidersHorizontal },
];

export default function BottomNav({ active, onSelect }: BottomNavProps) {
  return (
    <nav className="glass-panel safe-bottom border-t border-slate-800 px-2 pt-1.5 flex justify-around items-center z-20">
      {ITEMS.map(({ id, label, Icon }) => {
        const isActive = active === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => onSelect(id)}
            className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl transition-colors ${
              isActive ? "text-teal" : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <Icon className={`w-5 h-5 ${isActive ? "drop-shadow-[0_0_8px_rgba(0,255,229,0.6)]" : ""}`} />
            <span className="text-[10px] font-medium">{label}</span>
          </button>
        );
      })}
    </nav>
  );
}
