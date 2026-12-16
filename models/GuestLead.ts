/**
 * @file models/GuestLead.ts
 * @description Defines the Mongoose GuestLead model storing unverified recruiter/guest visit metadata in the guest_leads collection.
 * @usedBy auth.ts
 */
import mongoose, { Schema, Document, Model } from "mongoose";

export interface IGuestLead extends Document {
  _id: mongoose.Types.ObjectId;
  guestId: string;
  name: string;
  email: string;
  ipAddress: string;
  userAgent: string;
  createdAt: Date;
  updatedAt: Date;
}

const GuestLeadSchema = new Schema<IGuestLead>(
  {
    guestId: {
      type: String,
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 160,
      index: true,
    },
    ipAddress: {
      type: String,
      trim: true,
      default: "unknown",
    },
    userAgent: {
      type: String,
      trim: true,
      default: "",
      maxlength: 300,
    },
  },
  {
    collection: "guest_leads",
    timestamps: true,
  }
);

// Prevent OverwriteModelError during Next.js dev hot reloads
const GuestLead: Model<IGuestLead> =
  mongoose.models.GuestLead ||
  mongoose.model<IGuestLead>("GuestLead", GuestLeadSchema);

export default GuestLead;
