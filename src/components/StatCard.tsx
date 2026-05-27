import { type LucideIcon } from "lucide-react";
import { compactFcfa } from "@/lib/format";

interface Props {
  label: string;
  value: number | string;
  format?: "fcfa" | "raw";
  delta?: { value: number; label: string };
  hint?: string;
  icon: LucideIcon;
  tone?: "primary" | "success" | "warning" | "info";
}

const tones: Record<NonNullable<Props["tone"]>, string> = {
  primary: "bg-primary/10 text-primary",
  success: "bg-success/15 text-success",
  warning: "bg-warning/20 text-warning-foreground",
  info: "bg-info/15 text-info",
};

export function StatCard({ label, value, format = "raw", delta, hint, icon: Icon, tone = "primary" }: Props) {
  const display = format === "fcfa" && typeof value === "number" ? compactFcfa(value) : value;
  const positive = delta && delta.value >= 0;
  return (
    <div className="surface-card p-5">
      <div className="flex items-start justify-between">
        <span className="text-[12px] font-medium uppercase tracking-wider text-muted-foreground">
          {label}
        </span>
        <div className={`flex h-9 w-9 items-center justify-center rounded-lg ${tones[tone]}`}>
          <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} />
        </div>
      </div>
      <div className="mt-3 flex items-baseline gap-1.5">
        <span className="font-display text-3xl font-bold tabular text-foreground">{display}</span>
        {format === "fcfa" && <span className="text-sm text-muted-foreground">FCFA</span>}
      </div>
      {delta && (
        <div className="mt-2 flex items-center gap-1.5 text-xs">
          <span
            className={`tabular font-semibold ${positive ? "text-success" : "text-destructive"}`}
          >
            {positive ? "+" : ""}{delta.value}%
          </span>
          <span className="text-muted-foreground">{delta.label}</span>
        </div>
      )}
      {!delta && hint && (
        <div className="mt-2 text-xs text-muted-foreground">{hint}</div>
      )}
    </div>
  );
}