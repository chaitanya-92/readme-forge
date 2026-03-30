import { createReadmePullRequest } from "@/lib/github";
import { PullRequestPayload } from "@/lib/types";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as PullRequestPayload;

    if (!body.repoUrl || !body.markdown) {
      return Response.json(
        { error: "Repository URL and markdown are required." },
        { status: 400 },
      );
    }

    const pullRequest = await createReadmePullRequest(body);

    return Response.json({ pullRequest });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to create the pull request.",
      },
      { status: 500 },
    );
  }
}
