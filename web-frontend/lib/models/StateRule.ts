import mongoose, { Document, Schema } from 'mongoose';

export interface IStateRule extends Document {
  state: string;           // 'haryana' | 'up' | 'punjab' | 'bihar' etc.
  animalType?: string;     // 'cow' | 'buffalo' | 'bull' | null = all types
  rule: 'block_interstate_export' | 'require_purpose_declaration' | 'require_permit' | 'info_only';
  message: string;         // shown to seller/buyer in their language
  messageHi?: string;      // Hindi message
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const StateRuleSchema = new Schema<IStateRule>(
  {
    state: { type: String, required: true, lowercase: true, trim: true },
    animalType: { type: String, lowercase: true, trim: true, default: null },
    rule: {
      type: String,
      required: true,
      enum: ['block_interstate_export', 'require_purpose_declaration', 'require_permit', 'info_only'],
    },
    message: { type: String, required: true, maxlength: 500 },
    messageHi: { type: String, maxlength: 500 },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

StateRuleSchema.index({ state: 1, animalType: 1, active: 1 });

export default mongoose.models.StateRule ||
  mongoose.model<IStateRule>('StateRule', StateRuleSchema);
