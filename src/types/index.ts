
export interface Conversation {
  id: string;
  name: string;
  initials: string;
  lastMessage: string;
  timestamp: string;
  unread?: boolean;
  online?: boolean;
}


export interface ChatThread {
  contact: ChatContact;
  dateLabel: string; // e.g. "JUNE 14, 2024"
  messages: ChatMessage[];
}

export type TStatus = "active" | "blocked";
export interface IUser {
  _id: string;
  name: string;
  email: string;
  phoneNumber?: string;
  location?: string;
  company?: string;
  bio?: string;
  status: TStatus;
  profile: string;
  createdAt: string;
}

export interface IDocument {
  _id: string;
  name: string;
  size: string;
  updated: string;
  url: string;
}

export interface ILocation {
  type: "Point";
  coordinates: [number, number];
}

export interface IOpenHouse {
  date?: string;
  startTime?: string;
  endTime?: string;
}


export type TPropertyStatus =
  | "Pending"
  | "Active"
  | "Under Contract"
  | "Sold"
  | "Rejected";

export interface IPropertyResponse {
  _id: string;
  status: TPropertyStatus;

  propertyType: string;
  useType?: string;
  useTypeOther?: string;

  // Ownership
  ownership: "own" | "assignable";
  assignableContractFile?: IDocument;

  location: ILocation;

  // Basic Information
  streetAddress: string;
  state: string;
  city: string;
  zipCode: string;
  county: string;
  parcelIds?: string;
  listingPrice: number;
  buyItNowPrice?: number;
  oldListingPrice?: number;
  arv?: number;
  marketingDescription: string;
  utilities?: string;

  // Property Specifications — dynamic, keyed by SpecField.name
  specifications: Record<string, string | number>;

  // Major Components & Ages
  roofMaterial?: string;
  roofMaterialOther?: string;
  roofAge?: number;
  heatingSystem?: string;
  heatingSystemOther?: string;
  heatingAge?: number;
  cooling?: string;
  coolingOther?: string;
  coolingAge?: number;
  waterHeating?: string;
  waterHeatingOther?: string;
  waterHeatingAge?: number;
  water?: string;
  waterOther?: string;
  sewer?: string;
  sewerOther?: string;
  foundation?: string;
  foundationOther?: string;
  otherUpdates?: string;

  // HOA
  hasHoa: "yes" | "no";
  hoaAmount?: number;
  hoaFrequency?: "Monthly" | "Quarterly" | "Annually";
  hoaIncludes?: string;

  // Closing
  titleCompany?: string;
  closingDate: string;

  // Files (S3 URLs after upload middleware)
  photos: string[];
  documents?: IDocument[];

  isDeleted: boolean;
  // Set by the backend when the listing is deleted (soft delete). Missing on
  // listings deleted before this was recorded. `status` keeps the status the
  // listing had when it was deleted.
  deletedAt?: string | null;
  deletedBy?: "seller" | "admin" | null;

  // utils properties
  totalViews: number;
  totalSaved: number;
  totalOffers: number;
  totalRsvp: number;

  openHouse: IOpenHouse;

  seller: IUser;

  // Usually present from Mongoose timestamps, add if your schema has `timestamps: true`
  createdAt: string;
  updatedAt: string;
}


// Property contract: saved when a seller marks a listing "Under Contract".
// Every key is always present; optional values are null.
export interface IPropertyContractProperty {
  _id: string;
  streetAddress: string;
  city: string;
  state: string;
  zipCode: string;
  county: string;
  propertyType: string;
  listingPrice: number;
  photos: string[];
  status: TPropertyStatus;
}

export interface IPropertyContractSeller {
  _id: string;
  name: string;
  email: string;
  phoneNumber: string | null;
  profile: string | null;
}

export interface IPropertyContract {
  _id: string;
  buyerName: string | null;
  // Stored as UTC midnight: format from the UTC date, never local time.
  closingDate: string | null;
  titleCompany: string | null;
  previousStatus: TPropertyStatus;
  createdAt: string;
  updatedAt: string;
  property: IPropertyContractProperty;
  // null when the seller's account record no longer exists.
  seller: IPropertyContractSeller | null;

  // NEW FLOW: buyer-contact certification and platform activity check.
  // Optional because contracts saved before this change don't have them.
  source?: TContractSource | null;
  // The accepted offer (id or populated) when source is "offer_accepted".
  offer?: string | { _id: string } | null;
  // Set when the buyer is a BetterOffMarket user; otherwise only buyerName
  // (typed by the seller) is known.
  buyer?: IBuyerActivityBuyer | null;
  buyerContactSource?: TBuyerContactSource | null;
  certifiedAt?: string | null;
  // This buyer's activity on this property.
  buyerActivity?: Partial<IBuyerActivityTimestamps> | null;
  hasPlatformActivity?: boolean;
  // The seller answered independent/unsure, but the buyer has activity on
  // this listing.
  needsReview?: boolean;
}

// NEW FLOW: buyer activity tracking.
// How the property went Under Contract.
export type TContractSource = "offer_accepted" | "manual";

// The seller's answer to how the buyer first contacted them. Missing on
// contracts submitted before the question existed.
export type TBuyerContactSource = "betteroffmarket" | "independent" | "unsure";

// The first time a buyer did each thing on a listing; null if never.
export interface IBuyerActivityTimestamps {
  firstViewedAt: string | null;
  firstSavedAt: string | null;
  firstRsvpAt: string | null;
  firstMessagedSellerAt: string | null;
  firstOfferSubmittedAt: string | null;
  firstNegotiationAt: string | null;
}

export interface IBuyerActivityBuyer {
  _id: string;
  name: string;
  email: string;
  phoneNumber?: string | null;
  profile?: string | null;
}

// One buyer + one listing.
export interface IBuyerActivity extends IBuyerActivityTimestamps {
  _id: string;
  createdAt: string;
  updatedAt: string;
  // null only if the account or listing record no longer exists.
  buyer: IBuyerActivityBuyer | null;
  // The stored buyer id, sent even when `buyer` is null (no user with that id
  // exists), so admins can trace the record. Missing on older backends.
  buyerId?: string | null;
  property: Pick<
    IPropertyContractProperty,
    "_id" | "streetAddress" | "city" | "state" | "zipCode" | "status" | "photos"
  > | null;
  seller: { _id: string; name: string; email: string } | null;
  // The property contract for this listing, if the seller submitted one.
  contract: {
    _id: string;
    buyerContactSource: TBuyerContactSource | null;
    certifiedAt: string | null;
    createdAt: string;
  } | null;
}

// Someone who filled in the website's "notify me about new listings" form.
// Not a user account.
export interface ISubscriber {
  _id: string;
  email: string;
  // Often "": the form no longer asks for it.
  firstName: string;
  counties: string[];
  propertyTypes: string[];
  // E.164, e.g. "+15135551234".
  phone: string | null;
  status: "active" | "unsubscribed";
  // "stopped" = replied STOP to a text, "none" = no phone.
  textAlerts: "on" | "stopped" | "none";
  // When they first subscribed.
  createdAt: string | null;
  updatedAt: string | null;
}

// `data` of GET /get-in-touch. statusCounts are always the overall totals,
// whatever the search or status filter.
export interface ISubscriberList {
  subscribers: ISubscriber[];
  statusCounts: { all: number; active: number; unsubscribed: number };
}

// Date filter of GET /dashboard/page-views: plain "YYYY-MM-DD" dates, both
// included.
export interface IPageViewsRange {
  from: string;
  to: string;
}

// `data` of GET /dashboard/page-views.
export interface IPageViews {
  total: number;
  // Plain date, "YYYY-MM-DD". null until the first visit is counted. Always
  // the first day ever counted, whatever the date filter.
  countingSince: string | null;
  // The date filter the API applied. null (or missing) = all time.
  from?: string | null;
  to?: string | null;
  // In display order, labels included.
  pages: { key: string; label: string; count: number }[];
}

export type OfferStatus =
  | "pending"
  | "countered"
  | "accepted"
  | "rejected"
  | "withdrawn";
export type OfferParty = "buyer" | "seller";

export interface IOfferTerms {
  offerAmount: number;
  earnestMoney: number;
  financingType: string;
  otherFinancingType?: string;
  financingTerms?: string;

  closingCostOption: string;
  sellerContribution?: number;

  inspectionContingency: "yes" | "no";
  inspectionDays?: number;
  appraisalContingency: "yes" | "no";
  // appraisalDays?: number;

  hasAgent: "yes" | "no";
  agentName?: string;
  brokerageName?: string;
  commission?: string;
  paidBy?: OfferParty;

  personalPropertyIncluded?: string;
  itemsToBeRemoved?: string;

  titleCompany?: string;
  closingDate?: string;
  possession?: string;
  sellerPostClosingDays?: number;

  additionalTerms?: string;
  notesToSeller?: string;
  createdAt: Date;
}

export interface IOfferHistoryEntry extends IOfferTerms {
  round: number;
  madeBy: OfferParty;
  madeByUser: IUser | string;
  createdAt: Date;
  status: OfferStatus;
}

export interface IOffer {
  _id: string;
  property: IPropertyResponse | null;
  buyer: IUser;
  seller: IUser;

  status: OfferStatus;
  currentRound: number;
  lastActionBy: OfferParty;

  currentTerms: IOfferTerms; // latest terms on the table, whoever proposed them
  history: IOfferHistoryEntry[]; // full audit trail, oldest first

  supportingDocuments: IDocument[];

  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}


export interface IReview {
  _id: string;
  user: IUser;
  seller: string;
  property: string;
  rating: number;
  review: string;
  createdAt: string;
}

export interface IRatingBreakdown {
  star: number;
  count: number;
}
export interface IReviewSummary {
  avgRating: number;
  totalReviews: number;
  ratingBreakdown: IRatingBreakdown[];
}

export interface ISellerReviewData {
  data: IReview[];
  meta: IMetaData;
  summary: IReviewSummary;
}

export interface IMetaData {
  limit: number;
  page: number;
  total: number;
  totalPage: number;
}


// types/chat.ts (add/update)
export interface ChatParty {
  id: string;
  name: string;
  profile: string | null;
}

export interface ChatContact {
  id: string;
  partyA: ChatParty;
  partyB: ChatParty;
}

export interface ChatMessage {
  id: string;
  sender: string; // user id
  receiver: string; // user id
  text: string;
  images: string[];
  seen: boolean;
  createdAt: string;
}