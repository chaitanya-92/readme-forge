import { ApiError, assertString, getClientIp, jsonError, jsonOk, parseJson } from "@/lib/api";
import { generateReadme } from "@/lib/readme-generator";
import { GenerateMode } from "@/lib/types";
import { enforceRateLimit } from "@/lib/rate-limit";
import { withTimeout } from "@/lib/request-timeout";
import { getRepoContext } from "@/lib/service";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    enforceRateLimit(`generate:${getClientIp(request)}`, {
      limit: 20,
      windowMs: 1000 * 60 * 10,
    });

    const body = await parseJson<{ repoUrl?: string; mode?: GenerateMode }>(request);
    const repoUrl = assertString(body.repoUrl, {
      field: "repoUrl",
      min: 10,
      max: 300,
    });
    const mode = body.mode ?? "generate";

    if (!["generate", "improve"].includes(mode)) {
      throw new ApiError(400, "INVALID_MODE", "mode must be generate or improve.");
    }

    const result = await withTimeout(
      getRepoContext(repoUrl).then((context) => generateReadme(context, mode)),
      20_000,
      "README generation timed out for this repository.",
    );

    return jsonOk(result);
  } catch (error) {
    return jsonError(error);
  }
}
