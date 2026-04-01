import { ApiError, assertString, getClientIp, jsonError, jsonOk, parseJson } from "@/lib/api";
import { createReadmePullRequest } from "@/lib/github";
import { enforceRateLimit } from "@/lib/rate-limit";
import { withTimeout } from "@/lib/request-timeout";
import { PullRequestPayload } from "@/lib/types";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    enforceRateLimit(`pull-request:${getClientIp(request)}`, {
      limit: 10,
      windowMs: 1000 * 60 * 10,
    });

    const body = await parseJson<PullRequestPayload>(request);
    const repoUrl = assertString(body.repoUrl, { field: "repoUrl", min: 10, max: 300 });
    const markdown = assertString(body.markdown, {
      field: "markdown",
      min: 20,
      max: 200_000,
    });

    if (!process.env.GITHUB_BOT_TOKEN || !process.env.GITHUB_BOT_OWNER) {
      throw new ApiError(
        503,
        "MISSING_GITHUB_BOT_CONFIG",
        "Bot PR export is not configured on this deployment yet.",
      );
    }

    const pullRequest = await withTimeout(
      createReadmePullRequest({
        ...body,
        repoUrl,
        markdown,
      }),
      20_000,
      "Pull request creation timed out.",
    );

    return jsonOk({ pullRequest });
  } catch (error) {
    return jsonError(error);
  }
}
