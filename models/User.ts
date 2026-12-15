/**
 * @file models/User.ts
 * @description Defines the Mongoose User model mapped to Auth.js's users collection with StudyBuddy profile fields.
 * @usedBy app/api/profile/route.ts, app/profile/page.tsx
 */
import mongoose, { Schema, Document, Model } from "mongoose";

export interface IUser extends Document {
  _id: mongoose.Types.ObjectId;
  // Managed by Auth.js
  name?: string;
  email: string;
  image?: string;
  emailVerified?: Date | null;
  // Managed by StudyBuddy (Phase 2)
  bio: string;
  studyStreak: number;
  totalFocusMinutes: number;
  lastStudiedAt: Date | null;
}

const UserSchema = new Schema<IUser>(
  {
    name: { type: String },
    email: { type: String, required: true, unique: true },
    image: { type: String },
    emailVerified: { type: Date, default: null },

    bio: { type: String, default: "", maxlength: 160 },
    studyStreak: { type: Number, default: 0 },
    totalFocusMinutes: { type: Number, default: 0 },
    lastStudiedAt: { type: Date, default: null },
  },
  {
    // Points directly to the collection created by @auth/mongodb-adapter
    collection: "users",
    timestamps: true,
  }
);

// Prevent OverwriteModelError during Next.js hot reloads
const User: Model<IUser> =
  mongoose.models.User || mongoose.model<IUser>("User", UserSchema);

export default User;