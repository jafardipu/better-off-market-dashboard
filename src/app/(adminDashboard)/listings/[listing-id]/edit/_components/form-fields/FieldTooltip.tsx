import { Tooltip } from "antd";
import { CircleHelp } from "lucide-react";

export function FieldTooltip({ text }: { text: string }) {
  return (
    <Tooltip title={text} mouseEnterDelay={0.15}>
      <span className="inline-flex cursor-help">
        <CircleHelp className="size-3.5 text-[#737686]" />
      </span>
    </Tooltip>
  );
}
