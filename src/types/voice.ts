export type SupportedLanguage = "auto" | "fr" | "en" | "es" | "pt" | "ko";

export type SessionStatus =
  | "idle"
  | "connecting"
  | "listening"
  | "speaking"
  | "muted"
  | "error";

export interface VoicePreset {
  id: string;
  label: string;
  tone: string;
}

export interface TranscriptEntry {
  id: string;
  speaker: "user" | "clem";
  text: string;
  timestamp: string;
  finalized: boolean;
}

export interface LanguageOption {
  code: SupportedLanguage;
  label: string;
  nativeLabel: string;
  note: string;
  samplePrompt: string;
}
