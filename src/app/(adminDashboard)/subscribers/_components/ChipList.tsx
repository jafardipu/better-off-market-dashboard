"use client";
import { EMPTY_VALUE } from "@/components/(adminDashboard)/property-records/format";
import { Popover } from "antd";

const MAX_VISIBLE = 3;

const Chips = ({ items }: { items: string[] }) =>
  items.map((item, index) => (
    <span
      key={`${item}-${index}`}
      className="rounded-full bg-[#F1F3F6] px-2.5 py-0.5 text-xs text-[#191C1E]"
    >
      {item}
    </span>
  ));

// The first few values as chips, the full list behind a "+N more" button.
// The max width makes chips wrap: DataTable sizes columns to their content.
export const ChipList = ({
  items,
  title,
}: {
  items?: string[];
  title: string;
}) => {
  if (!items?.length) return <p className="text-gray-500">{EMPTY_VALUE}</p>;

  const hiddenCount = items.length - MAX_VISIBLE;

  return (
    <div className="flex max-w-[200px] flex-wrap items-center gap-1.5">
      <Chips items={items.slice(0, MAX_VISIBLE)} />
      {hiddenCount > 0 && (
        <Popover
          trigger="click"
          title={`${title} (${items.length})`}
          content={
            <div className="flex max-h-60 max-w-[260px] flex-wrap gap-1.5 overflow-y-auto">
              <Chips items={items} />
            </div>
          }
        >
          <button
            type="button"
            className="rounded-full px-1.5 py-0.5 text-xs font-medium text-[#1674A3] hover:underline"
          >
            +{hiddenCount} more
          </button>
        </Popover>
      )}
    </div>
  );
};
