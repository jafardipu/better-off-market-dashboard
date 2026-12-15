import { EMPTY_VALUE } from "@/components/(adminDashboard)/property-records/format";
import { cn } from "@/lib/utils";
import { ISubscriberList } from "@/types";
import { Skeleton } from "antd";

const CARDS: {
  key: keyof ISubscriberList["statusCounts"];
  label: string;
  prominent?: boolean;
}[] = [
  { key: "active", label: "Active Subscribers", prominent: true },
  { key: "unsubscribed", label: "Unsubscribed" },
  { key: "all", label: "Total" },
];

// Same card look as the dashboard's StatContainer.
export const SubscriberStats = ({
  counts,
  loading,
}: {
  // Leave out when the request failed: the cards show "—", not 0.
  counts?: ISubscriberList["statusCounts"];
  loading: boolean;
}) => (
  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
    {CARDS.map(({ key, label, prominent }) => (
      <div
        key={key}
        className={cn(
          "rounded-2xl p-5 shadow-[0_1px_2px_0_rgba(0,0,0,0.05)] sm:p-6",
          prominent ? "bg-main-color" : "bg-white",
        )}
      >
        <p
          className={cn(
            "text-xs font-medium tracking-wide",
            prominent ? "text-white/80" : "text-[#404943]",
          )}
        >
          {label.toUpperCase()}
        </p>
        {loading ? (
          <Skeleton.Input
            active
            className={cn(
              "mt-2",
              // The default skeleton is invisible on the dark card.
              prominent && "[&_.ant-skeleton-input]:!bg-white/20",
            )}
          />
        ) : (
          <p
            className={cn(
              "mt-2 text-3xl font-bold sm:text-4xl",
              prominent ? "text-white" : "text-[#191C1E]",
            )}
          >
            {counts?.[key]?.toLocaleString("en-US") ?? EMPTY_VALUE}
          </p>
        )}
      </div>
    ))}
  </div>
);
