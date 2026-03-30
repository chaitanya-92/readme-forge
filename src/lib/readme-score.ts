import { ReadmeScore, ReadmeScoreItem, ReadmeSuggestion } from "@/lib/types";

function normalized(text: string) {
  return text.toLowerCase();
}

function hasHeading(markdown: string, labels: string[]) {
  const value = normalized(markdown);
  return labels.some((label) => value.includes(`## ${label}`) || value.includes(`# ${label}`));
}

function hasCodeBlock(markdown: string) {
  return markdown.includes("```");
}

function buildItem(id: string, label: string, score: number, summary: string): ReadmeScoreItem {
  return { id, label, score, summary };
}

export function scoreReadme(markdown: string | null): ReadmeScore {
  if (!markdown || !markdown.trim()) {
    return {
      overall: 0,
      items: [
        buildItem("overview", "Overview", 0, "No project summary found."),
        buildItem("setup", "Setup", 0, "No installation or run instructions found."),
        buildItem("usage", "Usage", 0, "No usage examples or commands found."),
        buildItem("structure", "Structure", 0, "No structure, features, or project breakdown found."),
        buildItem("collaboration", "Collaboration", 0, "No contribution or license guidance found."),
      ],
      suggestions: [
        {
          title: "Start with the project summary",
          detail: "Add a concise explanation of what the repository does and who it is for.",
          priority: "high",
        },
        {
          title: "Add setup instructions",
          detail: "Include install, development, and test commands so others can run the repo quickly.",
          priority: "high",
        },
      ],
    };
  }

  const value = normalized(markdown);
  const overview = Math.min(
    100,
    (markdown.includes("# ") ? 35 : 0) +
      (markdown.split("\n").filter((line) => line.trim().length > 0).slice(0, 5).join(" ").length > 140
        ? 35
        : 0) +
      (value.includes("feature") || value.includes("overview") || value.includes("about") ? 30 : 0),
  );
  const setup = Math.min(
    100,
    (hasHeading(markdown, ["installation", "getting started", "setup"]) ? 45 : 0) +
      (hasCodeBlock(markdown) ? 35 : 0) +
      (value.includes("npm install") || value.includes("pnpm install") || value.includes("pip install") ? 20 : 0),
  );
  const usage = Math.min(
    100,
    (hasHeading(markdown, ["usage", "quick start", "example"]) ? 55 : 0) +
      (value.includes("npm run") || value.includes("curl ") || value.includes("http://") ? 25 : 0) +
      (hasCodeBlock(markdown) ? 20 : 0),
  );
  const structure = Math.min(
    100,
    (hasHeading(markdown, ["features", "tech stack", "project structure", "architecture"]) ? 70 : 0) +
      (markdown.includes("| ---") ? 15 : 0) +
      (value.includes("src/") || value.includes("├──") ? 15 : 0),
  );
  const collaboration = Math.min(
    100,
    (hasHeading(markdown, ["contributing"]) ? 45 : 0) +
      (hasHeading(markdown, ["license"]) ? 35 : 0) +
      (value.includes("pull request") || value.includes("fork") ? 20 : 0),
  );

  const items = [
    buildItem("overview", "Overview", overview, overview >= 70 ? "Clear summary present." : "Project intro needs work."),
    buildItem("setup", "Setup", setup, setup >= 70 ? "Install flow is usable." : "Setup guidance is incomplete."),
    buildItem("usage", "Usage", usage, usage >= 70 ? "Usage examples exist." : "Usage guidance is thin or missing."),
    buildItem("structure", "Structure", structure, structure >= 70 ? "Sections cover architecture and features." : "README needs better project breakdown."),
    buildItem("collaboration", "Collaboration", collaboration, collaboration >= 70 ? "Contribution and license notes exist." : "Contribution or license details are weak."),
  ];

  const suggestions: ReadmeSuggestion[] = [];

  if (overview < 70) {
    suggestions.push({
      title: "Strengthen the opening summary",
      detail: "Explain the product, audience, and value in the first screenful of the README.",
      priority: "high",
    });
  }
  if (setup < 70) {
    suggestions.push({
      title: "Document installation clearly",
      detail: "Add install, dev, and test commands with copy-pasteable code blocks.",
      priority: "high",
    });
  }
  if (usage < 70) {
    suggestions.push({
      title: "Add a real usage section",
      detail: "Show at least one command, request, or workflow example so users know how to start.",
      priority: "medium",
    });
  }
  if (structure < 70) {
    suggestions.push({
      title: "Expose repo structure",
      detail: "Describe the main folders, stack, and key capabilities inferred from the codebase.",
      priority: "medium",
    });
  }
  if (collaboration < 70) {
    suggestions.push({
      title: "Close the collaboration gaps",
      detail: "Add contribution flow, license information, and any project standards for contributors.",
      priority: "low",
    });
  }

  const overall = Math.round(items.reduce((sum, item) => sum + item.score, 0) / items.length);

  return {
    overall,
    items,
    suggestions,
  };
}
