"use client";
import { useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Skeleton } from "antd";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import type { ZodError } from "zod";
import {
  useGetSinglePropertyQuery,
  useUpdatePropertyListingMutation,
} from "@/redux/api/propertiesApi";
import { errorModification } from "@/lib/errors/errorModification";
import { zodFormErrorModification } from "@/lib/errors/zodFormErrorModification";
import { PropertyListingForm } from "./PropertyListingForm";
import type { PropertyListingFormValues } from "./config/property-listing.schema";
import {
  COUNTY_DATA,
  type CountyType,
} from "./form-fields/CountySelectorForListing";

// Mirrors the seller website's PropertyListingContainer (better-off-market:
// user/my-listings/property-listing). Keep the mapping and the request format
// in step with it: the backend expects the same multipart body from both.

function resolveCountyType(
  county?: string,
  countyType?: string,
): CountyType | "" {
  if (countyType === "OHIO" || countyType === "KENTUCKY") return countyType;
  if (!county) return "";

  for (const [type, counties] of Object.entries(COUNTY_DATA)) {
    if (counties.includes(county)) return type as CountyType;
  }

  return "";
}

const mapPropertyToFormValues = (
  property: Record<string, any>,
): Partial<PropertyListingFormValues> => ({
  propertyType: property?.propertyType ?? "Residential",
  useType: property?.useType ?? undefined,
  useTypeOther: property?.useTypeOther ?? undefined,
  ownership: property?.ownership ?? "own",
  location: property?.location ?? { type: "Point", coordinates: [0, 0] },
  streetAddress: property?.streetAddress ?? "",
  state: property?.state ?? "",
  county: property?.county ?? "",
  countyType: resolveCountyType(property?.county, property?.countyType),
  city: property?.city ?? "",
  zipCode: property?.zipCode ?? "",
  parcelIds: property?.parcelIds ?? "",
  listingPrice: property?.listingPrice ?? 0,
  buyItNowPrice: property?.buyItNowPrice ?? undefined,
  arv: property?.arv ?? undefined,
  marketingDescription: property?.marketingDescription ?? "",
  utilities: property?.utilities ?? undefined,
  specifications: property?.specifications ?? {},
  roofMaterial: property?.roofMaterial ?? undefined,
  roofAge: property?.roofAge ?? undefined,
  heatingSystem: property?.heatingSystem ?? undefined,
  heatingAge: property?.heatingAge ?? undefined,
  cooling: property?.cooling ?? undefined,
  coolingAge: property?.coolingAge ?? undefined,
  waterHeating: property?.waterHeating ?? undefined,
  waterHeatingAge: property?.waterHeatingAge ?? undefined,
  water: property?.water ?? undefined,
  sewer: property?.sewer ?? undefined,
  foundation: property?.foundation ?? undefined,
  otherUpdates: property?.otherUpdates ?? undefined,
  roofMaterialOther: property?.roofMaterialOther ?? undefined,
  heatingSystemOther: property?.heatingSystemOther ?? undefined,
  coolingOther: property?.coolingOther ?? undefined,
  waterHeatingOther: property?.waterHeatingOther ?? undefined,
  waterOther: property?.waterOther ?? undefined,
  sewerOther: property?.sewerOther ?? undefined,
  foundationOther: property?.foundationOther ?? undefined,
  hasHoa: property?.hasHoa ?? "no",
  hoaAmount: property?.hoaAmount ?? undefined,
  hoaFrequency: property?.hoaFrequency || undefined,
  hoaIncludes: property?.hoaIncludes ?? "",
  titleCompany: property?.titleCompany ?? undefined,
  closingDate: property?.closingDate ?? "",
  photos: Array.isArray(property?.photos) ? property.photos : [],
  documents: Array.isArray(property?.documents)
    ? property.documents.map((doc: any) => doc?.url ?? doc?.name ?? "")
    : [],
  documentNames: Array.isArray(property?.documents)
    ? property.documents.map((doc: any) => doc?.name ?? "")
    : [],
});

// Editing must never change who owns the listing or where it is in review.
const PROTECTED_FIELDS = [
  "seller",
  "status",
  "isApproved",
  "approvalStatus",
  "isDeleted",
] as const;

export default function EditListingContainer({
  propertyId,
}: {
  propertyId: string;
}) {
  const router = useRouter();
  const { data, isLoading, isError } = useGetSinglePropertyQuery(propertyId, {
    skip: !propertyId,
    // Always edit the latest saved version, not a cached copy.
    refetchOnMountOrArgChange: true,
  });
  const [updatePropertyListing] = useUpdatePropertyListingMutation();

  const property = data?.data;
  const defaultValues = useMemo(
    () => (property ? mapPropertyToFormValues(property) : undefined),
    [property],
  );

  // Back to where the admin opened the editor (Listings or the listing's
  // page). Opened directly in a new tab: go to Listings.
  const goBack = () => {
    if (window.history.length > 1) router.back();
    else router.push("/listings");
  };

  const handleSubmit = async (values: PropertyListingFormValues) => {
    try {
      const formData = new FormData();

      // Ordered photo plan so the update keeps the admin's drag order.
      // Existing images stay as URLs; new uploads are File slots by index.
      const photoOrder: Array<
        { type: "url"; url: string } | { type: "file"; index: number }
      > = [];
      const existingPhotoUrls: string[] = [];
      const uploadedPhotos: File[] = [];

      for (const photo of values.photos ?? []) {
        if (typeof photo === "string" && photo.trim()) {
          existingPhotoUrls.push(photo);
          photoOrder.push({ type: "url", url: photo });
        } else if (photo instanceof File) {
          const index = uploadedPhotos.length;
          uploadedPhotos.push(photo);
          photoOrder.push({ type: "file", index });
        }
      }

      // Each document carries its public name (blank = use the file name).
      // Names travel in two arrays, in the same order as `documents`
      // (existing URLs) and the uploaded "documents" files.
      const uploadedDocuments: File[] = [];
      const uploadedDocumentNames: string[] = [];
      const existingDocumentUrls: string[] = [];
      const documentNames: string[] = [];
      (values.documents ?? []).forEach((doc, index) => {
        const name = values.documentNames?.[index]?.trim() ?? "";
        if (doc instanceof File) {
          uploadedDocuments.push(doc);
          uploadedDocumentNames.push(name);
        } else if (typeof doc === "string" && doc.trim()) {
          existingDocumentUrls.push(doc);
          documentNames.push(name);
        }
      });

      const {
        photos: _photos,
        documents: _documents,
        documentNames: _documentNames,
        ...rest
      } = values;
      const payload: Record<string, unknown> = { ...rest };
      PROTECTED_FIELDS.forEach((key) => delete payload[key]);

      formData.append(
        "data",
        JSON.stringify({
          ...payload,
          photos: existingPhotoUrls,
          photoOrder,
          documents: existingDocumentUrls,
          documentNames,
          uploadedDocumentNames,
        }),
      );

      uploadedPhotos.forEach((file) => formData.append("photos", file));
      uploadedDocuments.forEach((file) => formData.append("documents", file));

      await updatePropertyListing({ id: propertyId, formData }).unwrap();
      toast.success("Listing updated successfully.");
      goBack();
      return true;
    } catch (err) {
      toast.error(errorModification(err));
    }
  };

  const handleError = (err: ZodError) => {
    toast.error(zodFormErrorModification(err));
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton active paragraph={{ rows: 2 }} />
        <Skeleton active paragraph={{ rows: 6 }} />
        <Skeleton active paragraph={{ rows: 6 }} />
      </div>
    );
  }

  if (isError || !property || !defaultValues) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-24 text-center">
        <h2 className="text-xl font-semibold text-[#191C1E]">
          Listing not found
        </h2>
        <p className="text-sm text-gray-500">
          It may have been deleted, or the link is wrong.
        </p>
        <Link
          href="/listings"
          className="rounded-md bg-main-color px-5 py-2 text-sm font-medium text-white hover:opacity-90"
        >
          Back to Listings
        </Link>
      </div>
    );
  }

  if (property?.isDeleted) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-24 text-center">
        <h2 className="text-xl font-semibold text-[#191C1E]">
          This listing was deleted
        </h2>
        <p className="text-sm text-gray-500">
          Deleted listings can be viewed but not edited.
        </p>
        <Link
          href={`/listings/${propertyId}`}
          className="rounded-md bg-main-color px-5 py-2 text-sm font-medium text-white hover:opacity-90"
        >
          View listing
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <button
          type="button"
          onClick={goBack}
          className="mb-3 flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700"
        >
          <ArrowLeft className="size-4" />
          Back
        </button>
        <h1 className="lg:text-3xl md:text-2xl text-xl font-semibold text-[#191C1E]">
          Edit Listing
        </h1>
        <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2 rounded-lg border border-[#E2E8F0] bg-gray-50 px-4 py-3 text-sm">
          <span className="text-gray-500">
            Seller:{" "}
            <span className="font-medium text-[#191C1E]">
              {property?.seller?.name ?? "Unknown"}
            </span>
          </span>
          <span className="text-gray-500">
            Status:{" "}
            <span className="rounded-full bg-[#E0EEFF] px-3 py-0.5 font-medium text-main-color">
              {property?.status ?? "—"}
            </span>
          </span>
          <span className="text-xs text-gray-400">
            Editing does not change the seller or the status.
          </span>
        </div>
      </div>

      <PropertyListingForm
        key={propertyId}
        defaultValues={defaultValues}
        onSubmit={handleSubmit}
        onError={handleError}
        onCancel={goBack}
      />
    </div>
  );
}
