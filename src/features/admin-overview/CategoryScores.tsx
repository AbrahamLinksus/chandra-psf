"use client";

import { useRef, useState } from "react";
import { MetricValue } from "@/components/shared/MetricValue";
import { Progress } from "@/components/ui/progress";
import type { OverviewData } from "@/domain/types";
import { BlockCard } from "./BlockCard";
import { BAND_BAR, scoreBand } from "./categoryBand";
import { CategoryPanel } from "./CategoryPanel";

type Category = OverviewData["categoryScores"][number];

function CategoryCard({
  category,
  onOpen,
}: {
  category: Category;
  onOpen: (opener: HTMLElement) => void;
}) {
  const count = category.questions.length;
  return (
    <li className="min-w-0" data-testid="category-row">
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={
          category.score === null
            ? `${category.title}, no score`
            : `${category.title}, score ${String(category.score)} out of 100`
        }
        className="grid min-h-12 w-full min-w-0 gap-2 rounded-xl border bg-background p-3 text-left transition-colors hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        onClick={(e) => {
          onOpen(e.currentTarget);
        }}
      >
        <span className="text-sm font-medium">{category.title}</span>
        <span className="text-lg font-semibold whitespace-nowrap" data-testid="category-score">
          <MetricValue value={category.score} format="count" />
          {category.score !== null && (
            <span className="text-sm font-normal text-muted-foreground"> / 100</span>
          )}
        </span>
        <Progress
          value={category.score ?? 0}
          className={`h-2 bg-muted ${BAND_BAR[scoreBand(category.score)]}`}
          aria-hidden
        />
        <span className="text-xs text-muted-foreground">
          {count} {count === 1 ? "question" : "questions"}
        </span>
      </button>
    </li>
  );
}

export function CategoryScores({ scores }: { scores: OverviewData["categoryScores"] }) {
  const [selected, setSelected] = useState<number | undefined>(undefined);
  const openerRef = useRef<HTMLElement | null>(null);
  const category = scores.find((s) => s.step === selected);
  return (
    <BlockCard title="Category scores" className="lg:col-span-2 xl:col-span-3">
      <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        {scores.map((s) => (
          <CategoryCard
            key={s.step}
            category={s}
            onOpen={(opener) => {
              openerRef.current = opener;
              setSelected(s.step);
            }}
          />
        ))}
      </ul>
      <CategoryPanel
        category={category}
        returnFocusTo={openerRef}
        onClose={() => {
          setSelected(undefined);
        }}
      />
    </BlockCard>
  );
}
