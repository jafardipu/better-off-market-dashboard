"use client";
import { useGetPageViewsQuery } from "@/redux/api/dashboardApi";
import { IPageViews } from "@/types";
import { Button, Skeleton } from "antd";
import moment from "moment";

const formatCount = (count: number) => count.toLocaleString("en-US");

// "2026-12-15" is a plain date: read and format it as UTC, or US time zones
// would show the day before.
const formatPlainDate = (date: string) => moment.utc(date).format("MMM D, YYYY");

// Loads its own data, so a failure here never hides the rest of the tab.
export function PageVisitsCard() {
  const { data, isFetching, isError, refetch } = useGetPageViewsQuery(
    undefined,
    { refetchOnMountOrArgChange: true },
  );
  const pageViews = data?.data;

  let content;
  if (isFetching && !pageViews) {
    content = <Skeleton active className="mt-4" paragraph={{ rows: 9 }} />;
  } else if (isError || !pageViews) {
    content = (
      <div className="flex flex-col items-center gap-3 py-10 text-center">
        <p className="text-sm text-[#565E74]">Couldn&apos;t load visit counts</p>
        <Button onClick={() => refetch()}>Retry</Button>
      </div>
    );
  } else {
    content = <PageVisits pageViews={pageViews} />;
  }

  return (
    <div className="rounded-lg bg-white p-6 shadow-[0_10px_30px_0_rgba(15,23,42,0.05)]">
      <h2 className="text-xl font-semibold text-[#191C1E]">
        Website Page Visits
      </h2>
      {content}
    </div>
  );
}

function PageVisits({ pageViews }: { pageViews: IPageViews }) {
  const { total, countingSince, pages } = pageViews;

  return (
    <>
      <p className="mt-1 text-sm text-gray-500">
        {countingSince
          ? `Counting since ${formatPlainDate(countingSince)}`
          : "No visits counted yet"}
      </p>

      <p className="mt-6 text-sm text-[#565E74]">
        Total visits (whole website)
      </p>
      <p className="mt-1 text-3xl font-bold text-[#191C1E] sm:text-4xl">
        {formatCount(total)}
      </p>

      <ul className="mt-6 divide-y divide-gray-100 border-y border-gray-100">
        {pages.map(({ key, label, count }) => (
          <li key={key} className="flex items-center justify-between gap-4 py-3">
            <span className="text-sm text-gray-600">{label}</span>
            <span className="font-bold text-[#191C1E]">
              {formatCount(count)}
            </span>
          </li>
        ))}
      </ul>

      <p className="mt-4 text-xs text-gray-500">
        Each time a page is opened counts as one visit. Listing pages includes
        every property page.
      </p>
    </>
  );
}
