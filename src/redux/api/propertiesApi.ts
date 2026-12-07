import { tagTypes } from "../tagTypes";
import { baseApi } from "./baseApi";

const propertyApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    createProperty: build.mutation({
      query: (data) => ({
        url: "/properties",
        method: "POST",
        body: data,
      }),
      invalidatesTags: [tagTypes.property],
    }),
    getProperties: build.query({
      query: (params) => ({
        url: "/properties/dashboard",
        method: "GET",
        params,
      }),
      providesTags: [tagTypes.property],
    }),
    getPropertiesForWeb: build.query({
      query: (params) => ({
        url: "/properties/web-content",
        method: "GET",
        params,
      }),
    }),
    getMyListings: build.query({
      query: (params) => ({
        url: "/properties/my-listing",
        method: "GET",
        params,
      }),
      providesTags: [tagTypes.property],
    }),
    getPriceDroppedProperties: build.query({
      query: (params) => ({
        url: "/properties/price-dropped",
        method: "GET",
        params,
      }),
      providesTags: [tagTypes.property],
    }),
    getSellerProperties: build.query({
      query: ({ id, ...params }) => ({
        url: `/properties/seller/${id}/dashboard`,
        method: "GET",
        params,
      }),
      providesTags: [tagTypes.property],
    }),
    getSingleProperty: build.query({
      query: (id) => ({
        url: `/properties/${id}`,
        method: "GET",
      }),
      providesTags: [tagTypes.property],
    }),
    updateProperty: build.mutation({
      query: ({ id, ...data }) => ({
        url: `/properties/${id}`,
        method: "PATCH",
        body: data,
      }),
      invalidatesTags: [tagTypes.property],
    }),
    // Full listing edit (admin "Edit Listing" form). Same multipart request as
    // the seller website: FormData with "data" (JSON) + "photos"/"documents".
    updatePropertyListing: build.mutation({
      query: ({ id, formData }: { id: string; formData: FormData }) => ({
        url: `/properties/${id}`,
        method: "PATCH",
        body: formData,
      }),
      invalidatesTags: [tagTypes.property],
    }),
    increaseViewCount: build.mutation({
      query: (id) => ({
        url: `/properties/increase-views/${id}`,
        method: "PATCH",
      }),
      invalidatesTags: [tagTypes.property],
    }),

    increaseRSVPCount: build.mutation({
      query: (id) => ({
        url: `/properties/increase-rsvp/${id}`,
        method: "PATCH",
      }),
      invalidatesTags: [tagTypes.property],
    }),

    deleteProperty: build.mutation({
      query: (id) => ({
        url: `/properties/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: [tagTypes.property],
    }),

    approveProperty: build.mutation({
      query: (id) => ({
        url: `/properties/approve/${id}`,
        method: "PATCH",
      }),
      invalidatesTags: [tagTypes.property],
    }),
    rejectProperty: build.mutation({
      query: (id) => ({
        url: `/properties/reject/${id}`,
        method: "PATCH",
      }),
      invalidatesTags: [tagTypes.property],
    }),
  }),
});

export const {
  useCreatePropertyMutation,
  useGetPropertiesQuery,
  useGetPropertiesForWebQuery,
  useGetPriceDroppedPropertiesQuery,
  useGetMyListingsQuery,
  useGetSinglePropertyQuery,
  useGetSellerPropertiesQuery,
  useUpdatePropertyMutation,
  useUpdatePropertyListingMutation,
  useDeletePropertyMutation,
  useIncreaseViewCountMutation,
  useIncreaseRSVPCountMutation,
  useApprovePropertyMutation,
  useRejectPropertyMutation   
} = propertyApi;
