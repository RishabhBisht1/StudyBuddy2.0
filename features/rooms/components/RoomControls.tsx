/**
 * @file features/rooms/components/RoomControls.tsx
 * @description Renders camera on/off, mic on/off, and End Meeting / Leave Room controls inside the LiveKit room.
 * @usedBy features/rooms/components/RoomView.tsx
 */
"use client";

import { useState } from "react";
import {
  useConnectionState,
  useLocalParticipant,
  useRoomContext,
} from "@livekit/components-react";
import { ConnectionState } from "livekit-client";
import { Mic, MicOff, PhoneOff, Video, VideoOff } from "lucide-react";

interface RoomControlsProps {
  roomId: string;
  isCaptain: boolean;
  onBeforeExit: () => void;
  onExitComplete: () => void;
}

export default function RoomControls({
  roomId,
  isCaptain,
  onBeforeExit,
  onExitComplete,
}: RoomControlsProps) {
  const room = useRoomContext();
  const connectionState = useConnectionState();
  const { localParticipant, isCameraEnabled, isMicrophoneEnabled } =
    useLocalParticipant();

  const [isTogglingCam, setIsTogglingCam] = useState(false);
  const [isTogglingMic, setIsTogglingMic] = useState(false);
  const [isEnding, setIsEnding] = useState(false);

  const isConnected = connectionState === ConnectionState.Connected;

  async function handleToggleCamera() {
    if (isTogglingCam || !isConnected) return;
    setIsTogglingCam(true);
    try {
      await localParticipant.setCameraEnabled(!isCameraEnabled);
    } catch {
      // Ignore if room disconnected mid-toggle
    } finally {
      setIsTogglingCam(false);
    }
  }

  async function handleToggleMic() {
    if (isTogglingMic || !isConnected) return;
    setIsTogglingMic(true);
    try {
      await localParticipant.setMicrophoneEnabled(!isMicrophoneEnabled);
    } catch {
      // Ignore if room disconnected mid-toggle
    } finally {
      setIsTogglingMic(false);
    }
  }

  async function handleEndOrLeave() {
    if (isEnding) return;
    setIsEnding(true);
    onBeforeExit();
    try {
      // Disconnect local WebRTC tracks/data channels cleanly before server-side room deletion
      await room.disconnect(true);
      const endpoint = isCaptain
        ? `/api/rooms/${encodeURIComponent(roomId)}/end`
        : `/api/rooms/${encodeURIComponent(roomId)}/leave`;
      await fetch(endpoint, { method: "POST" });
    } finally {
      onExitComplete();
    }
  }

  return (
    <div className="flex flex-wrap items-center justify-center gap-3 rounded-2xl border border-[#E5E0D8] bg-white px-5 py-3 shadow-xs">
      <button
        type="button"
        onClick={handleToggleMic}
        disabled={isTogglingMic || isEnding || !isConnected}
        aria-label={isMicrophoneEnabled ? "Mute microphone" : "Unmute microphone"}
        className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium transition-colors disabled:opacity-60 ${
          isMicrophoneEnabled
            ? "border-[#E5E0D8] bg-[#FAF9F5] text-[#1C1B18] hover:bg-[#EFECE6]"
            : "border-[#F2D5C8] bg-[#FBEAE2] text-[#9B3B14] hover:bg-[#F7DFD4]"
        }`}
      >
        {isMicrophoneEnabled ? (
          <Mic className="h-4 w-4 text-[#1B4332]" />
        ) : (
          <MicOff className="h-4 w-4 text-[#C85A2B]" />
        )}
        <span>{isMicrophoneEnabled ? "Mic On" : "Mic Off"}</span>
      </button>

      <button
        type="button"
        onClick={handleToggleCamera}
        disabled={isTogglingCam || isEnding || !isConnected}
        aria-label={isCameraEnabled ? "Turn camera off" : "Turn camera on"}
        className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium transition-colors disabled:opacity-60 ${
          isCameraEnabled
            ? "border-[#E5E0D8] bg-[#FAF9F5] text-[#1C1B18] hover:bg-[#EFECE6]"
            : "border-[#F2D5C8] bg-[#FBEAE2] text-[#9B3B14] hover:bg-[#F7DFD4]"
        }`}
      >
        {isCameraEnabled ? (
          <Video className="h-4 w-4 text-[#1B4332]" />
        ) : (
          <VideoOff className="h-4 w-4 text-[#C85A2B]" />
        )}
        <span>{isCameraEnabled ? "Video On" : "Video Off"}</span>
      </button>

      <button
        type="button"
        onClick={handleEndOrLeave}
        disabled={isEnding}
        className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#C85A2B] px-4 py-2.5 text-sm font-semibold text-[#FAF9F5] transition-colors hover:bg-[#AE4B21] disabled:opacity-60"
      >
        <PhoneOff className="h-4 w-4" />
        <span>
          {isEnding
            ? isCaptain
              ? "Ending..."
              : "Leaving..."
            : isCaptain
              ? "End Meeting"
              : "Leave Meeting"}
        </span>
      </button>
    </div>
  );
}
