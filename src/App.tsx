import { FormEvent, useEffect, useRef, useState } from "react";
import { Mic, MicOff, Send, Volume2 } from "lucide-react";
import { AcousticPresence } from "./components/AcousticPresence";
import { DossierSection } from "./components/DossierSection";
import { useLiveVoice } from "./hooks/useLiveVoice";
import type {
  LanguageOption,
  SupportedLanguage,
  VoicePreset,
} from "./types/voice";

const LANGUAGES: LanguageOption[] = [
  {
    code: "auto",
    label: "Auto",
    nativeLabel: "Multilingual",
    note: "Detects and responds seamlessly in your language.",
    samplePrompt:
      "Hello Clem, please introduce yourself briefly and mention the languages you speak.",
  },
  {
    code: "fr",
    label: "French",
    nativeLabel: "Français",
    note: "Voix posée, registre professionnel et naturel.",
    samplePrompt:
      "Bonjour Clem, présente-toi brièvement et résume le parcours de Clémence chez FOGO et First Conseil.",
  },
  {
    code: "en",
    label: "English",
    nativeLabel: "English",
    note: "Articulate, calm, executive cadence.",
    samplePrompt:
      "Good morning Clem. How can you assist Clem today?",
  },
  {
    code: "es",
    label: "Spanish",
    nativeLabel: "Español",
    note: "Fluidez natural, precisa y cordial.",
    samplePrompt:
      "Hola Clem, ¿puedes presentarte en español con tu tono profesional?",
  },
  {
    code: "pt",
    label: "Portuguese",
    nativeLabel: "Português",
    note: "Tom sereno, claro e executivo.",
    samplePrompt:
      "Olá Clem, fale brevemente sobre a formação da Clémence na ESCE.",
  },
  {
    code: "ko",
    label: "Korean",
    nativeLabel: "한국어",
    note: "정중하고 명확한 비즈니스 어조.",
    samplePrompt:
      "안녕하세요 클렘, 한국어로 자기소개를 부탁드립니다.",
  },
];

const FALLBACK_VOICES: VoicePreset[] = [
  { id: "Charon", label: "Charon", tone: "Deep & Composed" },
  { id: "Orus", label: "Orus", tone: "Crisp & Executive" },
  { id: "Fenrir", label: "Fenrir", tone: "Warm & Resonant" },
];

export default function App() {
  const [selectedLang, setSelectedLang] = useState<SupportedLanguage>("auto");
  const [selectedVoice, setSelectedVoice] = useState<string>("Charon");
  const [voices, setVoices] = useState<VoicePreset[]>(FALLBACK_VOICES);
  const [textInput, setTextInput] = useState("");
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);

  const {
    status,
    isMuted,
    hasMic,
    errorMessage,
    inputLevel,
    outputLevel,
    transcript,
    startSession,
    stopSession,
    toggleMute,
    sendTextMessage,
    updateLanguageContext,
    clearTranscript,
  } = useLiveVoice();

  useEffect(() => {
    let active = true;
    fetch("/api/voices")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.voices?.length) {
          setVoices(data.voices);
        }
      })
      .catch(() => {
        // Fallback voices already set
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [transcript]);

  const isSessionActive =
    status === "listening" || status === "speaking" || status === "muted";

  const handleLanguageSelect = (code: SupportedLanguage) => {
    setSelectedLang(code);
    if (isSessionActive) {
      updateLanguageContext(code);
    }
  };

  const handlePrimarySessionToggle = () => {
    if (isSessionActive || status === "connecting") {
      stopSession();
    } else {
      startSession({
        voiceName: selectedVoice,
        language: selectedLang,
        withMic: true,
      });
    }
  };

  const handleOrbClick = () => {
    if (!isSessionActive) {
      startSession({
        voiceName: selectedVoice,
        language: selectedLang,
        withMic: true,
      });
      return;
    }
    if (status === "muted") {
      toggleMute();
    } else {
      stopSession();
    }
  };

  const handleTextSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const message = textInput.trim();
    if (!message) return;
    setTextInput("");
    await sendTextMessage(message, {
      voiceName: selectedVoice,
      language: selectedLang,
    });
  };

  const handleSamplePrompt = async (prompt: string, lang?: SupportedLanguage) => {
    const targetLang = lang ?? selectedLang;
    if (lang) {
      setSelectedLang(lang);
      if (isSessionActive) {
        updateLanguageContext(lang);
      }
    }
    await sendTextMessage(prompt, {
      voiceName: selectedVoice,
      language: targetLang,
    });
  };

  const activeLanguageMeta =
    LANGUAGES.find((l) => l.code === selectedLang) ?? LANGUAGES[0];

  return (
    <div className="min-h-screen bg-[#F7F4EC] text-[#1B1917] flex flex-col">
      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-30 bg-[#F7F4EC]/90 backdrop-blur-sm border-b border-[#E4DEC9]">
        <div className="max-w-5xl mx-auto px-6 sm:px-10 h-16 flex items-center justify-between gap-8">
          <a
            href="#studio"
            className="font-serif text-2xl font-medium tracking-tight text-[#1B1917] whitespace-nowrap shrink-0"
          >
            Clem
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-xs font-medium tracking-wide text-[#6A655D]"
          >
            <a
              href="#studio"
              className="hover:text-[#1B1917] transition-colors whitespace-nowrap shrink-0"
            >
              Studio
            </a>
            <a
              href="#languages"
              className="hover:text-[#1B1917] transition-colors whitespace-nowrap shrink-0"
            >
              Languages
            </a>
            <a
              href="#transcript"
              className="hover:text-[#1B1917] transition-colors whitespace-nowrap shrink-0"
            >
              Transcript
            </a>
            <a
              href="#dossier"
              className="hover:text-[#1B1917] transition-colors whitespace-nowrap shrink-0"
            >
              Dossier
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handlePrimarySessionToggle}
              disabled={status === "connecting"}
              className={`px-4 py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60 ${
                isSessionActive
                  ? "bg-[#EFEAE0] text-[#1B1917] border border-[#C6BDB0] hover:bg-[#E5DEC9]"
                  : "bg-[#1B1917] text-[#F7F4EC] hover:bg-[#332F2B]"
              }`}
            >
              {status === "connecting"
                ? "Connecting…"
                : isSessionActive
                  ? "End Session"
                  : "Start Session"}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero & Minimalist Voice Studio */}
        <section
          id="studio"
          className="max-w-4xl mx-auto px-6 sm:px-10 pt-14 pb-20 text-center"
        >
          <p className="text-xs tracking-widest uppercase text-[#8C857B]">
            Clem&apos;s Voice Assistant · Real-Time Audio
          </p>

          <h1 className="mt-4 font-serif text-[clamp(2.4rem,4.6vw,3.85rem)] font-normal leading-[1.08] tracking-tight text-[#1B1917] text-balance max-w-2xl mx-auto">
            A calm, fluent voice across five languages.
          </h1>

          <p className="mt-4 text-sm sm:text-base text-[#6A655D] max-w-xl mx-auto leading-relaxed">
            Speak naturally with Clem in French, English, Spanish, Portuguese,
            or Korean with a composed male professional voice.
          </p>

          {/* Language Selector Bar (Clean Segmented Text Tabs) */}
          <div
            role="tablist"
            aria-label="Conversation language focus"
            className="mt-10 inline-flex flex-wrap items-center justify-center gap-1 border-b border-[#E4DEC9] pb-2"
          >
            {LANGUAGES.map((lang) => {
              const active = selectedLang === lang.code;
              return (
                <button
                  key={lang.code}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleLanguageSelect(lang.code)}
                  className={`px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 rounded-md ${
                    active
                      ? "bg-[#EFEAE0] text-[#1B1917]"
                      : "text-[#6A655D] hover:text-[#1B1917]"
                  }`}
                >
                  {lang.nativeLabel}
                </button>
              );
            })}
          </div>

          {/* Dominant Focal Anchor: Circular Acoustic Presence */}
          <div className="mt-12 flex flex-col items-center">
            <AcousticPresence
              status={status}
              inputLevel={inputLevel}
              outputLevel={outputLevel}
              isMuted={isMuted}
              onPrimaryClick={handleOrbClick}
            />

            {/* Primary & Secondary Voice Controls */}
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={handlePrimarySessionToggle}
                disabled={status === "connecting"}
                className={`px-5 py-2.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60 ${
                  isSessionActive
                    ? "bg-[#EFEAE0] text-[#1B1917] border border-[#C6BDB0] hover:bg-[#E5DEC9]"
                    : "bg-[#1B1917] text-[#F7F4EC] hover:bg-[#332F2B]"
                }`}
              >
                {status === "connecting"
                  ? "Connecting…"
                  : isSessionActive
                    ? "End Conversation"
                    : "Begin Conversation"}
              </button>

              {isSessionActive && (
                <button
                  type="button"
                  onClick={toggleMute}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium text-[#1B1917] border border-[#D4CCC0] rounded-lg hover:border-[#1B1917] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  {isMuted || !hasMic ? (
                    <>
                      <Mic className="w-3.5 h-3.5" />
                      <span>{hasMic ? "Unmute" : "Enable Mic"}</span>
                    </>
                  ) : (
                    <>
                      <MicOff className="w-3.5 h-3.5" />
                      <span>Mute</span>
                    </>
                  )}
                </button>
              )}

              {/* Male Voice Timbre Selector */}
              <label className="inline-flex items-center gap-2 px-3 py-2 text-xs text-[#6A655D] border border-[#E4DEC9] rounded-lg bg-[#FAF8F3]">
                <Volume2 className="w-3.5 h-3.5 text-[#8C857B]" />
                <span className="sr-only">Male voice timbre</span>
                <select
                  value={selectedVoice}
                  disabled={isSessionActive || status === "connecting"}
                  onChange={(e) => setSelectedVoice(e.target.value)}
                  className="bg-transparent text-xs font-medium text-[#1B1917] focus:outline-none cursor-pointer disabled:opacity-60"
                >
                  {voices.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.label} · {v.tone}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="mt-5 max-w-md mx-auto px-4 py-3 text-xs text-[#7F1D1D] bg-[#FBF2F0] border border-[#E6C5BF] rounded-lg"
              >
                {errorMessage}
              </div>
            )}

            {/* Minimalist Direct Text Input */}
            <form
              onSubmit={handleTextSubmit}
              className="mt-10 w-full max-w-lg mx-auto flex items-center gap-3 border-b border-[#D4CCC0] focus-within:border-[#1B1917] transition-colors pb-2"
            >
              <input
                type="text"
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                placeholder={`Write to Clem in ${activeLanguageMeta.label} or any language…`}
                className="flex-1 bg-transparent text-sm text-[#1B1917] placeholder:text-[#9A9287] focus:outline-none"
              />
              <button
                type="submit"
                disabled={!textInput.trim() || status === "connecting"}
                aria-label="Send message to Clem"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1B1917] hover:bg-[#EFEAE0] rounded-md transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-default whitespace-nowrap shrink-0"
              >
                <span>Send</span>
                <Send className="w-3 h-3" />
              </button>
            </form>

            {/* Quick Multilingual Prompt Trigger */}
            <div className="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs text-[#8C857B]">
              <span>Try:</span>
              <button
                type="button"
                onClick={() =>
                  handleSamplePrompt(activeLanguageMeta.samplePrompt)
                }
                className="text-[#4A453E] hover:text-[#1B1917] underline underline-offset-4 decoration-[#D4CCC0] hover:decoration-[#1B1917] transition-colors cursor-pointer text-left max-w-md truncate"
              >
                &ldquo;{activeLanguageMeta.samplePrompt}&rdquo;
              </button>
            </div>
          </div>
        </section>

        {/* Live Dialogue Transcript */}
        <section
          id="transcript"
          className="max-w-3xl mx-auto px-6 sm:px-10 py-16 border-t border-[#E4DEC9]"
        >
          <div className="flex items-baseline justify-between mb-8">
            <div>
              <p className="text-xs tracking-widest uppercase text-[#8C857B]">
                Dialogue
              </p>
              <h2 className="mt-1 font-serif text-2xl sm:text-3xl font-normal text-[#1B1917]">
                Live Transcript
              </h2>
            </div>

            {transcript.length > 0 && (
              <button
                type="button"
                onClick={clearTranscript}
                className="text-xs text-[#6A655D] hover:text-[#1B1917] underline underline-offset-4 cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>

          {transcript.length === 0 ? (
            <p className="text-sm text-[#8C857B] italic font-serif text-lg">
              Begin a voice session or send a message—your spoken dialogue with
              Clem will appear here in real time.
            </p>
          ) : (
            <div className="divide-y divide-[#E4DEC9]">
              {transcript.map((entry) => (
                <div
                  key={entry.id}
                  className="py-5 grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-6"
                >
                  <div className="sm:col-span-3 flex sm:flex-col items-baseline gap-2 sm:gap-0.5">
                    <span className="text-xs font-medium tracking-wide text-[#1B1917]">
                      {entry.speaker === "clem" ? "Clem" : "You"}
                    </span>
                    <span className="text-[11px] text-[#8C857B] tabular-nums">
                      {entry.timestamp}
                    </span>
                  </div>
                  <p className="sm:col-span-9 text-sm sm:text-[15px] leading-relaxed text-[#292524]">
                    {entry.text}
                  </p>
                </div>
              ))}
              <div ref={transcriptEndRef} />
            </div>
          )}
        </section>

        {/* Five Languages Showcase */}
        <section
          id="languages"
          className="max-w-5xl mx-auto px-6 sm:px-10 py-16 border-t border-[#E4DEC9]"
        >
          <div className="mb-10">
            <p className="text-xs tracking-widest uppercase text-[#8C857B]">
              Multilingual Fluency
            </p>
            <h2 className="mt-1 font-serif text-2xl sm:text-3xl font-normal text-[#1B1917]">
              Five Languages, One Composed Voice
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 border-t border-b border-[#E4DEC9] divide-y sm:divide-y-0 sm:divide-x divide-[#E4DEC9]">
            {LANGUAGES.filter((l) => l.code !== "auto").map((lang) => {
              const isSelected = selectedLang === lang.code;
              return (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => handleSamplePrompt(lang.samplePrompt, lang.code)}
                  className={`p-6 text-left transition-colors cursor-pointer flex flex-col justify-between gap-4 ${
                    isSelected
                      ? "bg-[#EFEAE0]/70"
                      : "hover:bg-[#FAF8F3]"
                  }`}
                >
                  <div>
                    <p className="text-[11px] tracking-widest uppercase text-[#8C857B]">
                      {lang.label}
                    </p>
                    <p className="mt-1 font-serif text-2xl text-[#1B1917]">
                      {lang.nativeLabel}
                    </p>
                    <p className="mt-2 text-xs text-[#6A655D] leading-relaxed">
                      {lang.note}
                    </p>
                  </div>
                  <span className="text-[11px] font-medium text-[#1B1917] underline underline-offset-4 decoration-[#C6BDB0]">
                    Speak in {lang.label}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Clémence Lamarre Reference Dossier */}
        <DossierSection
          onAskClem={(prompt) =>
            sendTextMessage(prompt, {
              voiceName: selectedVoice,
              language: selectedLang,
            })
          }
        />
      </main>

      <footer className="border-t border-[#E4DEC9] py-8">
        <div className="max-w-5xl mx-auto px-6 sm:px-10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#8C857B]">
          <span className="font-serif text-base text-[#1B1917]">Clem</span>
          <span>
            Clem&apos;s Personal Voice Assistant · French · English · Spanish ·
            Portuguese · Korean
          </span>
        </div>
      </footer>
    </div>
  );
}
