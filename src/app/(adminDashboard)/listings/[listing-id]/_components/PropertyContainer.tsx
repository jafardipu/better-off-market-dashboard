import PropertyImages from "./PropertyImages";
import { PropertyInfo } from "./PropertyInfo";
import { Documents } from "./Documents";
import { LocationMap } from "./LocationMap";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { AdminDecisionCard } from "./AdminDecisionCard";
import { IPropertyResponse } from "@/types";
import { BasicPropertyDetails } from "./BasicPropertyDetails";
import ProfileCard from "@/components/shared/ProfileCard";
import { BuyerActivitySection } from "./BuyerActivitySection";
import { Trash2 } from "lucide-react";
import { describeDeletion } from "../../_components/deletedListing";

export default function PropertyContainer({
  property,
}: {
  property: IPropertyResponse;
}) {
  return (
    <div>
      {property?.isDeleted && (
        <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <Trash2 size={18} className="shrink-0" />
          <span className="font-semibold">{describeDeletion(property)}.</span>
          <span>
            Last status: {property?.status}. Buyers and the seller no longer
            see this listing.
          </span>
        </div>
      )}
      <PropertyImages
        propertyImages={property?.photos}
        propertyType={property?.propertyType}
        location={property?.location}
      />
      <div className="grid lg:grid-cols-6 gap-6 mt-4">
        <div className="lg:col-span-4 space-y-6">
          <BasicPropertyDetails property={property} />
          <PropertyInfo property={property} />
          {property?.documents?.length || property?.assignableContractFile ? (
            <Documents
              documents={property?.documents}
              assignableContractFile={property?.assignableContractFile}
            />
          ) : (
            ""
          )}
          <LocationMap
            lat={property?.location?.coordinates[1]}
            lng={property?.location?.coordinates[0]}
          />
        </div>
        <div className="lg:col-span-2 md:flex flex-wrap lg:flex-col gap-4 space-y-4">
          {/* A deleted listing can't be approved, edited or deleted again. */}
          {!property?.isDeleted && <AdminDecisionCard property={property} />}

          <ProfileCard seller={property?.seller} />
        </div>
      </div>

      {/* NEW FLOW: buyer activity on this listing (full width: wide table). */}
      {property?._id && (
        <div className="mt-6">
          <BuyerActivitySection propertyId={property._id} />
        </div>
      )}
    </div>
  );
}
