"use client";

import type { Branch } from "@/domain/types";
import type { MatrixMetric, MatrixMonths } from "@/domain/reportTypes";
import { METRIC_GROUPS, MONTH_CHOICES } from "./matrixMetrics";

const SELECT = "min-h-11 rounded-lg border bg-background px-3 text-base";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="grid gap-1 text-sm">
      <span className="text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}

export interface MatrixControlsProps {
  metric: MatrixMetric;
  months: MatrixMonths;
  branchId?: string | undefined;
  /** present for a main admin only; a branch admin has no Branch filter */
  branches: Branch[] | undefined;
  onMetric: (m: MatrixMetric) => void;
  onMonths: (m: MatrixMonths) => void;
  onBranch: (id: string | undefined) => void;
}

/** Metric, Months and (main admins) Branch pickers. */
export function MatrixControls(p: MatrixControlsProps) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <Field label="Metric">
        <select
          className={SELECT}
          value={p.metric}
          onChange={(e) => {
            const hit = METRIC_GROUPS.flatMap((g) => g.options).find(
              (o) => o.value === e.target.value,
            );
            if (hit) p.onMetric(hit.value);
          }}
        >
          {METRIC_GROUPS.map((g) => (
            <optgroup key={g.label} label={g.label}>
              {g.options.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </Field>
      <Field label="Months">
        <select
          className={SELECT}
          value={p.months}
          onChange={(e) => {
            const hit = MONTH_CHOICES.find((m) => String(m) === e.target.value);
            if (hit) p.onMonths(hit);
          }}
        >
          {MONTH_CHOICES.map((m) => (
            <option key={m} value={m}>
              Last {m}
            </option>
          ))}
        </select>
      </Field>
      {p.branches && (
        <Field label="Branch">
          <select
            className={SELECT}
            value={p.branchId ?? ""}
            onChange={(e) => {
              p.onBranch(e.target.value === "" ? undefined : e.target.value);
            }}
          >
            <option value="">All branches</option>
            {p.branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </Field>
      )}
    </div>
  );
}
