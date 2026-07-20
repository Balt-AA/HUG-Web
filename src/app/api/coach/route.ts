import { NextResponse } from "next/server";
import { mockAiReview } from "@/lib/aiClient";
import type { RuleWarning, TrainingSession } from "@/domain/types";
import { errorResponse, HttpError, requireProfile, requireSameOrigin } from "@/server/http";

export async function POST(request: Request) {
  try {
    requireSameOrigin(request);
    await requireProfile(request, ["instructor", "admin"]);
    const body = (await request.json()) as { session?: TrainingSession; warnings?: RuleWarning[] };
    if (!body.session || !Array.isArray(body.warnings)) throw new HttpError("AI 코치 입력이 올바르지 않습니다.");
    if (!process.env.OPENAI_API_KEY || process.env.AI_PROVIDER === "mock") {
      return NextResponse.json(mockAiReview(body.session, body.warnings));
    }

    try {
      const response = await fetch("https://api.openai.com/v1/responses", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${process.env.OPENAI_API_KEY}`
        },
        body: JSON.stringify({
          model: process.env.OPENAI_MODEL ?? "gpt-4.1-mini",
          input: [
            {
              role: "system",
              content:
                "You are a Korean disaster shelter tabletop training coach. Use only the provided session, warnings, ledgers, placements, and cards. Return strict JSON with summary, criticalIssues, goodDecisions, recommendedNextActions, questionsForTrainees, aarDraft."
            },
            {
              role: "user",
              content: JSON.stringify({ session: body.session, warnings: body.warnings })
            }
          ],
          text: {
            format: {
              type: "json_schema",
              name: "web_hug_coach",
              schema: {
                type: "object",
                additionalProperties: false,
                required: ["summary", "criticalIssues", "goodDecisions", "recommendedNextActions", "questionsForTrainees", "aarDraft"],
                properties: {
                  summary: { type: "string" },
                  criticalIssues: { type: "array", items: { type: "string" } },
                  goodDecisions: { type: "array", items: { type: "string" } },
                  recommendedNextActions: { type: "array", items: { type: "string" } },
                  questionsForTrainees: { type: "array", items: { type: "string" } },
                  aarDraft: { type: "string" }
                }
              }
            }
          }
        })
      });
      if (!response.ok) throw new Error("AI provider request failed");
      const data = await response.json();
      const text = data.output_text ?? data.output?.[0]?.content?.[0]?.text;
      return NextResponse.json(JSON.parse(text));
    } catch {
      return NextResponse.json(mockAiReview(body.session, body.warnings));
    }
  } catch (error) { return errorResponse(error); }
}
