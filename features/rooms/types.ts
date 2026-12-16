/**
 * @file features/rooms/types.ts
 * @description Shared TypeScript interfaces for study rooms, participant stay records, and LiveKit metadata.
 * @usedBy features/rooms/server/roomService.ts, features/rooms/components/RoomView.tsx, components/dashboard/StudyRoomsPanel.tsx
 */
export type RoomStatus = "active" | "ended";

export interface RoomParticipantSummary {
  userId: string;
  name: string;
  image: string | null;
  isGuest?: boolean;
  joinedAt: string;
  leftAt: string | null;
}

export interface ActiveRoomSummary {
  roomId: string;
  name: string;
  topic: string;
  captainId: string;
  isPrivate: boolean;
  isGuestRoom: boolean;
  status: RoomStatus;
  activeCount: number;
  soloSince: string | null;
  expiresAt: string;
  createdAt: string;
}

export interface RoomDetail {
  roomId: string;
  name: string;
  topic: string;
  captainId: string;
  isPrivate: boolean;
  isGuestRoom: boolean;
  status: RoomStatus;
  soloSince: string | null;
  expiresAt: string;
}

export interface LiveKitParticipantMetadata {
  image?: string | null;
  isCaptain?: boolean;
  isGuest?: boolean;
}
