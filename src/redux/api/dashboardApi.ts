import { IPageViews, IPageViewsRange } from "@/types";
import { IApiSingleDataResponse } from "@/types/api-response";
import { baseApi } from "./baseApi";

const dashboardApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getDashboard: builder.query({
      query: () => ({
        url: "/dashboard/analytics",
        method: "GET",
      }),
    }),
    // Visits to the user website, counted by the website itself. No range =
    // all time.
    getPageViews: builder.query<
      IApiSingleDataResponse<IPageViews>,
      IPageViewsRange | void
    >({
      query: (range) => ({
        url: "/dashboard/page-views",
        method: "GET",
        params: range || undefined,
      }),
    }),
  }),
});

export const { useGetDashboardQuery, useGetPageViewsQuery } = dashboardApi;
