"use client";

import type { RefObject } from "react";
import { MetricValue } from "@/components/shared/MetricValue";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import type { OverviewData } from "@/domain/types";
import { QuestionBars } from "./QuestionBars";

type Category = OverviewData["categoryScores"][number];

/** Side panel (full screen on phone) with one category's questions; Radix returns focus to the card on close. */
export function CategoryPanel({
  category,
  onClose,
  returnFocusTo,
}: {
  category: Category | undefined;
  onClose: () => void;
  returnFocusTo: RefObject<HTMLElement | null>;
}) {
  return (
    <Sheet
      open={category !== undefined}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <SheetContent
        className="w-full overflow-y-auto sm:max-w-lg"
        data-testid="category-panel"
        onCloseAutoFocus={(e) => {
          e.preventDefault();
          returnFocusTo.current?.focus();
        }}
      >
        {category && (
          <>
            <SheetHeader>
              <SheetTitle>{category.title}</SheetTitle>
              <SheetDescription>
                Score <MetricValue value={category.score} format="count" />
                {category.score !== null && " / 100"}
              </SheetDescription>
            </SheetHeader>
            <div className="px-4 pb-4">
              <QuestionBars questions={category.questions} />
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
