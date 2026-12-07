import { Mic, MicOff, Square } from "lucide-react";
import type { SessionStatus } from "../types/voice";

interface AcousticPresenceProps {
  status: SessionStatus;
  inputLevel: number;
  outputLevel: number;
  isMuted: boolean;
  onPrimaryClick: () => void;
}

const STATUS_LABEL: Record<SessionStatus, string> = {
  idle: "Ready to speak",
  connecting: "Connecting to Clem…",
  listening: "Listening",
  speaking: "Clem is speaking",
  muted: "Microphone muted",
  error: "Connection interrupted",
};

export function AcousticPresence({
  status,
  inputLevel,
  outputLevel,
  isMuted,
  onPrimaryClick,
}: AcousticPresenceProps) {
  const isActive =
    status === "listening" || status === "speaking" || status === "muted";
  const energy =
    status === "speaking"
      ? outputLevel
      : status === "listening"
        ? inputLevel
        : 0;

  const outerScale = 1 + energy * 0.14;
  const middleScale = 1 + energy * 0.08;

  return (
    <div className="flex flex-col items-center">
      <div className="relative flex items-center justify-center w-52 h-52 select-none">
        {/* Outer reactive hairline ring */}
        <div
          aria-hidden="true"
          className="absolute inset-0 rounded-full border border-[#D4CCC0] transition-transform duration-150 ease-out motion-reduce:transition-none"
          style={{
            transform: `scale(${outerScale.toFixed(3)})`,
            opacity: isActive ? 0.9 : 0.45,
          }}
        />

        {/* Middle reactive ring */}
        <div
          aria-hidden="true"
          className="absolute inset-5 rounded-full border border-[#C6BDB0] transition-transform duration-150 ease-out motion-reduce:transition-none"
          style={{
            transform: `scale(${middleScale.toFixed(3)})`,
            opacity: status === "speaking" ? 0.95 : isActive ? 0.7 : 0.35,
          }}
        />

        {/* Subtle inner dashed acoustic scale */}
        <svg
          aria-hidden="true"
          viewBox="0 0 160 160"
          className="absolute inset-6 w-40 h-40 text-[#B8AEA0]"
        >
          <circle
            cx="80"
            cy="80"
            r="76"
            fill="none"
            stroke="currentColor"
            strokeWidth="0.75"
            strokeDasharray="2 6"
          />
        </svg>

        {/* Central tactile button */}
        <button
          type="button"
          onClick={onPrimaryClick}
          disabled={status === "connecting"}
          aria-label={
            isActive
              ? isMuted
                ? "Unmute microphone"
                : "End voice session"
              : "Start voice session with Clem"
          }
          className={`relative z-10 flex flex-col items-center justify-center w-28 h-28 rounded-full border transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1B1917] cursor-pointer disabled:opacity-60 disabled:cursor-wait ${
            status === "speaking"
              ? "bg-[#1B1917] text-[#F7F4EC] border-[#1B1917]"
              : isActive
                ? "bg-[#EFEAE0] text-[#1B1917] border-[#1B1917]/40 hover:bg-[#E7E0D3]"
                : "bg-[#FAF8F3] text-[#1B1917] border-[#D4CCC0] hover:border-[#1B1917] hover:bg-[#EFEAE0]"
          }`}
        >
          {status === "connecting" ? (
            <span className="font-serif italic text-base">Connecting</span>
          ) : isActive ? (
            status === "muted" ? (
              <MicOff className="w-5 h-5 stroke-[1.5]" />
            ) : status === "speaking" ? (
              <Square className="w-4 h-4 fill-current" />
            ) : (
              <Mic className="w-5 h-5 stroke-[1.5]" />
            )
          ) : (
            <Mic className="w-5 h-5 stroke-[1.5]" />
          )}
          <span className="mt-1.5 text-[11px] font-medium tracking-wide">
            {status === "connecting"
              ? "Please wait"
              : isActive
                ? status === "muted"
                  ? "Unmute"
                  : "Active"
                : "Speak"}
          </span>
        </button>
      </div>

      <p
        aria-live="polite"
        className="mt-4 text-xs tracking-wide text-[#6A655D] font-medium"
      >
        {STATUS_LABEL[status]}
      </p>
    </div>
  );
}
