"use client";
import { Controller, useFormContext } from "react-hook-form";
import type { PropertyListingFormValues } from "../config/property-listing.schema";
import { FileText as DocIcon } from "lucide-react";
import { CheckCircleIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const formatFileSize = (bytes: number) => `${(bytes / (1024 * 1024)).toFixed(1)} MB`;

export function DocumentsSection() {
  const {
    control,
    watch,
    setValue,
    formState: { errors },
  } = useFormContext<PropertyListingFormValues>();
  // Public name per document, by the same index as `documents`.
  const documentNames = watch("documentNames") ?? [];

  return (
    <section className="rounded-lg border border-gray-200 bg-white p-6">
      <Controller
        name="documents"
        control={control}
        render={({ field }) => {
          const files = ((field.value ?? []) as Array<File | string>) || [];

          // Keep documentNames lined up with documents on add and remove.
          const namesFor = (count: number) =>
            Array.from({ length: count }, (_, i) => documentNames[i] ?? "");

          const addFiles = (newFiles: FileList) => {
            const added = Array.from(newFiles);
            field.onChange([...files, ...added]);
            setValue("documentNames", [
              ...namesFor(files.length),
              ...added.map(() => ""),
            ]);
          };
          const removeFile = (index: number) => {
            field.onChange(files.filter((_, i) => i !== index));
            setValue(
              "documentNames",
              namesFor(files.length).filter((_, i) => i !== index),
            );
          };
          const setName = (index: number, value: string) => {
            const next = namesFor(files.length);
            next[index] = value;
            setValue("documentNames", next, { shouldDirty: true });
          };

          return (
            <>
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <DocIcon className="text-main-color" />
                  <h2 className="text-xl font-semibold text-main-color">
                    Documents
                  </h2>
                </div>
                <label className="flex cursor-pointer items-center gap-1 text-sm font-medium text-main-color">
                  <PlusIcon className="size-4" />
                  Add Document
                  <input
                    type="file"
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files?.length) addFiles(e.target.files);
                      // Allow picking the same file again after removing it.
                      e.target.value = "";
                    }}
                  />
                </label>
              </div>

              <div className="space-y-3">
                {files.map((file, index) => {
                  const isExistingFile = typeof file === "string";
                  const fileUrl = isExistingFile ? file : "";
                  const fileLabel = isExistingFile
                    ? file.split("/").pop() || "Uploaded document"
                    : file.name;
                  const fileMeta = isExistingFile
                    ? "Existing file"
                    : `${formatFileSize(file.size)} • Just now`;

                  const nameError = (
                    errors.documentNames as
                      | Array<{ message?: string } | undefined>
                      | undefined
                  )?.[index]?.message;

                  return (
                    <div
                      key={index}
                      className="space-y-3 rounded-lg bg-gray-50 p-3"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="flex size-9 items-center justify-center rounded-md bg-green-50 text-green-600">
                            <CheckCircleIcon className="size-4" />
                          </span>
                          <div>
                            {isExistingFile ? (
                              <a
                                href={fileUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-sm font-medium text-[#191C1E] underline-offset-2 hover:underline"
                              >
                                {fileLabel}
                              </a>
                            ) : (
                              <p className="text-sm font-medium text-[#191C1E]">
                                {fileLabel}
                              </p>
                            )}
                            <p className="text-xs text-gray-400">{fileMeta}</p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeFile(index)}
                          className="text-red-500 hover:text-red-700 cursor-pointer duration-300   transform-active:scale-95 "
                        >
                          <Trash2Icon className="size-4" />
                        </button>
                      </div>

                      <div>
                        <Label
                          htmlFor={`document-name-${index}`}
                          className="mb-1.5 text-sm font-medium text-[#191C1E]"
                        >
                          Document Name (Public View):
                        </Label>
                        <Input
                          id={`document-name-${index}`}
                          value={documentNames[index] ?? ""}
                          onChange={(e) => setName(index, e.target.value)}
                          maxLength={100}
                          placeholder="e.g. Inspection Report"
                          className={`bg-white py-5 rounded-md ${nameError ? "border-red-400" : "border-[#E2E8F0]"}`}
                        />
                        {nameError ? (
                          <p className="mt-1 text-xs text-red-500">{nameError}</p>
                        ) : (
                          <p className="mt-1 text-xs text-gray-400">
                            Buyers see this name. If left blank, they see the
                            file name.
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          );
        }}
      />
    </section>
  );
}
