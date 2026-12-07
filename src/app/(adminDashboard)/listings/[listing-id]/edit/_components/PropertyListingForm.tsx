"use client";
import { useEffect } from "react";
import { useForm, FormProvider, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import {
  propertyListingSchema,
  type PropertyListingFormValues,
} from "./config/property-listing.schema";
import { PropertyTypeSection } from "./sections/PropertyTypeSection";
import { PropertyOwnershipSection } from "./sections/PropertyOwnershipSection";
import { BasicInformationSection } from "./sections/BasicInformationSection";
import { PropertySpecificationsSection } from "./sections/PropertySpecificationsSection";
import { MajorComponentsSection } from "./sections/MajorComponentsSection";
import { HoaInformationSection } from "./sections/HoaInformationSection";
import { ClosingPreferencesSection } from "./sections/ClosingPreferencesSection";
import { PropertyPhotosSection } from "./sections/PropertyPhotosSection";
import { DocumentsSection } from "./sections/DocumentsSection";
import { Loader2 } from "lucide-react";
import SelectLocationInMap from "./sections/SelectLocationInMap";

const EMPTY_LISTING_VALUES: Partial<PropertyListingFormValues> = {
  propertyType: "Residential",
  ownership: "own",
  hasHoa: "no",
  useType: undefined,
  useTypeOther: undefined,
  location: undefined,
  streetAddress: "",
  state: "",
  county: "",
  countyType: "",
  city: "",
  zipCode: "",
  parcelIds: "",
  buyItNowPrice: undefined,
  arv: undefined,
  marketingDescription: "",
  utilities: undefined,
  specifications: {},
  roofMaterial: undefined,
  roofAge: undefined,
  heatingSystem: undefined,
  heatingAge: undefined,
  cooling: undefined,
  coolingAge: undefined,
  waterHeating: undefined,
  waterHeatingAge: undefined,
  water: undefined,
  sewer: undefined,
  foundation: undefined,
  otherUpdates: undefined,
  roofMaterialOther: undefined,
  heatingSystemOther: undefined,
  coolingOther: undefined,
  waterHeatingOther: undefined,
  waterOther: undefined,
  sewerOther: undefined,
  foundationOther: undefined,
  hoaAmount: undefined,
  hoaFrequency: undefined,
  hoaIncludes: "",
  titleCompany: undefined,
  closingDate: "",
  photos: [],
  documents: [],
  documentNames: [],
};

interface PropertyListingFormProps {
  defaultValues: Partial<PropertyListingFormValues>;
  onSubmit: (values: PropertyListingFormValues) => Promise<boolean | void>;
  onError?: (errors: any) => void;
  onCancel: () => void;
}

function getInitialValues(
  defaultValues?: Partial<PropertyListingFormValues>,
): Partial<PropertyListingFormValues> {
  return {
    ...EMPTY_LISTING_VALUES,
    ...(defaultValues ?? {}),
  };
}

// Admin edit of an existing listing. Same sections, rules and order as the
// seller website's form (better-off-market: user/my-listings/property-listing).
export function PropertyListingForm({
  defaultValues,
  onSubmit,
  onError,
  onCancel,
}: PropertyListingFormProps) {
  const methods = useForm<PropertyListingFormValues>({
    // @ts-ignore
    resolver: zodResolver(propertyListingSchema),
    mode: "onBlur",
    defaultValues: getInitialValues(defaultValues),
  });

  useEffect(() => {
    methods.reset(getInitialValues(defaultValues));
  }, [defaultValues, methods]);

  const {
    handleSubmit,
    reset,
    formState: { isSubmitting },
  } = methods;
  const propertyType = useWatch({
    control: methods.control,
    name: "propertyType",
  });

  const handleFormSubmit = async (values: PropertyListingFormValues) => {
    const success = await onSubmit(values);
    // Keep the saved values so the form isn't dirty if navigation is slow.
    if (success) reset(values);
  };

  return (
    <FormProvider {...methods}>
      <form
        // @ts-ignore
        onSubmit={handleSubmit(handleFormSubmit, onError)}
        className="space-y-6"
      >
        <PropertyTypeSection />
        <PropertyOwnershipSection />
        <BasicInformationSection />
        <SelectLocationInMap />
        <PropertySpecificationsSection />
        {propertyType !== "Land" && <MajorComponentsSection />}
        <HoaInformationSection />
        <ClosingPreferencesSection />
        <PropertyPhotosSection />
        <DocumentsSection />

        <div className="flex items-center justify-end gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            disabled={isSubmitting}
            className="cursor-pointer px-8 py-5 text-sm font-semibold"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={isSubmitting}
            className="bg-main-color hover:bg-main-color/90 cursor-pointer px-8 py-5 text-sm font-semibold text-white"
          >
            {isSubmitting ? (
              <span className="flex items-center gap-2">
                <Loader2 className="size-4 animate-spin" />
                Updating...
              </span>
            ) : (
              "Update Listing"
            )}
          </Button>
        </div>
      </form>
    </FormProvider>
  );
}
