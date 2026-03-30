import { buildRepoContext } from "@/lib/github";
import { generateReadme } from "@/lib/readme-generator";
import { GenerateMode } from "@/lib/types";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { repoUrl?: string; mode?: GenerateMode };

    if (!body.repoUrl) {
      return Response.json({ error: "Repository URL is required." }, { status: 400 });
    }

    const context = await buildRepoContext(body.repoUrl);
    const result = await generateReadme(context, body.mode ?? "generate");

    return Response.json(result);
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to generate README from the provided repository.",
      },
      { status: 500 },
    );
  }
}
