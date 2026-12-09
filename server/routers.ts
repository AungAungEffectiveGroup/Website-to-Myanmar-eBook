import {
  getSessionCookieName,
  getSessionCookieOptions,
} from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { z } from "zod";
import { invokeLLM } from "./_core/llm";
import { publicProcedure, router } from "./_core/trpc";

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query((opts) => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(getSessionCookieName(ctx.req), {
        ...cookieOptions,
        maxAge: -1,
      });
      return { success: true } as const;
    }),
  }),

  translation: router({
    translate: publicProcedure
      .input(z.object({ text: z.string().min(1).max(20000) }))
      .mutation(async ({ input }) => {
        try {
          const result = await invokeLLM({
            messages: [
              {
                role: "system",
                content:
                  "You are a professional translator. Translate the following Markdown documentation into formal written Myanmar (Burmese). " +
                  "Keep Markdown structure, headings, links, inline code and fenced code blocks unchanged. " +
                  "Do not translate code, commands, file names or URLs. Output only the translation.",
              },
              { role: "user", content: input.text },
            ],
            model: "gemini-2.0-flash",
          });

          const content = result.choices?.[0]?.message?.content;
          const text = typeof content === "string" ? content : "";

          if (!text) {
            throw new Error("Translation returned empty result");
          }

          return { text };
        } catch (error) {
          console.error("[translation.translate] error:", error);
          throw new Error(
            error instanceof Error
              ? `Translation failed: ${error.message}`
              : "Translation failed"
          );
        }
      }),
  }),
});

export type AppRouter = typeof appRouter;