import mongoose, { Document, Schema } from 'mongoose';

export const REPORT_REASONS = ['fraud', 'wrong_info', 'animal_welfare', 'already_sold', 'duplicate', 'other'] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];
export type ReportStatus = 'open' | 'dismissed' | 'actioned';

/** A signed-in user's report about a marketplace listing, reviewed by an admin. */
export interface IListingReport extends Document {
  listingId: mongoose.Types.ObjectId;
  sellerId: string;
  reporterId: string;
  reason: ReportReason;
  details?: string;
  status: ReportStatus;
  adminNote?: string;
  resolvedBy?: string;
  resolvedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const ListingReportSchema = new Schema<IListingReport>(
  {
    listingId: { type: Schema.Types.ObjectId, required: true, ref: 'MarketplaceListing', index: true },
    sellerId: { type: String, required: true, index: true },
    reporterId: { type: String, required: true, index: true },
    reason: { type: String, required: true, enum: REPORT_REASONS },
    details: { type: String, trim: true, maxlength: 1000 },
    status: { type: String, enum: ['open', 'dismissed', 'actioned'], default: 'open', index: true },
    adminNote: { type: String, trim: true, maxlength: 500 },
    resolvedBy: { type: String },
    resolvedAt: { type: Date },
  },
  { timestamps: true }
);

// One report per user per listing.
ListingReportSchema.index({ listingId: 1, reporterId: 1 }, { unique: true });

const ListingReport =
  mongoose.models.ListingReport || mongoose.model<IListingReport>('ListingReport', ListingReportSchema);

export default ListingReport;
