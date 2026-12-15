/**
 * @file features/rooms/components/CameraGrid.tsx
 * @description Renders the responsive LiveKit video/avatar grid for all participants in the study room.
 * @usedBy features/rooms/components/RoomView.tsx
 */
"use client";

import Image from "next/image";
import {
  VideoTrack,
  isTrackReference,
  useParticipants,
  useTracks,
} from "@livekit/components-react";
import { Track, type Participant } from "livekit-client";
import { Crown, MicOff, VideoOff } from "lucide-react";
import {
  getParticipantInitials,
  parseParticipantMetadata,
} from "./metadata";

function ParticipantTile({ participant }: { participant: Participant }) {
  const tracks = useTracks(
    [{ source: Track.Source.Camera, withPlaceholder: false }],
    { onlySubscribed: false }
  );

  const cameraTrack = tracks.find(
    (t) =>
      isTrackReference(t) &&
      t.participant.identity === participant.identity &&
      t.source === Track.Source.Camera &&
      !t.publication.isMuted
  );

  const meta = parseParticipantMetadata(participant.metadata);
  const displayName = participant.name || "Scholar";
  const isMicMuted = !participant.isMicrophoneEnabled;

  return (
    <div className="relative flex aspect-video items-center justify-center overflow-hidden rounded-2xl border border-[#E5E0D8] bg-[#1C1B18] shadow-xs">
      {cameraTrack && isTrackReference(cameraTrack) ? (
        <VideoTrack
          trackRef={cameraTrack}
          className="h-full w-full object-cover"
        />
      ) : (
        <div className="flex flex-col items-center justify-center gap-2.5 text-[#FAF9F5]">
          {meta.image ? (
            <Image
              src={meta.image}
              alt={displayName}
              width={64}
              height={64}
              unoptimized
              className="h-16 w-16 rounded-full border-2 border-[#E3EAE5]/40 object-cover"
            />
          ) : (
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[#1B4332] text-lg font-semibold text-[#FAF9F5]">
              {getParticipantInitials(displayName)}
            </span>
          )}
          <span className="inline-flex items-center gap-1 text-xs text-[#E5E0D8]/80">
            <VideoOff className="h-3.5 w-3.5" />
            Camera off
          </span>
        </div>
      )}

      <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/75 via-black/35 to-transparent px-3.5 py-2.5">
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="truncate text-xs font-medium text-white">
            {displayName}
            {participant.isLocal ? " (You)" : ""}
          </span>
          {meta.isCaptain && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#1B4332] px-2 py-0.5 text-[10px] font-semibold text-[#FAF9F5]">
              <Crown className="h-2.5 w-2.5" />
              Captain
            </span>
          )}
        </div>

        {isMicMuted && (
          <span
            title="Microphone muted"
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-black/60 text-[#F2D5C8]"
          >
            <MicOff className="h-3.5 w-3.5" />
          </span>
        )}
      </div>
    </div>
  );
}

export default function CameraGrid() {
  const participants = useParticipants();

  const gridCols =
    participants.length <= 1
      ? "grid-cols-1 max-w-3xl mx-auto w-full"
      : participants.length === 2
        ? "grid-cols-1 md:grid-cols-2"
        : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3";

  return (
    <div className={`grid gap-4 ${gridCols}`}>
      {participants.map((participant) => (
        <ParticipantTile
          key={participant.identity}
          participant={participant}
        />
      ))}
    </div>
  );
}
