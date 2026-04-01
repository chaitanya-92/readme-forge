import { assertString, getClientIp, jsonError, jsonOk } from "@/lib/api";
import { deleteDraft, getDraft } from "@/lib/blob-drafts";
import { enforceRateLimit } from "@/lib/rate-limit";
import { withTimeout } from "@/lib/request-timeout";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{ draftId: string }>;
};

export async function GET(request: Request, context: RouteContext) {
  try {
    enforceRateLimit(`drafts-get:${getClientIp(request)}`, {
      limit: 100,
      windowMs: 1000 * 60 * 10,
    });

    const { searchParams } = new URL(request.url);
    const workspaceId = assertString(searchParams.get("workspaceId"), {
      field: "workspaceId",
      min: 10,
      max: 100,
    });
    const { draftId } = await context.params;

    const draft = await withTimeout(
      getDraft(workspaceId, draftId),
      10_000,
      "Loading draft timed out.",
    );

    return jsonOk({ draft });
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  try {
    enforceRateLimit(`drafts-delete:${getClientIp(request)}`, {
      limit: 40,
      windowMs: 1000 * 60 * 10,
    });

    const { searchParams } = new URL(request.url);
    const workspaceId = assertString(searchParams.get("workspaceId"), {
      field: "workspaceId",
      min: 10,
      max: 100,
    });
    const { draftId } = await context.params;

    await withTimeout(deleteDraft(workspaceId, draftId), 10_000, "Deleting draft timed out.");

    return jsonOk({ deleted: true });
  } catch (error) {
    return jsonError(error);
  }
}
