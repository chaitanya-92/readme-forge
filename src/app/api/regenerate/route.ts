import { buildRepoContext } from "@/lib/github";
import { regenerateSection } from "@/lib/readme-generator";
import { ReadmeSectionId } from "@/lib/types";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      repoUrl?: string;
      sectionId?: ReadmeSectionId;
    };

    if (!body.repoUrl || !body.sectionId) {
      return Response.json(
        { error: "Repository URL and section ID are required." },
        { status: 400 },
      );
    }

    const context = await buildRepoContext(body.repoUrl);
    const section = await regenerateSection(context, body.sectionId);

    return Response.json({ section });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to regenerate the requested section.",
      },
      { status: 500 },
    );
  }
}
