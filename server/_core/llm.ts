import { GoogleGenerativeAI } from "@google/generative-ai";

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

if (!GEMINI_API_KEY) {
  console.warn("[llm] GEMINI_API_KEY is not set. Translation will fail.");
}

const genAI = GEMINI_API_KEY ? new GoogleGenerativeAI(GEMINI_API_KEY) : null;

export type LLMMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

export type LLMResult = {
  choices: Array<{
    message: {
      content: string;
    };
  }>;
};

export async function invokeLLM(options: {
  messages: LLMMessage[];
  model?: string;
}): Promise<LLMResult> {
  if (!genAI) {
    throw new Error("GEMINI_API_KEY is not configured on the server.");
  }

  const modelName = options.model || "gemini-2.0-flash";
  const model = genAI.getGenerativeModel({ model: modelName });

  // Gemini does not have a separate "system" role like OpenAI.
  // We merge system messages into the first user prompt.
  const systemMessages = options.messages.filter((m) => m.role === "system");
  const conversationMessages = options.messages.filter((m) => m.role !== "system");

  const systemInstruction = systemMessages.map((m) => m.content).join("\n\n");

  const promptParts = conversationMessages.map((m) => {
    const prefix = m.role === "user" ? "User: " : "Assistant: ";
    return `${prefix}${m.content}`;
  });

  const finalPrompt = systemInstruction
    ? `${systemInstruction}\n\n${promptParts.join("\n\n")}`
    : promptParts.join("\n\n");

  const result = await model.generateContent(finalPrompt);
  const response = await result.response;
  const text = response.text();

  return {
    choices: [
      {
        message: {
          content: text,
        },
      },
    ],
  };
}
