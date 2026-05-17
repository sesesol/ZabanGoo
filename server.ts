import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // Helper function to initialize Gemini
  const getAiParams = () => {
    const key = process.env.GEMINI_API_KEY;
    if (!key) {
      throw new Error("GEMINI_API_KEY is not set.");
    }
    return new GoogleGenAI({
      apiKey: key,
      httpOptions: { headers: { "User-Agent": "aistudio-build" } },
    });
  };

  // API Route: Generate a textual lesson
  app.post("/api/generate-lesson", async (req, res) => {
    try {
      const { targetLanguage, level, topic } = req.body;
      const ai = getAiParams();

      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: `You are an expert, encouraging language teacher. 
The student is learning ${targetLanguage} at the ${level} (CEFR) level.
Generate a structured, engaging lesson about "${topic}".
Instructions:
- The lesson MUST be written COMPLETELY in ${targetLanguage}.
- Provide clear explanations and examples in ${targetLanguage}.
- DO NOT use Persian (Farsi) or any other language except ${targetLanguage}.
- Highlight key vocabulary or grammar points.
- Output strictly in Markdown format.`,
      });

      res.json({ text: response.text });
    } catch (e: any) {
      console.error("Generate Lesson Error:", e);
      if (e?.status === 429 || e?.message?.includes('429')) {
        return res.status(429).json({ error: "API-Kontingent erschöpft. Bitte versuche es später noch einmal." });
      }
      res.status(500).json({ error: e.message || "Failed to generate lesson" });
    }
  });

  // API Route: Translate a word
  app.post("/api/translate", async (req, res) => {
    try {
      const { text, targetLanguage } = req.body;
      const ai = getAiParams();

      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: `Translate the following ${targetLanguage} word/phrase to Persian (Farsi). ONLY output the direct Persian translation and nothing else. Word: "${text}"`,
      });

      res.json({ translation: response.text?.trim() });
    } catch (e: any) {
      console.error("Translate Error:", e);
      res.status(500).json({ error: e.message || "Failed to translate" });
    }
  });

  // API Route: Generate vocabulary flashcards
  app.post("/api/generate-flashcards", async (req, res) => {
    try {
      const { targetLanguage, level, topic } = req.body;
      const ai = getAiParams();

      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: `Generate 10 highly useful vocabulary flashcards for a student learning ${targetLanguage} (${level} level) regarding the topic: "${topic}".`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                term: { type: Type.STRING, description: `The word or phrase in ${targetLanguage}` },
                translation: { type: Type.STRING, description: "The Persian (Farsi) translation" },
                example: { type: Type.STRING, description: `A practical example sentence in ${targetLanguage}` },
                exampleTranslation: { type: Type.STRING, description: "The translation of the example sentence in Persian" },
              },
              required: ["term", "translation", "example", "exampleTranslation"],
            },
          },
        },
      });

      const data = JSON.parse(response.text || "[]");
      res.json({ flashcards: data });
    } catch (e: any) {
      console.error("Generate Flashcards Error:", e);
      if (e?.status === 429 || e?.message?.includes('429')) {
        return res.status(429).json({ error: "API-Kontingent erschöpft. Bitte versuche es später noch einmal." });
      }
      res.status(500).json({ error: e.message || "Failed to generate flashcards" });
    }
  });

  // API Route: Generate a short quiz
  app.post("/api/generate-quiz", async (req, res) => {
    try {
      const { targetLanguage, level, topic } = req.body;
      const ai = getAiParams();

      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: `Generate a 5-question multiple choice quiz for a student learning ${targetLanguage} (${level} level) about "${topic}". Test vocabulary or grammar. The question and options MUST be exclusively in ${targetLanguage}. The explanation should be in Persian.`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                questionText: { type: Type.STRING, description: `The quiz question text in ${targetLanguage}` },
                options: { 
                  type: Type.ARRAY, 
                  items: { type: Type.STRING },
                  description: `4 possible answer options in ${targetLanguage}`
                },
                correctAnswerIndex: { type: Type.INTEGER, description: "0-based index of the correct option" },
                explanation: { type: Type.STRING, description: "Explanation of the answer in Persian" },
              },
              required: ["questionText", "options", "correctAnswerIndex", "explanation"],
            },
          },
        },
      });

      const data = JSON.parse(response.text || "[]");
      res.json({ quiz: data });
    } catch (e: any) {
      console.error("Generate Quiz Error:", e);
      if (e?.status === 429 || e?.message?.includes('429')) {
        return res.status(429).json({ error: "API-Kontingent erschöpft. Bitte versuche es später noch einmal." });
      }
      res.status(500).json({ error: e.message || "Failed to generate quiz" });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
