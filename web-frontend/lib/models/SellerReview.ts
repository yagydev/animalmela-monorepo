import mongoose, { Document, Schema } from 'mongoose';

/**
 * A buyer's rating of a livestock seller. Only allowed once the buyer has a lead
 * on one of the seller's listings that the seller marked contacted or closed —
 * so every rating comes from a real enquiry. One review per buyer per seller
 * (re-submitting updates it), which limits sock-puppet inflation.
 */
export interface ISellerReview extends Document {
  sellerId: string;
  buyerId: string;
  buyerName: string;
  leadId: mongoose.Types.ObjectId;
  listingId: mongoose.Types.ObjectId;
  rating: number;
  comment?: string;
  /** Set by an admin to remove abusive reviews from the public average. */
  hidden: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const SellerReviewSchema = new Schema<ISellerReview>(
  {
    sellerId: { type: String, required: true, index: true },
    buyerId: { type: String, required: true, index: true },
    buyerName: { type: String, required: true, trim: true, maxlength: 120 },
    leadId: { type: Schema.Types.ObjectId, required: true, ref: 'LivestockLead' },
    listingId: { type: Schema.Types.ObjectId, required: true, ref: 'MarketplaceListing' },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, trim: true, maxlength: 1000 },
    hidden: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

SellerReviewSchema.index({ sellerId: 1, buyerId: 1 }, { unique: true });
SellerReviewSchema.index({ sellerId: 1, hidden: 1, createdAt: -1 });

const SellerReview =
  mongoose.models.SellerReview || mongoose.model<ISellerReview>('SellerReview', SellerReviewSchema);

export default SellerReview;
