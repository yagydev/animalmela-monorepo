/**
 * What someone has checked about an event with its organiser or an official source.
 * Every field is optional: an event without it is shown as "not yet verified".
 */
export type EventVerification = {
  /** confirmed | tentative | postponed | cancelled, as stated by the organiser. */
  eventStatus?: string;
  /** False when only the usual month is known. Defaults to true once eventStatus is "confirmed". */
  datesConfirmed?: boolean;
  organiserName?: string;
  officialSourceUrl?: string;
  registrationUrl?: string;
  entryFee?: string;
  hours?: string;
  contactPhone?: string;
  contactEmail?: string;
  lastVerified?: string;
  verifiedBy?: string;
};

export type CmsEventListItem = {
  _id?: string;
  id?: string;
  title?: string;
  slug?: string;
  description?: string;
  content?: string;
  date?: string;
  endDate?: string;
  featured?: boolean;
  location?: {
    name?: string;
    address?: string;
    city?: string;
    state?: string;
    pincode?: string;
  };
  image?: {
    url?: string;
    alt?: string;
  };
  status?: string;
  tags?: string[];
  verification?: EventVerification;
  melaMeta?: {
    mandi?: string;
    month?: string;
    focusType?: string;
    visitors?: number;
    isRecurring?: boolean;
    listingStatus?: string;
    source?: string;
  };
};
