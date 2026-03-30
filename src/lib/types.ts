export type ReadmeSectionId =
  | "overview"
  | "features"
  | "stack"
  | "getting-started"
  | "scripts"
  | "structure"
  | "contributing";

export interface RepoLanguage {
  name: string;
  bytes: number;
  percent: number;
}

export interface RepoContext {
  repoUrl: string;
  owner: string;
  name: string;
  fullName: string;
  description: string;
  homepage?: string | null;
  stars: number;
  forks: number;
  openIssues: number;
  defaultBranch: string;
  license?: string | null;
  topics: string[];
  languages: RepoLanguage[];
  tree: string[];
  topLevelDirectories: string[];
  existingReadme?: string | null;
  packageFiles: Partial<
    Record<"packageJson" | "requirements" | "pyproject" | "dockerfile" | "envExample", string | null>
  >;
  packageManager: "npm" | "pnpm" | "yarn" | "bun" | "pip" | "unknown";
  installCommand: string;
  devCommand: string;
  testCommand?: string | null;
  frameworks: string[];
  deploymentHints: string[];
  featureHints: string[];
}

export interface ReadmeSection {
  id: ReadmeSectionId;
  title: string;
  markdown: string;
  summary: string;
}

export interface GenerateReadmeResponse {
  context: RepoContext;
  sections: ReadmeSection[];
  markdown: string;
  provider: "deterministic" | "gemini";
}
