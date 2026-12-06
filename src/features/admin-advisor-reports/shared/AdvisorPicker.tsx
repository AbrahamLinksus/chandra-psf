"use client";

import type { AdvisorWithBranch } from "@/data/access/repos/advisors";

const label = (a: AdvisorWithBranch, showBranch: boolean) =>
  showBranch ? `${a.name} · ${a.branchName}` : a.name;

/** Active advisors first, deactivated ones grouped under "Inactive"; a main admin sees "name, branch". */
export function AdvisorPicker({
  advisors,
  value,
  onChange,
}: {
  advisors: AdvisorWithBranch[];
  value: string | undefined;
  onChange: (advisorId: string) => void;
}) {
  const showBranch = new Set(advisors.map((a) => a.branchId)).size > 1;
  const active = advisors.filter((a) => a.active);
  const inactive = advisors.filter((a) => !a.active);
  const known = advisors.some((a) => a.id === value);
  const options = (list: AdvisorWithBranch[]) =>
    list.map((a) => (
      <option key={a.id} value={a.id}>
        {label(a, showBranch)}
      </option>
    ));
  return (
    <label className="grid gap-1 text-sm">
      <span className="text-muted-foreground">Advisor</span>
      <select
        className="min-h-11 rounded-lg border bg-background px-3 text-base"
        value={known ? value : ""}
        onChange={(e) => {
          if (e.target.value !== "") onChange(e.target.value);
        }}
      >
        {!known && <option value="">Choose an advisor</option>}
        <optgroup label="Active">{options(active)}</optgroup>
        {inactive.length > 0 && <optgroup label="Inactive">{options(inactive)}</optgroup>}
      </select>
    </label>
  );
}
