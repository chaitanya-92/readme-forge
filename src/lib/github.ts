import { PullRequestPayload, RepoContext, RepoFileSignal, RepoLanguage } from "@/lib/types";

const GITHUB_API_BASE = "https://api.github.com";

const ROOT_CANDIDATES = [
  "package.json",
  "pnpm-lock.yaml",
  "yarn.lock",
  "package-lock.json",
  "bun.lockb",
  "requirements.txt",
  "pyproject.toml",
  "Dockerfile",
  ".env.example",
  "README.md",
  "readme.md",
  "docker-compose.yml",
  "docker-compose.yaml",
  "vercel.json",
  "tsconfig.json",
  "next.config.js",
  "next.config.ts",
  "vite.config.ts",
  "vite.config.js",
];

type RepoApiResponse = {
  name: string;
  full_name: string;
  description: string | null;
  homepage: string | null;
  stargazers_count: number;
  forks_count: number;
  open_issues_count: number;
  default_branch: string;
  topics?: string[];
  license?: { spdx_id: string | null } | null;
};

type TreeApiResponse = {
  tree: Array<{ path: string; type: "blob" | "tree" }>;
};

function getDefaultGitHubToken() {
  return process.env.GITHUB_TOKEN ?? process.env.GITHUB_BOT_TOKEN ?? null;
}

function githubHeaders(token = getDefaultGitHubToken()) {
  const headers: HeadersInit = {
    Accept: "application/vnd.github+json",
    "User-Agent": "readme-forge",
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  return headers;
}

async function githubJson<T>(path: string, init?: RequestInit, token?: string): Promise<T> {
  const response = await fetch(`${GITHUB_API_BASE}${path}`, {
    ...init,
    headers: {
      ...githubHeaders(token),
      ...(init?.headers ?? {}),
    },
    next: { revalidate: 0 },
  });

  if (!response.ok) {
    throw new Error(`GitHub API request failed for ${path}`);
  }

  return response.json() as Promise<T>;
}

async function fetchRawFile(owner: string, repo: string, branch: string, path: string) {
  const response = await fetch(
    `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${path}`,
    {
      headers: githubHeaders(),
      next: { revalidate: 0 },
    },
  );

  if (!response.ok) {
    return null;
  }

  return response.text();
}

function parseRepoUrl(repoUrl: string) {
  const match = repoUrl
    .trim()
    .match(/^https?:\/\/github\.com\/([^/\s]+)\/([^/\s]+?)(?:\.git|\/)?$/i);

  if (!match) {
    throw new Error("Enter a valid public GitHub repository URL.");
  }

  return {
    owner: match[1],
    repo: match[2],
  };
}

export function parseGitHubRepoUrl(repoUrl: string) {
  return parseRepoUrl(repoUrl);
}

function summarizeLanguages(languages: Record<string, number>) {
  const total = Object.values(languages).reduce((sum, value) => sum + value, 0) || 1;

  return Object.entries(languages)
    .map(([name, bytes]) => ({
      name,
      bytes,
      percent: Number(((bytes / total) * 100).toFixed(1)),
    }))
    .sort((left, right) => right.bytes - left.bytes) satisfies RepoLanguage[];
}

function detectPackageManager(tree: string[]) {
  if (tree.includes("pnpm-lock.yaml")) return "pnpm";
  if (tree.includes("yarn.lock")) return "yarn";
  if (tree.includes("bun.lockb")) return "bun";
  if (tree.includes("package-lock.json") || tree.includes("package.json")) return "npm";
  if (tree.includes("requirements.txt") || tree.includes("pyproject.toml")) return "pip";
  return "unknown";
}

function parsePackageJson(packageJsonRaw?: string | null) {
  if (!packageJsonRaw) {
    return null;
  }

  try {
    return JSON.parse(packageJsonRaw) as {
      name?: string;
      description?: string;
      scripts?: Record<string, string>;
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
    };
  } catch {
    return null;
  }
}

function trimSnippet(content?: string | null) {
  if (!content) {
    return null;
  }

  return content.split("\n").slice(0, 12).join("\n").slice(0, 500);
}

function detectFrameworks(
  packageJson: ReturnType<typeof parsePackageJson>,
  tree: string[],
  topics: string[],
) {
  const dependencyNames = new Set([
    ...Object.keys(packageJson?.dependencies ?? {}),
    ...Object.keys(packageJson?.devDependencies ?? {}),
    ...topics,
  ]);

  const frameworks = [
    ["next", "Next.js"],
    ["react", "React"],
    ["vite", "Vite"],
    ["express", "Express"],
    ["nestjs", "NestJS"],
    ["tailwindcss", "Tailwind CSS"],
    ["typescript", "TypeScript"],
    ["prisma", "Prisma"],
    ["mongoose", "Mongoose"],
    ["docker", "Docker"],
  ]
    .filter(([dependency]) => dependencyNames.has(dependency))
    .map(([, label]) => label);

  if (tree.some((path) => path.startsWith(".github/workflows/"))) {
    frameworks.push("GitHub Actions");
  }

  return Array.from(new Set(frameworks));
}

function detectFeatureHints(tree: string[], frameworks: string[], topics: string[]) {
  const featureHints = new Set<string>();

  if (frameworks.includes("Next.js") || frameworks.includes("React")) {
    featureHints.add("Interactive web interface");
  }

  if (tree.some((path) => path.startsWith("src/app/api/")) || frameworks.includes("Express")) {
    featureHints.add("Backend API endpoints");
  }

  if (tree.includes("Dockerfile")) {
    featureHints.add("Container-friendly deployment");
  }

  if (tree.some((path) => path.includes("test") || path.includes("spec"))) {
    featureHints.add("Automated test coverage");
  }

  if (topics.some((topic) => ["ai", "generator", "automation", "developer-tools"].includes(topic))) {
    featureHints.add("Automation-focused workflow");
  }

  if (!featureHints.size) {
    featureHints.add("Production-oriented project structure");
    featureHints.add("Focused developer experience");
  }

  return Array.from(featureHints);
}

function detectDeploymentHints(tree: string[]) {
  const hints = new Set<string>();

  if (tree.includes("vercel.json") || tree.some((path) => path.includes("next.config"))) {
    hints.add("Vercel-ready frontend");
  }

  if (tree.includes("Dockerfile")) {
    hints.add("Docker image support");
  }

  if (tree.some((path) => path.startsWith(".github/workflows/"))) {
    hints.add("CI automation");
  }

  return Array.from(hints);
}

function deriveCommands(packageManager: RepoContext["packageManager"], packageJsonRaw?: string | null) {
  const packageJson = parsePackageJson(packageJsonRaw);
  const scripts = packageJson?.scripts ?? {};

  if (packageManager === "pip") {
    return {
      installCommand: scripts.install ?? "pip install -r requirements.txt",
      devCommand: scripts.dev ?? scripts.start ?? "python main.py",
      testCommand: scripts.test ?? null,
      scripts,
    };
  }

  const base = {
    npm: {
      install: "npm install",
      dev: "npm run dev",
      test: "npm test",
    },
    pnpm: {
      install: "pnpm install",
      dev: "pnpm dev",
      test: "pnpm test",
    },
    yarn: {
      install: "yarn",
      dev: "yarn dev",
      test: "yarn test",
    },
    bun: {
      install: "bun install",
      dev: "bun dev",
      test: "bun test",
    },
    unknown: {
      install: "npm install",
      dev: "npm run dev",
      test: "npm test",
    },
  }[packageManager];

  return {
    installCommand: scripts.install ?? base.install,
    devCommand: scripts.dev ?? scripts.start ?? base.dev,
    testCommand: scripts.test ?? null,
    scripts,
  };
}

function collectRepoSignals(
  tree: string[],
  fileMap: Array<[string, string | null]>,
): RepoFileSignal[] {
  const labels: Record<string, string> = {
    "package.json": "Node package manifest",
    "requirements.txt": "Python requirements",
    "pyproject.toml": "Python project config",
    "Dockerfile": "Docker build config",
    "docker-compose.yml": "Compose services",
    "docker-compose.yaml": "Compose services",
    ".env.example": "Environment template",
    "vercel.json": "Vercel deployment config",
    "tsconfig.json": "TypeScript config",
    "next.config.ts": "Next.js config",
    "next.config.js": "Next.js config",
    "vite.config.ts": "Vite config",
    "vite.config.js": "Vite config",
  };

  const signals = fileMap
    .filter(([path]) => labels[path])
    .map(([path, content]) => ({
      path,
      label: labels[path],
      snippet: trimSnippet(content),
    }));

  const workflow = tree.find((path) => path.startsWith(".github/workflows/"));
  if (workflow) {
    signals.push({
      path: workflow,
      label: "GitHub Actions workflow",
      snippet: null,
    });
  }

  return signals.slice(0, 8);
}

async function githubRequestWithToken(path: string, token?: string, init?: RequestInit) {
  const response = await fetch(`${GITHUB_API_BASE}${path}`, {
    ...init,
    headers: {
      ...githubHeaders(token),
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });

  if (!response.ok) {
    const details = await response.text();
    throw new Error(`GitHub request failed for ${path}: ${details}`);
  }

  return response;
}

async function githubMaybeJson<T>(path: string, token?: string) {
  const response = await fetch(`${GITHUB_API_BASE}${path}`, {
    headers: githubHeaders(token),
    next: { revalidate: 0 },
  });

  if (response.status === 404) {
    return null;
  }

  if (!response.ok) {
    const details = await response.text();
    throw new Error(`GitHub request failed for ${path}: ${details}`);
  }

  return (await response.json()) as T;
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForFork(owner: string, repo: string, token: string) {
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const fork = await githubMaybeJson<RepoApiResponse>(`/repos/${owner}/${repo}`, token);
    if (fork?.default_branch) {
      return fork;
    }

    await sleep(1500);
  }

  throw new Error("Timed out while waiting for the bot fork to become ready.");
}

export async function buildRepoContext(repoUrl: string): Promise<RepoContext> {
  const { owner, repo } = parseRepoUrl(repoUrl);

  const repoData = await githubJson<RepoApiResponse>(`/repos/${owner}/${repo}`);
  const [languagesData, treeData] = await Promise.all([
    githubJson<Record<string, number>>(`/repos/${owner}/${repo}/languages`),
    githubJson<TreeApiResponse>(
      `/repos/${owner}/${repo}/git/trees/${repoData.default_branch}?recursive=1`,
    ),
  ]);

  const tree = treeData.tree
    .filter((entry) => entry.type === "blob")
    .map((entry) => entry.path)
    .filter((path) => !path.startsWith("node_modules/"));

  const rootFiles = new Set(tree.filter((path) => !path.includes("/")));

  const fileMap = await Promise.all(
    ROOT_CANDIDATES.filter((candidate) => rootFiles.has(candidate)).map(
      async (path): Promise<[string, string | null]> => [
        path,
        await fetchRawFile(owner, repo, repoData.default_branch, path),
      ],
    ),
  );

  const packageFiles = {
    packageJson: fileMap.find(([path]) => path === "package.json")?.[1] ?? null,
    requirements: fileMap.find(([path]) => path === "requirements.txt")?.[1] ?? null,
    pyproject: fileMap.find(([path]) => path === "pyproject.toml")?.[1] ?? null,
    dockerfile: fileMap.find(([path]) => path === "Dockerfile")?.[1] ?? null,
    envExample: fileMap.find(([path]) => path === ".env.example")?.[1] ?? null,
  };

  const packageManager = detectPackageManager(tree);
  const languages = summarizeLanguages(languagesData);
  const frameworks = detectFrameworks(parsePackageJson(packageFiles.packageJson), tree, repoData.topics ?? []);
  const featureHints = detectFeatureHints(tree, frameworks, repoData.topics ?? []);
  const deploymentHints = detectDeploymentHints(tree);
  const commands = deriveCommands(packageManager, packageFiles.packageJson);
  const parsedPackageJson = parsePackageJson(packageFiles.packageJson);
  const topLevelDirectories = Array.from(
    new Set(
      tree
        .filter((path) => path.includes("/"))
        .map((path) => path.split("/")[0])
        .filter(Boolean),
    ),
  ).slice(0, 8);

  const existingReadmePath =
    tree.find((path) => path.toLowerCase() === "readme.md") ??
    tree.find((path) => path.toLowerCase().endsWith("/readme.md"));
  const existingReadme = existingReadmePath
    ? await fetchRawFile(owner, repo, repoData.default_branch, existingReadmePath)
    : null;
  const repoSignals = collectRepoSignals(tree, fileMap);

  return {
    repoUrl,
    owner,
    name: repoData.name,
    fullName: repoData.full_name,
    description: repoData.description ?? "A GitHub project that needs a sharper README.",
    homepage: repoData.homepage,
    stars: repoData.stargazers_count,
    forks: repoData.forks_count,
    openIssues: repoData.open_issues_count,
    defaultBranch: repoData.default_branch,
    license: repoData.license?.spdx_id ?? null,
    topics: repoData.topics ?? [],
    languages,
    tree,
    topLevelDirectories,
    existingReadme,
    packageFiles,
    packageManager,
    installCommand: commands.installCommand,
    devCommand: commands.devCommand,
    testCommand: commands.testCommand,
    scripts: parsedPackageJson?.scripts ?? {},
    frameworks,
    deploymentHints,
    featureHints,
    repoSignals,
  };
}

export async function createReadmePullRequest({
  repoUrl,
  markdown,
  title,
  body,
}: PullRequestPayload) {
  const botToken = process.env.GITHUB_BOT_TOKEN;
  const botOwner = process.env.GITHUB_BOT_OWNER;

  if (!botToken || !botOwner) {
    throw new Error("GITHUB_BOT_TOKEN and GITHUB_BOT_OWNER are required to open PRs via the bot.");
  }

  const { owner, repo } = parseRepoUrl(repoUrl);
  const [repoData, botViewer] = await Promise.all([
    githubJson<RepoApiResponse>(`/repos/${owner}/${repo}`, undefined, botToken),
    githubJson<{ login: string }>(`/user`, undefined, botToken),
  ]);

  const baseBranch = repoData.default_branch;
  const branchName = `readme-forge/${Date.now()}`;

  const forkRequestBody =
    botOwner !== botViewer.login ? { organization: botOwner } : {};

  try {
    await githubRequestWithToken(`/repos/${owner}/${repo}/forks`, botToken, {
      method: "POST",
      body: JSON.stringify(forkRequestBody),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown GitHub fork error.";
    if (!message.includes("name already exists on this account") && !message.includes("fork already exists")) {
      throw error;
    }
  }

  const forkRepo = await waitForFork(botOwner, repo, botToken);

  const refResponse = await githubJson<{ object: { sha: string } }>(
    `/repos/${botOwner}/${repo}/git/ref/heads/${forkRepo.default_branch}`,
    undefined,
    botToken,
  );

  await githubRequestWithToken(`/repos/${botOwner}/${repo}/git/refs`, botToken, {
    method: "POST",
    body: JSON.stringify({
      ref: `refs/heads/${branchName}`,
      sha: refResponse.object.sha,
    }),
  });

  const readmeResponse = await fetch(
    `${GITHUB_API_BASE}/repos/${botOwner}/${repo}/contents/README.md?ref=${branchName}`,
    {
      headers: githubHeaders(botToken),
    },
  );

  const existing = readmeResponse.ok
    ? ((await readmeResponse.json()) as { sha: string })
    : null;

  await githubRequestWithToken(`/repos/${botOwner}/${repo}/contents/README.md`, botToken, {
    method: "PUT",
    body: JSON.stringify({
      message: "docs: update README via Readme Forge",
      content: Buffer.from(markdown, "utf8").toString("base64"),
      branch: branchName,
      sha: existing?.sha,
    }),
  });

  const prResponse = await githubRequestWithToken(`/repos/${owner}/${repo}/pulls`, botToken, {
    method: "POST",
    body: JSON.stringify({
      title: title ?? "Improve README with Readme Forge",
      head: `${botOwner}:${branchName}`,
      base: baseBranch,
      body:
        body ??
        "This pull request updates the repository README using Readme Forge's generated draft.",
      maintainer_can_modify: true,
    }),
  });

  return (await prResponse.json()) as { html_url: string; number: number };
}
