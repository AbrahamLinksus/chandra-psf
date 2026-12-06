"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { ReportPreset } from "@/domain/reportTypes";
import { shortDate } from "../shared/dateLabels";
import { PRESET_LABELS } from "../shared/periodUrl";
import type { ReportPeriodState } from "./useReportPeriod";

const PRESETS: ReportPreset[] = ["7d", "30d", "90d", "365d"];
const range = (from: string, to: string) =>
  `${shortDate(from, from.slice(0, 4) !== to.slice(0, 4))} – ${shortDate(to, true)}`;

function CustomRange({ state }: { state: ReportPeriodState }) {
  const [from, setFrom] = useState(state.resolved.from);
  const [to, setTo] = useState(state.resolved.to);
  const [error, setError] = useState<string | null>(null);
  const message = error ?? state.urlProblem;
  return (
    <form
      noValidate
      className="flex flex-wrap items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        setError(state.setCustom(from, to));
      }}
    >
      <label className="grid gap-1 text-sm">
        <span className="text-muted-foreground">From</span>
        <input
          type="date"
          className="min-h-11 rounded-lg border bg-background px-3"
          value={from}
          max={state.today}
          onChange={(e) => {
            setFrom(e.target.value);
          }}
        />
      </label>
      <label className="grid gap-1 text-sm">
        <span className="text-muted-foreground">To</span>
        <input
          type="date"
          className="min-h-11 rounded-lg border bg-background px-3"
          value={to}
          max={state.today}
          onChange={(e) => {
            setTo(e.target.value);
          }}
        />
      </label>
      <Button type="submit" variant="secondary" className="min-h-11">
        Apply
      </Button>
      {message !== null && (
        <p role="alert" className="w-full text-sm text-danger">
          {message}
        </p>
      )}
    </form>
  );
}

export function PeriodPicker({ state }: { state: ReportPeriodState }) {
  const { resolved } = state;
  const custom = resolved.preset === null || state.urlProblem !== null;
  const [customOpen, setCustomOpen] = useState(custom);
  const showCustom = customOpen || custom;
  return (
    <div className="grid gap-2">
      <div role="group" aria-label="Period" className="flex flex-wrap gap-2">
        {PRESETS.map((p) => {
          const on = resolved.preset === p && !customOpen;
          return (
            <Button
              key={p}
              type="button"
              variant={on ? "default" : "outline"}
              aria-pressed={on}
              className="min-h-11"
              onClick={() => {
                setCustomOpen(false);
                state.setPreset({ preset: p });
              }}
            >
              {PRESET_LABELS[p]}
            </Button>
          );
        })}
        <Button
          type="button"
          variant={showCustom ? "default" : "outline"}
          aria-pressed={showCustom}
          className="min-h-11"
          onClick={() => {
            setCustomOpen(true);
          }}
        >
          Custom…
        </Button>
      </div>
      {showCustom && <CustomRange key={`${resolved.from}|${resolved.to}`} state={state} />}
      <p className="text-sm text-muted-foreground" data-testid="period-text">
        {range(resolved.from, resolved.to)} · Compared with{" "}
        {range(resolved.previous.from, resolved.previous.to)} · by service date
      </p>
    </div>
  );
}
