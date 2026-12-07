"use client";
import { useParams } from "next/navigation";
import EditListingContainer from "./_components/EditListingContainer";

export default function EditListingPage() {
  const { "listing-id": propertyId } = useParams<{ "listing-id": string }>();

  return <EditListingContainer propertyId={propertyId} />;
}
