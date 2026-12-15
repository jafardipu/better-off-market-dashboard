import { IPageViewsRange } from "@/types";
import dayjs, { Dayjs } from "dayjs";
import timezone from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";

dayjs.extend(utc);
dayjs.extend(timezone);

// The backend counts visits per day in this time zone, so "Today" must mean
// the same day here wherever the admin is.
const VISITS_TIMEZONE = "America/New_York";
export const DATE_FORMAT = "YYYY-MM-DD";

export const ALL_TIME = "all";
export const CUSTOM_RANGE = "custom";

export const VISITS_RANGE_OPTIONS = [
  { label: "All time", value: ALL_TIME },
  { label: "Today", value: "today" },
  { label: "Yesterday", value: "yesterday" },
  { label: "Last 7 days", value: "last7" },
  { label: "Last 30 days", value: "last30" },
  { label: "This month", value: "thisMonth" },
  { label: "Last month", value: "lastMonth" },
  { label: "Custom range", value: CUSTOM_RANGE },
];

export const getToday = () => dayjs().tz(VISITS_TIMEZONE).format(DATE_FORMAT);

// Both ends are included, and "Last 7 days" includes today.
const getPresetRange = (preset: string): IPageViewsRange | undefined => {
  const today = dayjs(getToday());
  const toRange = (from: Dayjs, to: Dayjs) => ({
    from: from.format(DATE_FORMAT),
    to: to.format(DATE_FORMAT),
  });

  switch (preset) {
    case "today":
      return toRange(today, today);
    case "yesterday":
      return toRange(today.subtract(1, "day"), today.subtract(1, "day"));
    case "last7":
      return toRange(today.subtract(6, "day"), today);
    case "last30":
      return toRange(today.subtract(29, "day"), today);
    case "thisMonth":
      return toRange(today.startOf("month"), today);
    case "lastMonth": {
      const lastMonth = today.subtract(1, "month");
      return toRange(lastMonth.startOf("month"), lastMonth.endOf("month"));
    }
    default:
      return undefined;
  }
};

// The format check also rejects dates that don't exist: dayjs rolls
// "2026-02-31" over to March.
const isPlainDate = (value: string | null): value is string =>
  Boolean(value) && dayjs(value).format(DATE_FORMAT) === value;

type TParams = { get: (key: string) => string | null };

// The filter lives in the URL: ?visitsRange=last7, or ?visitsRange=custom
// &visitsFrom=2026-12-01&visitsTo=2026-12-15. Anything invalid means all time.
export const readVisitsFilter = (
  params: TParams,
): { option: string; range?: IPageViewsRange } => {
  const option = params.get("visitsRange") ?? ALL_TIME;

  if (option === CUSTOM_RANGE) {
    const from = params.get("visitsFrom");
    const to = params.get("visitsTo");
    if (isPlainDate(from) && isPlainDate(to) && from <= to) {
      return { option, range: { from, to } };
    }
    return { option: ALL_TIME };
  }

  const range = getPresetRange(option);
  return range ? { option, range } : { option: ALL_TIME };
};

export const toVisitsParams = (option: string, range?: IPageViewsRange) => {
  // Opening "Custom range" starts from the dates already on screen.
  const custom =
    option === CUSTOM_RANGE ? range ?? getPresetRange("last7") : undefined;
  return {
    visitsRange: option === ALL_TIME ? null : option,
    visitsFrom: custom?.from ?? null,
    visitsTo: custom?.to ?? null,
  };
};
