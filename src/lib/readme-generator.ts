import {
  GenerateMode,
  GenerateReadmeResponse,
  ReadmeSection,
  ReadmeSectionId,
  RepoContext,
} from "@/lib/types";
import { scoreReadme } from "@/lib/readme-score";

const SECTION_TITLES: Record<ReadmeSectionId, string> = {
  overview: "Overview",
  features: "Features",
  stack: "Tech Stack",
  "getting-started": "Getting Started",
  scripts: "Scripts",
  structure: "Project Structure",
  contributing: "Contributing",
};

function listOrFallback(values: string[], fallback: string[]) {
  return values.length ? values : fallback;
}

function buildOverview(context: RepoContext) {
  const highlights = [
    context.frameworks.length ? `${context.frameworks.slice(0, 3).join(", ")} foundation` : null,
    context.deploymentHints[0],
    context.featureHints[0],
  ].filter(Boolean);

  return `# ${context.name}

${context.description}

## Why This Project Exists

${context.fullName} is structured around a ${
    highlights.length ? highlights.join(" with ") : "production-friendly workflow"
  }. This README was generated from the repository tree, metadata, and key configuration files so new contributors can understand the project quickly.

## Snapshot

- **Repository:** ${context.fullName}
- **Default branch:** \`${context.defaultBranch}\`
- **Primary languages:** ${context.languages.slice(0, 3).map((language) => language.name).join(", ") || "Not detected"}
- **Stars / Forks:** ${context.stars} / ${context.forks}
- **Homepage:** ${context.homepage || "Not configured"}
`;
}

function extractExistingIntro(markdown?: string | null) {
  if (!markdown) {
    return null;
  }

  const intro = markdown
    .split("\n## ")
    .at(0)
    ?.trim();

  return intro && intro.length > 30 ? intro : null;
}

function buildFeatures(context: RepoContext) {
  const bullets = listOrFallback(context.featureHints, [
    "Production-ready project layout",
    "Clear developer workflow",
    "Scalable code organization",
  ]);

  return `## Features

${bullets.map((bullet) => `- ${bullet}`).join("\n")}
${
  context.deploymentHints.length
    ? `\n${context.deploymentHints.map((hint) => `- ${hint}`).join("\n")}`
    : ""
}
${
  context.topics.length
    ? `\n## Repository Topics\n\n${context.topics.map((topic) => `- \`${topic}\``).join("\n")}`
    : ""
}
`;
}

function buildStack(context: RepoContext) {
  const stackRows = listOrFallback(
    context.frameworks,
    context.languages.slice(0, 4).map((language) => language.name),
  ).map((entry) => `| ${entry} | Referenced in repository files or dependencies |`);

  return `## Tech Stack

| Technology | Notes |
| --- | --- |
${stackRows.join("\n")}

### Language Mix

${context.languages
  .slice(0, 5)
  .map((language) => `- **${language.name}:** ${language.percent}%`)
  .join("\n")}
`;
}

function buildGettingStarted(context: RepoContext) {
  return `## Getting Started

### 1. Clone the repository

\`\`\`bash
git clone ${context.repoUrl}
cd ${context.name}
\`\`\`

### 2. Install dependencies

\`\`\`bash
${context.installCommand}
\`\`\`

### 3. Start the development environment

\`\`\`bash
${context.devCommand}
\`\`\`
${
  context.testCommand
    ? `
### 4. Run tests

\`\`\`bash
${context.testCommand}
\`\`\`
`
    : ""
}
${
  context.packageFiles.envExample
    ? `
### Environment variables

This repository ships with an \`.env.example\` file. Copy it and fill in the required values before running the app in a shared environment.
`
    : ""
}
`;
}

function buildScripts(context: RepoContext) {
  const scriptLines = [
    `- \`install\`: ${context.installCommand}`,
    `- \`dev\`: ${context.devCommand}`,
    context.testCommand ? `- \`test\`: ${context.testCommand}` : null,
  ].filter(Boolean);

  return `## Scripts

${scriptLines.join("\n")}

Adjust these commands if the repository uses workspace tooling or service-specific entry points.
`;
}

function buildStructure(context: RepoContext) {
  const directories = context.topLevelDirectories.length
    ? context.topLevelDirectories
    : ["src", "public", "config"];

  return `## Project Structure

\`\`\`text
${context.name}/
${directories.map((directory) => `├── ${directory}`).join("\n")}
└── README.md
\`\`\`

### Key Files Observed

${context.tree
  .slice(0, 10)
  .map((file) => `- \`${file}\``)
  .join("\n")}
`;
}

function buildContributing(context: RepoContext) {
  return `## Contributing

1. Fork the repository.
2. Create a focused feature branch.
3. Run the relevant validation commands before opening a pull request.
4. Document any user-facing behavior changes in this README or adjacent docs.

## License

${context.license && context.license !== "NOASSERTION"
    ? `This project is licensed under **${context.license}**.`
    : "No explicit SPDX license was detected in the repository metadata. Add one if you plan to distribute the project publicly."}
`;
}

function buildImprovedMarkdown(context: RepoContext, sections: ReadmeSection[]) {
  const existingIntro = extractExistingIntro(context.existingReadme);
  const generated = combineSections(sections);

  if (!existingIntro) {
    return generated;
  }

  const bodyWithoutTitle = generated.split("\n\n").slice(1).join("\n\n");
  return `${existingIntro}\n\n${bodyWithoutTitle}`;
}

function buildImprovedSections(context: RepoContext) {
  const sections = buildDeterministicSections(context);
  const existingIntro = extractExistingIntro(context.existingReadme);

  if (!existingIntro) {
    return sections;
  }

  return sections.map((section) =>
    section.id === "overview"
      ? {
          ...section,
          markdown: `${existingIntro}\n\n## Snapshot\n\n- **Repository:** ${context.fullName}\n- **Default branch:** \`${context.defaultBranch}\`\n- **Primary languages:** ${context.languages.slice(0, 3).map((language) => language.name).join(", ") || "Not detected"}\n- **Stars / Forks:** ${context.stars} / ${context.forks}\n- **Homepage:** ${context.homepage || "Not configured"}`,
        }
      : section,
  );
}

function buildDeterministicSections(context: RepoContext): ReadmeSection[] {
  return [
    {
      id: "overview",
      title: SECTION_TITLES.overview,
      markdown: buildOverview(context),
      summary: "Repository summary, purpose, and quick metadata snapshot.",
    },
    {
      id: "features",
      title: SECTION_TITLES.features,
      markdown: buildFeatures(context),
      summary: "Capability highlights inferred from files, topics, and dependencies.",
    },
    {
      id: "stack",
      title: SECTION_TITLES.stack,
      markdown: buildStack(context),
      summary: "Language and framework breakdown based on detected project signals.",
    },
    {
      id: "getting-started",
      title: SECTION_TITLES["getting-started"],
      markdown: buildGettingStarted(context),
      summary: "Install, run, and environment setup commands tailored to the repo.",
    },
    {
      id: "scripts",
      title: SECTION_TITLES.scripts,
      markdown: buildScripts(context),
      summary: "Common development commands collected from repo configuration.",
    },
    {
      id: "structure",
      title: SECTION_TITLES.structure,
      markdown: buildStructure(context),
      summary: "Top-level structure and representative files from the repository tree.",
    },
    {
      id: "contributing",
      title: SECTION_TITLES.contributing,
      markdown: buildContributing(context),
      summary: "Contribution flow and license note.",
    },
  ];
}

function combineSections(sections: ReadmeSection[]) {
  return sections.map((section) => section.markdown.trim()).join("\n\n");
}

async function generateWithGemini(
  context: RepoContext,
  sectionId?: ReadmeSectionId,
  mode: GenerateMode = "generate",
) {
  if (!process.env.GEMINI_API_KEY) {
    return null;
  }

  const prompt = [
    "Generate concise, production-ready README markdown.",
    "Use repository context, avoid hallucinating APIs or commands, and keep the tone practical.",
    mode === "improve"
      ? "Improve the existing README while preserving its intent and sharpening structure."
      : "Create a new README draft from the repo context.",
    sectionId ? `Return only the ${SECTION_TITLES[sectionId]} section.` : "Return a complete README split into clear sections.",
    context.existingReadme ? `Existing README:\n${context.existingReadme}` : "No existing README content was found.",
    `Repository context: ${JSON.stringify(context)}`,
  ].join("\n");

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 12_000);

  let response: Response;
  try {
    response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${process.env.GEMINI_API_KEY}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [{ text: prompt }],
            },
          ],
        }),
      },
    );
  } catch {
    return null;
  } finally {
    clearTimeout(timeoutId);
  }

  if (!response.ok) {
    return null;
  }

  const data = (await response.json()) as {
    candidates?: Array<{
      content?: {
        parts?: Array<{ text?: string }>;
      };
    }>;
  };

  return data.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("").trim() || null;
}

function assembleResponse(
  context: RepoContext,
  sections: ReadmeSection[],
  markdown: string,
  provider: GenerateReadmeResponse["provider"],
  mode: GenerateMode,
): GenerateReadmeResponse {
  return {
    context,
    sections,
    markdown,
    provider,
    mode,
    score: {
      before: mode === "improve" ? scoreReadme(context.existingReadme ?? null) : null,
      after: scoreReadme(markdown),
    },
  };
}

export async function generateReadme(
  context: RepoContext,
  mode: GenerateMode = "generate",
): Promise<GenerateReadmeResponse> {
  const sections =
    mode === "improve" ? buildImprovedSections(context) : buildDeterministicSections(context);
  const markdown =
    mode === "improve" ? buildImprovedMarkdown(context, sections) : combineSections(sections);

  return assembleResponse(context, sections, markdown, "deterministic", mode);
}

export async function regenerateSection(context: RepoContext, sectionId: ReadmeSectionId) {
  const deterministicSection = buildDeterministicSections(context).find((section) => section.id === sectionId);

  if (!deterministicSection) {
    throw new Error("Unknown section requested.");
  }

  const aiMarkdown = await generateWithGemini(context, sectionId, "improve");

  return {
    ...deterministicSection,
    markdown: aiMarkdown || deterministicSection.markdown,
  };
}
