/**
 * @file features/rooms/components/ParticipantsList.tsx
 * @description Displays the live list of joined users in the room with their name, profile avatar, and Captain badge.
 * @usedBy features/rooms/components/RoomView.tsx
 */
"use client";

import Image from "next/image";
import { useParticipants } from "@livekit/components-react";
import { Crown, Mic, MicOff, Users, Video, VideoOff } from "lucide-react";
import {
  getParticipantInitials,
  parseParticipantMetadata,
} from "./metadata";

export default function ParticipantsList() {
  const participants = useParticipants();

  return (
    <aside className="flex flex-col rounded-2xl border border-[#E5E0D8] bg-white p-4">
      <div className="mb-3 flex items-center justify-between border-b border-[#E5E0D8] pb-3">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-[#1B4332]" />
          <h2 className="text-sm font-semibold text-[#1C1B18]">
            Participants ({participants.length})
          </h2>
        </div>
      </div>

      <ul className="space-y-2.5 overflow-y-auto">
        {participants.map((participant) => {
          const meta = parseParticipantMetadata(participant.metadata);
          const displayName = participant.name || "Scholar";
          const isMicOn = participant.isMicrophoneEnabled;
          const isCamOn = participant.isCameraEnabled;

          return (
            <li
              key={participant.identity}
              className="flex items-center justify-between gap-2.5 rounded-xl border border-[#E5E0D8]/70 bg-[#FAF9F5] px-3 py-2"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                {meta.image ? (
                  <Image
                    src={meta.image}
                    alt={displayName}
                    width={32}
                    height={32}
                    unoptimized
                    className="h-8 w-8 shrink-0 rounded-full border border-[#E5E0D8] object-cover"
                  />
                ) : (
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#E3EAE5] text-xs font-semibold text-[#1B4332]">
                    {getParticipantInitials(displayName)}
                  </span>
                )}

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="truncate text-xs font-semibold text-[#1C1B18]">
                      {displayName}
                      {participant.isLocal ? " (You)" : ""}
                    </p>
                    {meta.isCaptain && (
                      <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-[#E3EAE5] px-1.5 py-0.5 text-[10px] font-semibold text-[#1B4332]">
                        <Crown className="h-2.5 w-2.5" />
                        Captain
                      </span>
                    )}
                    {meta.isGuest && (
                      <span className="inline-flex shrink-0 items-center rounded-full bg-[#FBEAE2] px-1.5 py-0.5 text-[10px] font-semibold text-[#9B3B14]">
                        Guest
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1.5 text-[#53524f]">
                {isMicOn ? (
                  <Mic className="h-3.5 w-3.5 text-[#1B4332]" />
                ) : (
                  <MicOff className="h-3.5 w-3.5 text-[#C85A2B]" />
                )}
                {isCamOn ? (
                  <Video className="h-3.5 w-3.5 text-[#1B4332]" />
                ) : (
                  <VideoOff className="h-3.5 w-3.5 text-[#9A968E]" />
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </aside>
  );
}
