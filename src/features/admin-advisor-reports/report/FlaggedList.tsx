"use client";

import Link from "next/link";
import { useState } from "react";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { FlaggedResponse, LowRating } from "@/domain/reportTypes";
import { shortDate } from "../shared/dateLabels";

const PAGE = 50;
const WORDS: Record<LowRating["code"], string> = {
  Q1: "Overall satisfaction",
  Q4: "Advisor behaviour",
  Q8: "Service charges affordable",
};

function reasons(f: FlaggedResponse): string {
  const parts = f.lowRatings.map((l) => `${WORDS[l.code]} ${String(l.rating)}`);
  if (f.callback) parts.push(f.callbackSlot ? `Callback (${f.callbackSlot})` : "Callback");
  return parts.join(" · ");
}

function Row({ f }: { f: FlaggedResponse }) {
  return (
    <li>
      <Link
        href={`/admin/responses/${f.responseId}`}
        className="grid min-h-12 gap-1 rounded-xl border bg-background p-3 hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        data-testid="flagged-row"
      >
        <span className="flex items-center justify-between gap-2">
          <b>{f.customerName ?? "Erased customer"}</b>
          {f.alertStatus === null ? (
            <Badge
              variant="outline"
              className="border-transparent bg-secondary text-muted-foreground"
            >
              No alert
            </Badge>
          ) : (
            <StatusBadge kind={f.alertStatus} />
          )}
        </span>
        <span className="text-sm">{reasons(f)}</span>
        <span className="text-xs text-muted-foreground">
          {f.jobCardNo} · {shortDate(f.serviceDate, true)} · Open response →
        </span>
      </Link>
    </li>
  );
}

export function FlaggedList({ flagged, total }: { flagged: FlaggedResponse[]; total: number }) {
  const [shown, setShown] = useState(PAGE);
  if (flagged.length === 0) {
    return (
      <p className="py-4 text-center text-sm text-muted-foreground">
        No low ratings or callbacks in this period
      </p>
    );
  }
  return (
    <div className="grid gap-2">
      <ul className="grid gap-2">
        {flagged.slice(0, shown).map((f) => (
          <Row key={f.responseId} f={f} />
        ))}
      </ul>
      {shown < flagged.length && (
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          onClick={() => {
            setShown(shown + PAGE);
          }}
        >
          Show more
        </Button>
      )}
      {total > flagged.length && (
        <p className="text-xs text-muted-foreground">
          Showing the newest {flagged.length} of {total}
        </p>
      )}
    </div>
  );
}
