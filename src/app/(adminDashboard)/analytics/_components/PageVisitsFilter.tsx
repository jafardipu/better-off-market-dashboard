"use client";
import { useUpdateSearchParams } from "@/hooks/useUpdateSearchParams";
import { IPageViewsRange } from "@/types";
import { DatePicker, Select } from "antd";
import dayjs, { Dayjs } from "dayjs";
import { ChevronDownIcon } from "lucide-react";
import {
  CUSTOM_RANGE,
  DATE_FORMAT,
  getToday,
  toVisitsParams,
  VISITS_RANGE_OPTIONS,
} from "./pageVisitsRange";

export function PageVisitsFilter({
  option,
  range,
  countingSince,
}: {
  option: string;
  range?: IPageViewsRange;
  countingSince?: string | null;
}) {
  const updateParams = useUpdateSearchParams();

  // Moving one end past the other moves both, so the range stays valid.
  const setDate = (end: keyof IPageViewsRange, value: Dayjs | null) => {
    if (!range || !value) return;
    const date = value.format(DATE_FORMAT);
    const next = { ...range, [end]: date };
    if (next.from > next.to) next.from = next.to = date;
    updateParams(toVisitsParams(CUSTOM_RANGE, next));
  };

  // Days that can't have visits: the future, and before counting started.
  const isDisabled = (day: Dayjs) => {
    const date = day.format(DATE_FORMAT);
    return date > getToday() || Boolean(countingSince && date < countingSince);
  };

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      <Select
        value={option}
        onChange={(value) => updateParams(toVisitsParams(value, range))}
        options={VISITS_RANGE_OPTIONS}
        listHeight={320}
        aria-label="Filter visits by date"
        suffixIcon={<ChevronDownIcon className="size-4 text-orange-400" />}
        popupMatchSelectWidth={false}
        className="min-w-36 [&_.ant-select-selector]:!rounded-lg [&_.ant-select-selector]:!border-[#E2BFB5]"
      />

      {/* Two pickers, not a RangePicker: its two-month popup doesn't fit a phone. */}
      {option === CUSTOM_RANGE &&
        range &&
        (["from", "to"] as const).map((end) => (
          <DatePicker
            key={end}
            value={dayjs(range[end])}
            onChange={(value) => setDate(end, value)}
            disabledDate={isDisabled}
            format="MMM D, YYYY"
            allowClear={false}
            inputReadOnly
            showNow={false}
            aria-label={end === "from" ? "From date" : "To date"}
            prefix={
              <span className="text-xs text-[#565E74]">
                {end === "from" ? "From" : "To"}
              </span>
            }
            className="w-44 max-w-full !rounded-lg !border-[#E2BFB5]"
          />
        ))}
    </div>
  );
}
