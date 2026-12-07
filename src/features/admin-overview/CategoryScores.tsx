"use client";

import { CategoryCardGrid } from "@/components/shared/categories/CategoryCardGrid";
import type { OverviewData } from "@/domain/types";
import { BlockCard } from "@/components/shared/categories/BlockCard";

export function CategoryScores({
  scores,
  overall,
}: {
  scores: OverviewData["categoryScores"];
  overall?: OverviewData["overall"];
}) {
  return (
    <BlockCard title="Category scores" className="lg:col-span-2 xl:col-span-3">
      <CategoryCardGrid scores={scores} {...(overall === undefined ? {} : { overall })} />
    </BlockCard>
  );
}
