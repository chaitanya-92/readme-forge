import { ApiError, assertString, getClientIp, jsonError, jsonOk, parseJson } from "@/lib/api";
import { regenerateSection } from "@/lib/readme-generator";
import { ReadmeSectionId } from "@/lib/types";
import { enforceRateLimit } from "@/lib/rate-limit";
import { withTimeout } from "@/lib/request-timeout";
import { getRepoContext } from "@/lib/service";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    enforceRateLimit(`regenerate:${getClientIp(request)}`, {
      limit: 40,
      windowMs: 1000 * 60 * 10,
    });

    const body = await parseJson<{
      repoUrl?: string;
      sectionId?: ReadmeSectionId;
    }>(request);

    const repoUrl = assertString(body.repoUrl, {
      field: "repoUrl",
      min: 10,
      max: 300,
    });

    if (!body.sectionId) {
      throw new ApiError(400, "INVALID_SECTION", "sectionId is required.");
    }

    const section = await withTimeout(
      getRepoContext(repoUrl).then((context) => regenerateSection(context, body.sectionId!)),
      15_000,
      "Section regeneration timed out for this repository.",
    );

    return jsonOk({ section });
  } catch (error) {
    return jsonError(error);
  }
}
