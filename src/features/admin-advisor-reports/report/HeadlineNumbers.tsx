import type { AdvisorReport } from "@/domain/reportTypes";
import { METRIC_DIRECTION as D } from "../shared/metricDirection";
import { NumberTile } from "./NumberTile";

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-2">
      <h2 className="text-base font-semibold">{title}</h2>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">{children}</div>
    </section>
  );
}

type Report = AdvisorReport;

function CoreGroup({ core, n }: { core: Report["core"]; n: number }) {
  return (
    <Group title="Core">
      <NumberTile
        label="Score"
        metric={core.score}
        format="count"
        unit="/100"
        responses={n}
        direction={D.score}
      />
      <NumberTile
        label="Avg advisor behaviour"
        metric={core.avgBehaviour}
        format="score"
        responses={n}
        decimals
        direction={D.avgBehaviour}
      />
      <NumberTile
        label="% on time"
        metric={core.onTimePercent}
        format="percent"
        responses={n}
        direction={D.onTimePercent}
      />
      <NumberTile
        label="Avg overall satisfaction"
        metric={core.avgSatisfaction}
        format="score"
        responses={n}
        decimals
        direction={D.avgSatisfaction}
      />
    </Group>
  );
}

function VolumeGroup({ volume }: { volume: Report["volume"] }) {
  return (
    <Group title="Volume">
      <NumberTile
        label="Links sent"
        metric={volume.linksSent}
        format="count"
        direction={D.linksSent}
      />
      <NumberTile
        label="Responses"
        metric={volume.responses}
        format="count"
        direction={D.responses}
      />
      <NumberTile
        label="Response rate"
        metric={volume.responseRate}
        format="percent"
        direction={D.responseRate}
      />
    </Group>
  );
}

function ProblemsGroup({ problems }: { problems: Report["problems"] }) {
  return (
    <Group title="Problems">
      <NumberTile
        label="Low ratings (1–2)"
        metric={problems.lowRatings}
        format="count"
        direction={D.lowRatings}
      />
      <NumberTile
        label="Callbacks requested"
        metric={problems.callbacks}
        format="count"
        direction={D.callbacks}
      />
      <NumberTile
        label="Alerts raised"
        metric={problems.alertsRaised}
        format="count"
        direction={D.alertsRaised}
      />
      <NumberTile
        label="Alerts resolved"
        metric={problems.alertsResolved}
        format="count"
        direction={D.alertsResolved}
        {...(problems.alertsResolved.value !== null && problems.alertsRaised.value !== null
          ? {
              valueText: `${String(problems.alertsResolved.value)} of ${String(problems.alertsRaised.value)}`,
            }
          : {})}
      />
    </Group>
  );
}

/** Core, Volume and Problems numbers, each against the previous same-length period. */
export function HeadlineNumbers({ report }: { report: AdvisorReport }) {
  return (
    <div className="grid gap-4">
      <CoreGroup core={report.core} n={report.volume.responses.value ?? 0} />
      <VolumeGroup volume={report.volume} />
      <ProblemsGroup problems={report.problems} />
    </div>
  );
}
