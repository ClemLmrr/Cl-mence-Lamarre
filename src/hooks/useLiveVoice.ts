import { useCallback, useEffect, useRef, useState } from "react";
import type {
  SessionStatus,
  SupportedLanguage,
  TranscriptEntry,
} from "../types/voice";
import {
  computeRmsLevel,
  decodePcm16ToFloat32,
  downsampleAndEncodePcm16,
} from "../utils/pcmAudio";

function formatTime(): string {
  return new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

interface StartOptions {
  voiceName: string;
  language: SupportedLanguage;
  withMic?: boolean;
  initialText?: string;
}

export function useLiveVoice() {
  const [status, setStatus] = useState<SessionStatus>("idle");
  const [isMuted, setIsMuted] = useState(false);
  const [hasMic, setHasMic] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [inputLevel, setInputLevel] = useState(0);
  const [outputLevel, setOutputLevel] = useState(0);
  const [transcript, setTranscript] = useState<TranscriptEntry[]>([]);

  const wsRef = useRef<WebSocket | null>(null);
  const inputAudioCtxRef = useRef<AudioContext | null>(null);
  const outputAudioCtxRef = useRef<AudioContext | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const sourceNodeRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const isMutedRef = useRef<boolean>(false);
  const hasMicRef = useRef<boolean>(false);
  const pendingTextRef = useRef<string | null>(null);
  const speakingTimerRef = useRef<number | null>(null);

  const stopPlaybackQueue = useCallback(() => {
    for (const source of activeSourcesRef.current) {
      try {
        source.stop();
      } catch {
        // ignore if already stopped
      }
    }
    activeSourcesRef.current.clear();
    nextStartTimeRef.current = 0;
    setOutputLevel(0);
  }, []);

  const cleanupAudio = useCallback(() => {
    stopPlaybackQueue();

    if (speakingTimerRef.current !== null) {
      window.clearTimeout(speakingTimerRef.current);
      speakingTimerRef.current = null;
    }

    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current.onaudioprocess = null;
      processorRef.current = null;
    }
    if (sourceNodeRef.current) {
      sourceNodeRef.current.disconnect();
      sourceNodeRef.current = null;
    }
    if (mediaStreamRef.current) {
      for (const track of mediaStreamRef.current.getTracks()) {
        track.stop();
      }
      mediaStreamRef.current = null;
    }
    if (inputAudioCtxRef.current) {
      inputAudioCtxRef.current.close().catch(() => {});
      inputAudioCtxRef.current = null;
    }
    if (outputAudioCtxRef.current) {
      outputAudioCtxRef.current.close().catch(() => {});
      outputAudioCtxRef.current = null;
    }
    hasMicRef.current = false;
    setHasMic(false);
    setInputLevel(0);
    setOutputLevel(0);
  }, [stopPlaybackQueue]);

  const stopSession = useCallback(() => {
    pendingTextRef.current = null;
    if (wsRef.current) {
      try {
        if (wsRef.current.readyState === WebSocket.OPEN) {
          wsRef.current.send(JSON.stringify({ type: "stop" }));
        }
        wsRef.current.close();
      } catch {
        // ignore
      }
      wsRef.current = null;
    }
    cleanupAudio();
    setIsMuted(false);
    isMutedRef.current = false;
    setStatus("idle");
  }, [cleanupAudio]);

  const appendTranscript = useCallback(
    (speaker: "user" | "clem", chunkText: string) => {
      const cleaned = chunkText;
      if (!cleaned) return;
      setTranscript((prev) => {
        const last = prev[prev.length - 1];
        if (last && last.speaker === speaker && !last.finalized) {
          const updated = [...prev];
          updated[updated.length - 1] = {
            ...last,
            text: last.text + cleaned,
          };
          return updated;
        }
        return [
          ...prev,
          {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            speaker,
            text: cleaned,
            timestamp: formatTime(),
            finalized: false,
          },
        ];
      });
    },
    []
  );

  const finalizeTurns = useCallback(() => {
    setTranscript((prev) =>
      prev.map((item) => (item.finalized ? item : { ...item, finalized: true }))
    );
  }, []);

  const attachMicrophone = useCallback(async () => {
    if (hasMicRef.current) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error("Microphone access is not supported in this browser.");
    }

    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        sampleRate: 16000,
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
    mediaStreamRef.current = stream;

    const inputCtx = new AudioContext({ sampleRate: 16000 });
    inputAudioCtxRef.current = inputCtx;
    if (inputCtx.state === "suspended") {
      await inputCtx.resume();
    }

    const source = inputCtx.createMediaStreamSource(stream);
    sourceNodeRef.current = source;

    const processor = inputCtx.createScriptProcessor(4096, 1, 1);
    processorRef.current = processor;

    // Silent sink prevents feedback echo while keeping ScriptProcessorNode active.
    const silentGain = inputCtx.createGain();
    silentGain.gain.value = 0;

    processor.onaudioprocess = (event) => {
      const channelData = event.inputBuffer.getChannelData(0);
      if (isMutedRef.current) {
        setInputLevel(0);
        return;
      }

      setInputLevel(computeRmsLevel(channelData));

      if (wsRef.current?.readyState === WebSocket.OPEN) {
        const base64Pcm = downsampleAndEncodePcm16(
          channelData,
          inputCtx.sampleRate,
          16000
        );
        wsRef.current.send(JSON.stringify({ type: "audio", data: base64Pcm }));
      }
    };

    source.connect(processor);
    processor.connect(silentGain);
    silentGain.connect(inputCtx.destination);

    hasMicRef.current = true;
    setHasMic(true);
  }, []);

  const playAudioChunk = useCallback((base64Audio: string) => {
    const outputCtx = outputAudioCtxRef.current;
    if (!outputCtx) return;

    if (outputCtx.state === "suspended") {
      outputCtx.resume().catch(() => {});
    }

    const float32 = decodePcm16ToFloat32(base64Audio);
    if (float32.length === 0) return;

    const audioBuffer = outputCtx.createBuffer(1, float32.length, 24000);
    audioBuffer.getChannelData(0).set(float32);

    const now = outputCtx.currentTime;
    if (nextStartTimeRef.current < now) {
      nextStartTimeRef.current = now + 0.025;
    }

    const source = outputCtx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(outputCtx.destination);

    const chunkLevel = computeRmsLevel(float32);
    setOutputLevel(chunkLevel);
    setStatus("speaking");

    activeSourcesRef.current.add(source);
    source.onended = () => {
      activeSourcesRef.current.delete(source);
      if (activeSourcesRef.current.size === 0) {
        setOutputLevel(0);
        if (speakingTimerRef.current !== null) {
          window.clearTimeout(speakingTimerRef.current);
        }
        speakingTimerRef.current = window.setTimeout(() => {
          if (activeSourcesRef.current.size === 0 && wsRef.current?.readyState === WebSocket.OPEN) {
            setStatus(isMutedRef.current ? "muted" : "listening");
          }
        }, 160);
      }
    };

    source.start(nextStartTimeRef.current);
    nextStartTimeRef.current += audioBuffer.duration;
  }, []);

  const startSession = useCallback(
    async ({ voiceName, language, withMic = true, initialText }: StartOptions) => {
      stopSession();
      setErrorMessage(null);
      setStatus("connecting");
      pendingTextRef.current = initialText ?? null;

      try {
        const outputCtx = new AudioContext({ sampleRate: 24000 });
        outputAudioCtxRef.current = outputCtx;
        if (outputCtx.state === "suspended") {
          await outputCtx.resume();
        }

        if (withMic) {
          await attachMicrophone();
        }

        const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
        const ws = new WebSocket(`${protocol}//${window.location.host}/live`);
        wsRef.current = ws;

        ws.onopen = () => {
          ws.send(
            JSON.stringify({
              type: "start",
              voiceName,
              language,
            })
          );
        };

        ws.onmessage = (event) => {
          let msg: {
            type?: string;
            data?: string;
            text?: string;
            message?: string;
            reason?: string;
          };
          try {
            msg = JSON.parse(event.data);
          } catch {
            return;
          }

          if (msg.type === "ready") {
            setStatus(withMic ? "listening" : "muted");
            if (!withMic) {
              setIsMuted(true);
              isMutedRef.current = true;
            }
            if (pendingTextRef.current) {
              const queued = pendingTextRef.current;
              pendingTextRef.current = null;
              setTranscript((prev) => [
                ...prev,
                {
                  id: `${Date.now()}-u`,
                  speaker: "user",
                  text: queued,
                  timestamp: formatTime(),
                  finalized: true,
                },
              ]);
              ws.send(JSON.stringify({ type: "text", text: queued }));
            }
          } else if (msg.type === "audio" && msg.data) {
            playAudioChunk(msg.data);
          } else if (msg.type === "inputTranscript" && msg.text) {
            appendTranscript("user", msg.text);
          } else if (msg.type === "outputTranscript" && msg.text) {
            appendTranscript("clem", msg.text);
          } else if (msg.type === "interrupted") {
            stopPlaybackQueue();
            finalizeTurns();
            setStatus(isMutedRef.current ? "muted" : "listening");
          } else if (msg.type === "turnComplete") {
            finalizeTurns();
          } else if (msg.type === "error") {
            setErrorMessage(msg.message || "Live session error.");
            setStatus("error");
            cleanupAudio();
          } else if (msg.type === "closed") {
            cleanupAudio();
            setStatus("idle");
          }
        };

        ws.onerror = () => {
          setErrorMessage("WebSocket connection to voice server failed.");
          setStatus("error");
          cleanupAudio();
        };

        ws.onclose = () => {
          wsRef.current = null;
        };
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : "Unable to initialize microphone or audio session.";
        setErrorMessage(message);
        setStatus("error");
        cleanupAudio();
      }
    },
    [
      appendTranscript,
      attachMicrophone,
      cleanupAudio,
      finalizeTurns,
      playAudioChunk,
      stopPlaybackQueue,
      stopSession,
    ]
  );

  const toggleMute = useCallback(async () => {
    if (!hasMicRef.current && wsRef.current?.readyState === WebSocket.OPEN) {
      try {
        await attachMicrophone();
        isMutedRef.current = false;
        setIsMuted(false);
        setStatus("listening");
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : "Microphone access denied."
        );
      }
      return;
    }

    const nextMuted = !isMutedRef.current;
    isMutedRef.current = nextMuted;
    setIsMuted(nextMuted);
    if (activeSourcesRef.current.size === 0) {
      setStatus(nextMuted ? "muted" : "listening");
    }
  }, [attachMicrophone]);

  const sendTextMessage = useCallback(
    async (
      text: string,
      options: { voiceName: string; language: SupportedLanguage }
    ) => {
      const trimmed = text.trim();
      if (!trimmed) return;

      if (wsRef.current?.readyState === WebSocket.OPEN && status !== "connecting") {
        finalizeTurns();
        setTranscript((prev) => [
          ...prev,
          {
            id: `${Date.now()}-u`,
            speaker: "user",
            text: trimmed,
            timestamp: formatTime(),
            finalized: true,
          },
        ]);
        wsRef.current.send(JSON.stringify({ type: "text", text: trimmed }));
      } else {
        await startSession({
          voiceName: options.voiceName,
          language: options.language,
          withMic: false,
          initialText: trimmed,
        });
      }
    },
    [finalizeTurns, startSession, status]
  );

  const updateLanguageContext = useCallback((language: SupportedLanguage) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: "context", language }));
    }
  }, []);

  const clearTranscript = useCallback(() => {
    setTranscript([]);
  }, []);

  useEffect(() => {
    return () => {
      stopSession();
    };
  }, [stopSession]);

  return {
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
  };
}
