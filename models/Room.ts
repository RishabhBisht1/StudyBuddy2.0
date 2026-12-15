/**
 * @file models/Room.ts
 * @description Defines the Mongoose Room schema with captain ownership, lifecycle status, and participant stay timestamps.
 * @usedBy features/rooms/server/roomService.ts
 */
import mongoose, { Schema, Document, Model } from "mongoose";

export type RoomStatus = "active" | "ended";

export interface IRoomParticipant {
  userId: mongoose.Types.ObjectId;
  name: string;
  image: string;
  joinedAt: Date;
  leftAt: Date | null;
}

export interface IRoom extends Document {
  _id: mongoose.Types.ObjectId;
  roomId: string;
  name: string;
  topic: string;
  captainId: mongoose.Types.ObjectId;
  status: RoomStatus;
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
    status: {
      type: String,
      enum: ["active", "ended"],
      default: "active",
      required: true,
      index: true,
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

RoomSchema.index({ status: 1, createdAt: -1 });

// Prevent OverwriteModelError during Next.js dev hot reloads
const Room: Model<IRoom> =
  mongoose.models.Room || mongoose.model<IRoom>("Room", RoomSchema);

export default Room;
