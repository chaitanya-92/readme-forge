export type ReadmeSectionId =
  | "overview"
  | "features"
  | "stack"
  | "getting-started"
  | "scripts"
  | "structure"
  | "contributing";

export type GenerateMode = "generate" | "improve";

export interface RepoLanguage {
  name: string;
  bytes: number;
  percent: number;
}

export interface RepoFileSignal {
  path: string;
  label: string;
  snippet?: string | null;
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
  scripts: Record<string, string>;
  frameworks: string[];
  deploymentHints: string[];
  featureHints: string[];
  repoSignals: RepoFileSignal[];
}

export interface ReadmeSection {
  id: ReadmeSectionId;
  title: string;
  markdown: string;
  summary: string;
}

export interface ReadmeScoreItem {
  id: string;
  label: string;
  score: number;
  summary: string;
}

export interface ReadmeSuggestion {
  title: string;
  detail: string;
  priority: "high" | "medium" | "low";
}

export interface ReadmeScore {
  overall: number;
  items: ReadmeScoreItem[];
  suggestions: ReadmeSuggestion[];
}

export interface GenerateReadmeResponse {
  context: RepoContext;
  sections: ReadmeSection[];
  markdown: string;
  provider: "deterministic" | "gemini";
  mode: GenerateMode;
  score: {
    before: ReadmeScore | null;
    after: ReadmeScore;
  };
}

export interface PullRequestPayload {
  repoUrl: string;
  markdown: string;
  title?: string;
  body?: string;
}

export interface ApiSuccess<T> {
  ok: true;
  data: T;
}

export interface ApiFailure {
  ok: false;
  error: {
    code: string;
    message: string;
  };
}

export type ApiResponse<T> = ApiSuccess<T> | ApiFailure;

export interface SavedDraft {
  id: string;
  workspaceId: string;
  repoUrl: string;
  repoName: string;
  mode: GenerateMode;
  markdown: string;
  summary: string;
  overallScore: number;
  beforeOverallScore?: number | null;
  provider?: "deterministic" | "gemini";
  existingReadme?: string | null;
  frameworks?: string[];
  createdAt: string;
  updatedAt: string;
}
