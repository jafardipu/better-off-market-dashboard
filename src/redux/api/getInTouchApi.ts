import { ISubscriberList } from "@/types";
import { IApiResponse } from "@/types/api-response";
import { tagTypes } from "../tagTypes";
import { baseApi } from "./baseApi";

const getInTouchApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    createGetInTouch: builder.mutation({
      query: (data) => ({
        url: "/get-in-touch",
        method: "POST",
        body: data,
      }),
    }),
    // Params: page, limit, status ("active" | "unsubscribed" | "all"),
    // searchTerm, sortBy, sortOrder. Rows are in data.subscribers.
    getSubscribers: builder.query<
      IApiResponse<ISubscriberList>,
      Record<string, string>
    >({
      query: (params) => ({
        url: "/get-in-touch",
        method: "GET",
        params,
      }),
      providesTags: [tagTypes.subscribers],
    }),
  }),
});

export const { useCreateGetInTouchMutation, useGetSubscribersQuery } =
  getInTouchApi;
