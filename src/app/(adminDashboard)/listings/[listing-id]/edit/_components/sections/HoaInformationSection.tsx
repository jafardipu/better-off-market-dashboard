"use client";
import { Controller, useFormContext } from "react-hook-form";
import { Radio } from "antd";
import { Label } from "@/components/ui/label";
import { TextField } from "../form-fields/TextField";
import { SelectField } from "../form-fields/SelectField";
import { TextareaField } from "../form-fields/TextareaField";
import type { PropertyListingFormValues } from "../config/property-listing.schema";
import { HOA_FREQUENCY_OPTIONS } from "../config/property-type.config";
import { Users as PeopleIcon } from "lucide-react";

export function HoaInformationSection() {
  const {
    register,
    control,
    watch,
    formState: { errors },
  } = useFormContext<PropertyListingFormValues>();

  const hasHoa = watch("hasHoa");

  return (
    <section className="rounded-lg border border-gray-200 bg-white p-6">
      <div className="mb-5 flex items-center gap-2">
        <PeopleIcon  className="text-main-color size-5" />
        <h2 className="text-xl font-semibold text-[#191C1E]">
          HOA Information<span className="text-red-500">*</span>
        </h2>
      </div>

      <div className="grid gap-5 sm:grid-cols-3">
        <div>
          <Label className="mb-1.5 block text-sm font-medium text-[#191C1E]">
            HOA?
          </Label>
          <Controller
            name="hasHoa"
            control={control}
            render={({ field }) => (
              <Radio.Group
                value={field.value}
                onChange={(e) => field.onChange(e.target.value)}
                className="flex items-center gap-5 pt-1.5"
              >
                <Radio value="yes">Yes</Radio>
                <Radio value="no">No</Radio>
              </Radio.Group>
            )}
          />
        </div>

        <TextField
          label="Amount ($)"
          required={hasHoa === "yes"}
          type="number"
          step="0.01"
          placeholder="0"
          disabled={hasHoa === "no"}
          registration={register("hoaAmount")}
          error={errors.hoaAmount?.message}
        />

        <SelectField
          label="Paid"
          name="hoaFrequency"
          control={control}
          options={HOA_FREQUENCY_OPTIONS}
          required={hasHoa === "yes"}
          disabled={hasHoa === "no"}
          error={errors.hoaFrequency?.message}
        />
      </div>

      <div className="mt-5">
        <TextareaField
          label="Included in HOA"
          rows={2}
          placeholder="Pool, Clubhouse, Landscaping"
          disabled={hasHoa === "no"}
          registration={register("hoaIncludes")}
        />
      </div>
    </section>
  );
}
