import React from "react";
import SubscribersTable from "./_components/SubscribersTable";

export default function SubscribersPage() {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="md:text-3xl text-xl font-semibold text-text-color mb-1">
          Subscribers
        </h1>
        <p className="text-[#565E74] md:text-base text-sm font-normal">
          People signed up on the website for new-listing alerts.
        </p>
      </div>
      <SubscribersTable />
    </div>
  );
}
