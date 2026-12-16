/**
 * @file models/Room.ts
 * @description Defines the Mongoose Room schema with captain ownership, guest metadata, solo/expiry timers, and participant stay timestamps.
 * @usedBy features/rooms/server/roomService.ts
 */
import mongoose, { Schema, Document, Model } from "mongoose";

export type RoomStatus = "active" | "ended";

export interface IRoomParticipant {
  userId: mongoose.Types.ObjectId;
  name: string;
  image: string;
  isGuest: boolean;
  joinedAt: Date;
  leftAt: Date | null;
}

export interface IRoom extends Document {
  _id: mongoose.Types.ObjectId;
  roomId: string;
  name: string;
  topic: string;
  captainId: mongoose.Types.ObjectId;
  isPrivate: boolean;
  isGuestRoom: boolean;
  status: RoomStatus;
  soloSince: Date | null;
  pendingEndAt: Date | null;
  lastHeartbeatAt: Date;
  expiresAt: Date;
  endedAt: Date | null;
  participants: IRoomParticipant[];
  createdAt: Date;
  updatedAt: Date;
}

const RoomParticipantSchema = new Schema<IRoomParticipant>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    name: {
      type: String,
      trim: true,
      default: "",
    },
    image: {
      type: String,
      trim: true,
      default: "",
    },
    isGuest: {
      type: Boolean,
      default: false,
    },
    joinedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    leftAt: {
      type: Date,
      default: null,
    },
  },
  { _id: false }
);

const RoomSchema = new Schema<IRoom>(
  {
    roomId: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, "Room name is required"],
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    topic: {
      type: String,
      trim: true,
      maxlength: 80,
      default: "Quiet collaborative study",
    },
    captainId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    isPrivate: {
      type: Boolean,
      default: false,
      index: true,
    },
    isGuestRoom: {
      type: Boolean,
      default: false,
      index: true,
    },
    status: {
      type: String,
      enum: ["active", "ended"],
      default: "active",
      required: true,
      index: true,
    },
    soloSince: {
      type: Date,
      default: null,
    },
    pendingEndAt: {
      type: Date,
      default: null,
    },
    lastHeartbeatAt: {
      type: Date,
      default: Date.now,
    },
    expiresAt: {
      type: Date,
      default: () => new Date(Date.now() + 4 * 60 * 60 * 1000),
    },
    endedAt: {
      type: Date,
      default: null,
    },
    participants: {
      type: [RoomParticipantSchema],
      default: [],
    },
  },
  {
    collection: "rooms",
    timestamps: true,
  }
);

RoomSchema.index({ status: 1, isPrivate: 1, createdAt: -1 });
RoomSchema.index({ status: 1, expiresAt: 1 });
RoomSchema.index({ status: 1, soloSince: 1 });
RoomSchema.index({ status: 1, pendingEndAt: 1 });

// Prevent OverwriteModelError during Next.js dev hot reloads
const Room: Model<IRoom> =
  mongoose.models.Room || mongoose.model<IRoom>("Room", RoomSchema);

export default Room;
