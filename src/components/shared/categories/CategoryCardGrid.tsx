"use client";

import { useRef, useState } from "react";
import { MetricValue } from "@/components/shared/MetricValue";
import { Progress } from "@/components/ui/progress";
import type { OverviewData } from "@/domain/types";
import { BAND_BAR, scoreBand } from "./categoryBand";
import { CategoryPanel } from "./CategoryPanel";
import { OverallCard } from "./OverallCard";

type Category = OverviewData["categoryScores"][number];

function CardFooter({ count, responseCount }: { count: number; responseCount?: number }) {
  const questions = `${String(count)} ${count === 1 ? "question" : "questions"}`;
  return (
    <span className="text-xs text-muted-foreground">
      {questions}
      {responseCount !== undefined &&
        ` · ${String(responseCount)} ${responseCount === 1 ? "response" : "responses"}`}
    </span>
  );
}

function CategoryCard({
  category,
  responseCount,
  onOpen,
}: {
  category: Category;
  responseCount?: number;
  onOpen: (opener: HTMLElement) => void;
}) {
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
        <CardFooter
          count={category.questions.length}
          {...(responseCount === undefined ? {} : { responseCount })}
        />
      </button>
    </li>
  );
}

/** The category card grid and its side panel; `responseCount` adds "n responses" to each card. */
export function CategoryCardGrid({
  scores,
  responseCount,
  overall,
}: {
  scores: OverviewData["categoryScores"];
  responseCount?: number;
  /** Adds the Overall score tile as the last card (Overview only). */
  overall?: OverviewData["overall"];
}) {
  const [selected, setSelected] = useState<number | undefined>(undefined);
  const openerRef = useRef<HTMLElement | null>(null);
  const category = scores.find((s) => s.step === selected);
  return (
    <>
      <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        {scores.map((s) => (
          <CategoryCard
            key={s.step}
            category={s}
            {...(responseCount === undefined ? {} : { responseCount })}
            onOpen={(opener) => {
              openerRef.current = opener;
              setSelected(s.step);
            }}
          />
        ))}
        {overall !== undefined && <OverallCard overall={overall} />}
      </ul>
      <CategoryPanel
        category={category}
        returnFocusTo={openerRef}
        onClose={() => {
          setSelected(undefined);
        }}
      />
    </>
  );
}
