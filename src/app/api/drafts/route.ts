import { ApiError, assertString, getClientIp, jsonError, jsonOk, parseJson } from "@/lib/api";
import { listDrafts, saveDraft } from "@/lib/blob-drafts";
import { enforceRateLimit } from "@/lib/rate-limit";
import { withTimeout } from "@/lib/request-timeout";
import { SavedDraft } from "@/lib/types";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    enforceRateLimit(`drafts-list:${getClientIp(request)}`, {
      limit: 60,
      windowMs: 1000 * 60 * 10,
    });

    const { searchParams } = new URL(request.url);
    const workspaceId = assertString(searchParams.get("workspaceId"), {
      field: "workspaceId",
      min: 10,
      max: 100,
    });

    const drafts = await withTimeout(
      listDrafts(workspaceId),
      10_000,
      "Loading drafts timed out.",
    );

    return jsonOk({ drafts });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  try {
    enforceRateLimit(`drafts-save:${getClientIp(request)}`, {
      limit: 60,
      windowMs: 1000 * 60 * 10,
    });

    const body = await parseJson<Partial<SavedDraft>>(request);
    const workspaceId = assertString(body.workspaceId, {
      field: "workspaceId",
      min: 10,
      max: 100,
    });
    const repoUrl = assertString(body.repoUrl, { field: "repoUrl", min: 10, max: 300 });
    const repoName = assertString(body.repoName, { field: "repoName", min: 1, max: 200 });
    const markdown = assertString(body.markdown, { field: "markdown", min: 20, max: 200_000 });
    const summary = assertString(body.summary, { field: "summary", min: 5, max: 300 });

    if (!body.mode || !["generate", "improve"].includes(body.mode)) {
      throw new ApiError(400, "INVALID_MODE", "mode must be generate or improve.");
    }

    const now = new Date().toISOString();
    const draft: SavedDraft = {
      id: body.id ? assertString(body.id, { field: "id", min: 4, max: 100 }) : crypto.randomUUID(),
      workspaceId,
      repoUrl,
      repoName,
      markdown,
      summary,
      mode: body.mode,
      overallScore: Number(body.overallScore ?? 0),
      beforeOverallScore:
        typeof body.beforeOverallScore === "number" ? body.beforeOverallScore : null,
      provider: body.provider === "gemini" ? "gemini" : "deterministic",
      existingReadme: typeof body.existingReadme === "string" ? body.existingReadme : null,
      frameworks: Array.isArray(body.frameworks)
        ? body.frameworks.filter((entry): entry is string => typeof entry === "string").slice(0, 8)
        : [],
      createdAt: body.createdAt ?? now,
      updatedAt: now,
    };

    const savedDraft = await withTimeout(
      saveDraft(draft),
      10_000,
      "Saving draft timed out.",
    );

    return jsonOk({ draft: savedDraft });
  } catch (error) {
    return jsonError(error);
  }
}
