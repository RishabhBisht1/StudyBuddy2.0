/**
 * @file features/rooms/components/metadata.ts
 * @description Helpers to parse LiveKit participant metadata and compute fallback initials for avatars.
 * @usedBy features/rooms/components/CameraGrid.tsx, features/rooms/components/ParticipantsList.tsx
 */
import type { LiveKitParticipantMetadata } from "@/features/rooms/types";

export function parseParticipantMetadata(
  rawMetadata: string | undefined
): LiveKitParticipantMetadata {
  if (!rawMetadata) return {};
  try {
    const parsed = JSON.parse(rawMetadata) as LiveKitParticipantMetadata;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function getParticipantInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return (parts[0] ?? "S").slice(0, 2).toUpperCase();
}
