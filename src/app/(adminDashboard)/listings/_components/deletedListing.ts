// "Deleted" listings tab. The backend soft-deletes listings (isDeleted: true)
// and returns them for `GET /properties/dashboard?status=Deleted`; the count is
// `statusCounts.Deleted`. A deleted listing keeps its last status.
export const DELETED_TAB = "Deleted";

const formatDate = (value?: string | null) =>
  value
    ? new Date(value).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "";

/** e.g. "Deleted by the seller on Dec 7, 2026". Parts the backend didn't record are left out. */
export function describeDeletion(property: {
  deletedAt?: string | null;
  deletedBy?: string | null;
}) {
  const by =
    property?.deletedBy === "seller"
      ? " by the seller"
      : property?.deletedBy === "admin"
        ? " by an admin"
        : "";
  const on = property?.deletedAt ? ` on ${formatDate(property.deletedAt)}` : "";
  return `Deleted${by}${on}`;
}
