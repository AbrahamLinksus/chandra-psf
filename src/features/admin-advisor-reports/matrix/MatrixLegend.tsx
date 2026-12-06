import { BAND_CELL } from "./bandCell";

const ITEMS = [
  { band: "good", text: "green 75 or more" },
  { band: "fair", text: "amber 50 to 74" },
  { band: "poor", text: "red under 50" },
  { band: "none", text: "— no responses in that month (no colour)" },
] as const;

/** Explains the colours and the dash; counts are never coloured. */
export function MatrixLegend() {
  return (
    <div className="grid gap-2 text-sm">
      <ul className="flex flex-wrap gap-x-4 gap-y-1" aria-label="Colour key">
        {ITEMS.map((i) => (
          <li key={i.band} className="flex items-center gap-1.5">
            <span
              aria-hidden
              className={`inline-block h-3 w-5 rounded-sm border ${BAND_CELL[i.band]}`}
            />
            {i.text}
          </li>
        ))}
      </ul>
      <p className="text-muted-foreground">
        The number is always shown, so colour is never the only signal. A dash means the advisor had
        no responses in that month (the advisor report shows 0). Averages out of 5 are coloured
        after converting to /100 (4.0 is 75). Counts are not coloured.
      </p>
    </div>
  );
}
