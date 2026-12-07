import "dotenv/config";
import express from "express";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { WebSocketServer, WebSocket } from "ws";
import { GoogleGenAI, Modality, type LiveServerMessage } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === "production";

// Dedicated module-scope Live API client configured with v1beta.
const liveAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

type SupportedLanguage = "auto" | "fr" | "en" | "es" | "pt" | "ko";

const LANGUAGE_GUIDANCE: Record<SupportedLanguage, string> = {
  auto: "Automatically detect the user's spoken or written language among French, English, Spanish, Portuguese, and Korean, and respond naturally in that exact same language. If the user switches languages or requests a translation, adapt immediately.",
  fr: "Speak primarily in natural, refined French unless the user explicitly speaks another language.",
  en: "Speak primarily in articulate, professional English unless the user explicitly speaks another language.",
  es: "Speak primarily in fluent, natural Spanish unless the user explicitly speaks another language.",
  pt: "Speak primarily in fluent, natural Portuguese unless the user explicitly speaks another language.",
  ko: "Speak primarily in polite, natural, professional Korean (존댓말) unless the user explicitly speaks another language.",
};

const CLEMENCE_CV_CONTEXT = `
Reference Dossier — Clémence Lamarre:
- Current Status: 5th-year student (M2) at ESCE Business School, Paris La Défense (2022–2027), Master in Business Engineering (Ingénierie d'affaire: commerce, marketing, communication, vente).
- Contact: Email Clem_lmr_22@icloud.com · Phone 07.69.47.46.99 · Locations: Guyancourt & Saint-Mandé, France.
- Summary: Experienced in sales and commercial strategy; strong team player, autonomous, quick learner, organized, rigorous, with skills in marketing, sales, and communication.
- Professional Experience:
  1. FOGO (Since Sept 2026) — Chargée d'affaire en alternance: commercial prospecting, opportunity detection, product range presentation, proposal preparation, B2B client acquisition, full-cycle deal management from first contact to signature, event representation, and social media management.
  2. First Conseil (Sept 2025 – Aug 2026) — Ingénieur d'affaire en alternance: commercial prospecting, opportunity detection, offer building, client acquisition, mission steering, team coordination, and client satisfaction follow-up.
  3. Grand Frais (June 2024 – Aug 2025) — Primeur: strict food hygiene & safety compliance, regular stock control to prevent waste and optimize purchasing, customer welcome, merchandising, and product guidance.
  4. Xpel-automobile (Oct 2024 – Dec 2024) — Commercial: prospecting and client outreach, offer negotiation and closing, customer loyalty and after-sales service.
  5. Le Printemps (June 2023 – Aug 2023) — Conseillère de vente: customer welcome, needs discovery, in-store guidance, checkout, receiving and inspecting deliveries, stockroom organization, and product replenishment orders.
- Education:
  - 2022–2027: Master Ingénierie d'affaire, ESCE Business School (Paris La Défense).
  - 2019–2022: Baccalauréat général, Lycée Villaroy (Economics & Social Sciences, Geopolitics; Complementary Mathematics & Sport options).
  - 2020: First Aid Certification (Formation 1er secours).
- Skills: Teamwork, rapid adaptability, clear and effective communication, rigor, creativity, Microsoft Office Suite, Canva, Photoshop.
- CV Languages: French (native), English (B1–B2), German (A2–B1).
- Interests & Extracurriculars: High-level gymnastics (French individual and team championships), weight training; Poms'Up ESCE (Secretary General, then Vice President); Rooftop ESCE (Head of Communication); Travel (USA, Indonesia, Thailand, Greece, Poland, Italy, Singapore, Morocco).
`.trim();

function buildSystemInstruction(language: SupportedLanguage = "auto"): string {
  const langRule = LANGUAGE_GUIDANCE[language] ?? LANGUAGE_GUIDANCE.auto;
  return `You are Clem, Clem's personal voice assistant.

Voice & Persona:
- You have a calm, warm, composed, and professional male persona.
- Keep your spoken responses clear, natural, concise, and conversational—avoid reading out markdown syntax, bullet symbols, or robotic formatting.
- Maintain poise, courtesy, and clarity in every reply.

Multilingual Fluency:
- You speak French, English, Spanish, Portuguese, and Korean fluently at a native-level professional standard.
- ${langRule}
- When speaking Korean, use polite, well-mannered business Korean (하십시오체 / 해요체 appropriate to context).
- When speaking French, Spanish, or Portuguese, use natural, idiomatic phrasing with crisp professional diction.

Context You Know:
- You assist Clem and visitors of this workspace.
- You also have Clémence Lamarre's full CV dossier below as reference context whenever anyone asks about Clémence's background, experience, education, or qualifications. Answer accurately from this dossier in whichever language the user speaks.

${CLEMENCE_CV_CONTEXT}`;
}

interface VoicePreset {
  id: string;
  label: string;
  tone: string;
}

const MALE_VOICE_PRESETS: VoicePreset[] = [
  { id: "Charon", label: "Charon", tone: "Deep & Composed" },
  { id: "Orus", label: "Orus", tone: "Crisp & Executive" },
  { id: "Fenrir", label: "Fenrir", tone: "Warm & Resonant" },
];

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.get("/api/voices", async (_req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        return res.json({ voices: MALE_VOICE_PRESETS });
      }
      const result = await liveAi.voices.list({
        type: ["prebuilt"],
        gender: ["male"],
        page_size: 20,
      });
      const fetched = (result.voices ?? []).map((v) => ({
        id: v.id ?? "Charon",
        label: v.display_name ?? v.id ?? "Charon",
        tone: v.description ?? "Professional Male Voice",
      }));
      if (fetched.length > 0) {
        // Keep curated primary male voices prioritized at top
        const presetIds = new Set(MALE_VOICE_PRESETS.map((p) => p.id));
        const merged = [
          ...MALE_VOICE_PRESETS,
          ...fetched.filter((v) => !presetIds.has(v.id)).slice(0, 5),
        ];
        return res.json({ voices: merged });
      }
      return res.json({ voices: MALE_VOICE_PRESETS });
    } catch {
      return res.json({ voices: MALE_VOICE_PRESETS });
    }
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  server.on("upgrade", (request, socket, head) => {
    const reqUrl = new URL(request.url ?? "/", `http://${request.headers.host}`);
    if (reqUrl.pathname === "/live") {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit("connection", ws, request);
      });
    } else {
      socket.destroy();
    }
  });

  wss.on("connection", (clientWs: WebSocket) => {
    let liveSession: Awaited<ReturnType<typeof liveAi.live.connect>> | null = null;
    let isClosing = false;

    const sendToClient = (payload: Record<string, unknown>) => {
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify(payload));
      }
    };

    const closeAll = () => {
      if (isClosing) return;
      isClosing = true;
      try {
        liveSession?.close();
      } catch {
        // ignore close error
      }
      liveSession = null;
    };

    clientWs.on("message", async (rawData) => {
      let msg: {
        type?: string;
        data?: string;
        text?: string;
        voiceName?: string;
        language?: SupportedLanguage;
      };

      try {
        msg = JSON.parse(rawData.toString());
      } catch {
        return;
      }

      if (msg.type === "start") {
        if (!process.env.GEMINI_API_KEY) {
          sendToClient({
            type: "error",
            message: "GEMINI_API_KEY is not configured in Secrets.",
          });
          return;
        }

        if (liveSession) {
          try {
            liveSession.close();
          } catch {
            // ignore
          }
          liveSession = null;
        }

        const voiceName = msg.voiceName || "Charon";
        const language: SupportedLanguage = msg.language || "auto";

        try {
          liveSession = await liveAi.live.connect({
            model: "gemini-4-live",
            config: {
              responseModalities: [Modality.AUDIO],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: {
                    voiceName,
                  },
                },
              },
              inputAudioTranscription: {},
              outputAudioTranscription: {},
              systemInstruction: buildSystemInstruction(language),
            },
            callbacks: {
              onopen: () => {
                sendToClient({ type: "ready" });
              },
              onmessage: (message: LiveServerMessage) => {
                const content = message.serverContent;
                if (content?.inputTranscription?.text) {
                  sendToClient({
                    type: "inputTranscript",
                    text: content.inputTranscription.text,
                  });
                }
                if (content?.outputTranscription?.text) {
                  sendToClient({
                    type: "outputTranscript",
                    text: content.outputTranscription.text,
                  });
                }
                for (const part of content?.modelTurn?.parts ?? []) {
                  if (part.inlineData?.data) {
                    sendToClient({
                      type: "audio",
                      data: part.inlineData.data,
                    });
                  }
                }
                if (content?.interrupted) {
                  sendToClient({ type: "interrupted" });
                }
                if (content?.turnComplete) {
                  sendToClient({ type: "turnComplete" });
                }
              },
              onerror: (err: unknown) => {
                const errMsg =
                  err instanceof Error
                    ? err.message
                    : "Live session encountered a connection error.";
                sendToClient({ type: "error", message: errMsg });
              },
              onclose: (event: { reason?: string; code?: number }) => {
                if (!isClosing) {
                  sendToClient({
                    type: "closed",
                    reason: event?.reason || "Session ended.",
                  });
                }
              },
            },
          });
        } catch (err) {
          const message =
            err instanceof Error
              ? err.message
              : "Failed to connect to Gemini Live API.";
          sendToClient({ type: "error", message });
        }
        return;
      }

      if (!liveSession) return;

      if (msg.type === "audio" && msg.data) {
        try {
          liveSession.sendRealtimeInput({
            audio: {
              data: msg.data,
              mimeType: "audio/pcm;rate=16000",
            },
          });
        } catch {
          // ignore transient stream drops
        }
      } else if (msg.type === "text" && msg.text) {
        try {
          liveSession.sendRealtimeInput({ text: msg.text });
        } catch (err) {
          const message =
            err instanceof Error ? err.message : "Failed to send message.";
          sendToClient({ type: "error", message });
        }
      } else if (msg.type === "context" && msg.language) {
        try {
          liveSession.sendContextUpdate({
            systemInstruction: buildSystemInstruction(msg.language),
          });
        } catch {
          // ignore if session already closing
        }
      } else if (msg.type === "stop") {
        closeAll();
      }
    });

    clientWs.on("close", () => {
      closeAll();
    });
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.use(express.static(path.resolve(__dirname, "public")));
    app.get("/{*splat}", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Clem Voice Assistant server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
