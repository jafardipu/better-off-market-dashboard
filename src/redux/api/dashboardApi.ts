import { IPageViews } from "@/types";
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
    // Visits to the user website, counted by the website itself.
    getPageViews: builder.query<IApiSingleDataResponse<IPageViews>, void>({
      query: () => ({
        url: "/dashboard/page-views",
        method: "GET",
      }),
    }),
  }),
});

export const { useGetDashboardQuery, useGetPageViewsQuery } = dashboardApi;
