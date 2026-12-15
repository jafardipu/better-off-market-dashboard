"use client";
import {
  EMPTY_VALUE,
  formatLocalDate,
} from "@/components/(adminDashboard)/property-records/format";
import Empty from "@/components/ui/empty-data";
import { useUpdateSearchParams } from "@/hooks/useUpdateSearchParams";
import { errorModification } from "@/lib/errors/errorModification";
import { useGetSubscribersQuery } from "@/redux/api/getInTouchApi";
import { ISubscriber } from "@/types";
import DataTable from "@/utils/DataTable";
import { Input, Select, TableProps, Tag } from "antd";
import { ChevronDownIcon, Search } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useDebouncedCallback } from "use-debounce";
import { ChipList } from "./ChipList";
import { SubscriberStats } from "./SubscriberStats";

const DEFAULT_STATUS = "active";

const STATUS_FILTER_OPTIONS = [
  { label: "Active", value: DEFAULT_STATUS },
  { label: "Unsubscribed", value: "unsubscribed" },
  { label: "All", value: "all" },
];

const TEXT_ALERT_LABELS: Record<ISubscriber["textAlerts"], string | null> = {
  on: "Text alerts on",
  stopped: "Replied STOP",
  none: null,
};

// "+15135551234" → "(513) 555-1234". Anything else is shown as stored.
const formatUsPhone = (phone: string) => {
  const match = phone.match(/^\+?1?(\d{3})(\d{3})(\d{4})$/);
  return match ? `(${match[1]}) ${match[2]}-${match[3]}` : phone;
};

const columns: TableProps<ISubscriber>["columns"] = [
  {
    title: "Subscriber",
    dataIndex: "email",
    render: (email: string, record) => (
      <div className="max-w-[220px] break-words">
        {record.firstName?.trim() && (
          <p className="font-semibold text-[#191C1E]">{record.firstName}</p>
        )}
        <a
          href={`mailto:${email}`}
          className="text-sm text-[#565E74] hover:underline"
        >
          {email}
        </a>
      </div>
    ),
  },
  {
    title: "Phone",
    dataIndex: "phone",
    render: (phone: string | null, record) => {
      if (!phone) return <p className="text-gray-500">{EMPTY_VALUE}</p>;
      const textAlerts = TEXT_ALERT_LABELS[record.textAlerts];
      return (
        <div className="whitespace-nowrap">
          <a
            href={`tel:${phone}`}
            className="text-sm text-[#191C1E] hover:underline"
          >
            {formatUsPhone(phone)}
          </a>
          {textAlerts && <p className="text-xs text-[#565E74]">{textAlerts}</p>}
        </div>
      );
    },
  },
  {
    title: "Counties",
    dataIndex: "counties",
    render: (counties: string[]) => (
      <ChipList items={counties} title="Counties" />
    ),
  },
  {
    title: "Property Types",
    dataIndex: "propertyTypes",
    render: (propertyTypes: string[]) => (
      <ChipList items={propertyTypes} title="Property Types" />
    ),
  },
  {
    title: "Subscribed",
    dataIndex: "createdAt",
    render: (createdAt: string | null) => (
      <p className="whitespace-nowrap text-gray-500">
        {formatLocalDate(createdAt)}
      </p>
    ),
  },
  {
    title: "Status",
    dataIndex: "status",
    render: (status: ISubscriber["status"]) => (
      <Tag
        className="!rounded-full !border-0 !px-3 !py-1 !text-xs !font-medium capitalize"
        style={
          status === "active"
            ? { background: "#DCFCE7", color: "#16A34A" }
            : { background: "#F3F4F6", color: "#4B5563" }
        }
      >
        {status}
      </Tag>
    ),
  },
];

const SubscribersTable = () => {
  const searchParams = useSearchParams();
  const updateParams = useUpdateSearchParams();

  const page = searchParams.get("page") || "1";
  const limit = searchParams.get("limit") || "10";
  const searchTerm = searchParams.get("searchTerm") || "";
  // The API rejects unknown statuses, so an edited URL falls back to Active.
  const statusParam = searchParams.get("status");
  const status =
    STATUS_FILTER_OPTIONS.find(({ value }) => value === statusParam)?.value ??
    DEFAULT_STATUS;

  const [searchText, setSearchText] = useState(searchTerm);
  // The last term this component put in (or read from) the URL.
  const appliedTerm = useRef(searchTerm);

  const applySearch = useDebouncedCallback((value: string) => {
    const term = value.trim();
    if (term === searchTerm) return;
    appliedTerm.current = term;
    updateParams({ searchTerm: term || null, page: null });
  }, 500);

  // Back/forward or the sidebar link changed the term: show it in the search
  // box too. Our own updates are skipped so they can't undo newer typing.
  useEffect(() => {
    if (searchTerm === appliedTerm.current) return;
    appliedTerm.current = searchTerm;
    applySearch.cancel();
    setSearchText(searchTerm);
  }, [searchTerm, applySearch]);

  const { data, isLoading, isFetching, isError, error } =
    useGetSubscribersQuery({
      page,
      limit,
      status,
      ...(searchTerm ? { searchTerm } : {}),
    });

  const isFiltered = Boolean(searchTerm) || status !== DEFAULT_STATUS;

  let emptyText;
  if (isFetching) {
    emptyText = <div className="h-32" />;
  } else if (isError) {
    emptyText = <Empty message={errorModification(error)} className="my-8" />;
  } else {
    emptyText = (
      <Empty
        message={isFiltered ? "No subscribers found" : "No subscribers yet"}
        className="my-8"
      />
    );
  }

  return (
    <div className="space-y-5">
      <SubscriberStats
        counts={isError ? undefined : data?.data?.statusCounts}
        loading={isLoading}
      />

      <div className="bg-section-bg rounded-lg">
        {/* Filter Bar */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 px-2 pt-2">
          <Select
            value={status}
            onChange={(value) =>
              updateParams({
                status: value === DEFAULT_STATUS ? null : value,
                page: null,
              })
            }
            options={STATUS_FILTER_OPTIONS}
            aria-label="Filter by status"
            suffixIcon={<ChevronDownIcon className="size-4 text-orange-400" />}
            popupMatchSelectWidth={false}
            className="[&_.ant-select-selector]:!rounded-lg [&_.ant-select-selector]:!border-[#E2BFB5] [&_.ant-select-selector]:!px-4 [&_.ant-select-selector]:!py-1.5"
          />

          <Input
            value={searchText}
            onChange={(e) => {
              setSearchText(e.target.value);
              applySearch(e.target.value);
            }}
            prefix={<Search size={18} />}
            placeholder="Search email, phone, county..."
            allowClear
            className="!max-w-72 h-9 !bg-[#F7F6F4]"
          />
        </div>

        <DataTable
          columns={columns}
          data={isError ? [] : data?.data?.subscribers ?? []}
          // The API caps the limit, so prefer the one it actually used.
          pageSize={data?.meta?.limit ?? Number(limit)}
          total={isError ? 0 : data?.meta?.total}
          isLoading={isFetching}
          emptyText={emptyText}
        />
      </div>
    </div>
  );
};

export default SubscribersTable;
