"use client";

import { useDeferredValue, useEffect, useMemo, useState, useTransition } from "react";
import ReactMarkdown from "react-markdown";
import {
  Copy,
  Download,
  FileCode2,
  GitBranch,
  GitPullRequest,
  LoaderCircle,
  Minus,
  Plus,
  SearchCode,
  Sparkles,
  Trash2,
  WandSparkles,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { GlassModal } from "@/components/ui/glass-modal";
import { GlassToastViewport, type GlassToastItem } from "@/components/ui/glass-toast";
import { Input } from "@/components/ui/input";
import { addHistoryItem, readHistory, type HistoryItem } from "@/lib/generation-history";
import { createMarkdownDiff } from "@/lib/markdown-diff";
import { getWorkspaceId } from "@/lib/workspace";
import type {
  ApiResponse,
  GenerateMode,
  GenerateReadmeResponse,
  ReadmeScore,
  ReadmeSection,
  RepoContext,
  SavedDraft,
} from "@/lib/types";

const EXAMPLES = [
  "https://github.com/vercel/next.js",
  "https://github.com/tailwindlabs/tailwindcss",
  "https://github.com/facebook/react",
];

const FEATURES = [
  {
    icon: SearchCode,
    title: "Repo-aware parsing",
    note: "real files",
    description:
      "Scans actual config files, scripts, workflows, and structure instead of relying only on metadata.",
  },
  {
    icon: FileCode2,
    title: "Fix existing README",
    note: "keep the good parts",
    description:
      "Improves the README already in the repository and keeps the strong parts instead of replacing everything.",
  },
  {
    icon: WandSparkles,
    title: "Score and rewrite",
    note: "clean it up",
    description:
      "Highlights weak sections, shows suggestions, and lets you regenerate only the parts that need work.",
  },
];

const DEFAULT_MARKDOWN = `# Readme Forge

Generate a polished GitHub README instantly.

## What you get

- Fresh README generation
- Existing README improvement
- Repo-aware parsing from real files
- Score-based suggestions and cleaner markdown
`;

function joinMarkdown(sections: ReadmeSection[]) {
  return sections.map((section) => section.markdown.trim()).join("\n\n");
}

function fallbackRepoName(repoUrl: string) {
  return repoUrl.replace(/^https?:\/\/github\.com\//, "").replace(/\/$/, "") || "Saved README";
}

function summarizeDraft(sections: ReadmeSection[], markdown: string) {
  const sectionSummary = sections.find((section) => section.summary.trim())?.summary.trim();
  if (sectionSummary) {
    return sectionSummary.slice(0, 180);
  }

  const heading = markdown
    .split("\n")
    .map((line) => line.trim())
    .find((line) => line.startsWith("# "));

  if (heading) {
    return heading.replace(/^#\s+/, "").slice(0, 180);
  }

  return markdown.replace(/\s+/g, " ").trim().slice(0, 180) || "Saved README draft";
}

function createSavedDraftContext(draft: SavedDraft): RepoContext {
  const fullName = draft.repoName || fallbackRepoName(draft.repoUrl);
  const [owner = "saved", name = "readme"] = fullName.split("/");

  return {
    repoUrl: draft.repoUrl,
    owner,
    name,
    fullName,
    description: draft.summary,
    homepage: null,
    stars: 0,
    forks: 0,
    openIssues: 0,
    defaultBranch: "main",
    license: null,
    topics: [],
    languages: [],
    tree: [],
    topLevelDirectories: [],
    existingReadme: draft.existingReadme ?? null,
    packageFiles: {},
    packageManager: "unknown",
    installCommand: "Not detected",
    devCommand: "Not detected",
    testCommand: null,
    scripts: {},
    frameworks: draft.frameworks ?? [],
    deploymentHints: [],
    featureHints: [],
    repoSignals: [],
  };
}

type PendingAction =
  | {
      type: "delete-draft";
      draft: SavedDraft;
    }
  | null;

export function ReadmeStudio() {
  const [repoUrl, setRepoUrl] = useState("");
  const [mode, setMode] = useState<GenerateMode>("generate");
  const [provider, setProvider] = useState<GenerateReadmeResponse["provider"]>("deterministic");
  const [context, setContext] = useState<RepoContext | null>(null);
  const [score, setScore] = useState<{ before: ReadmeScore | null; after: ReadmeScore } | null>(
    null,
  );
  const [sections, setSections] = useState<ReadmeSection[]>([]);
  const [copied, setCopied] = useState(false);
  const [isGenerating, startGenerating] = useTransition();
  const [history, setHistory] = useState<HistoryItem[]>(() => readHistory());
  const [previewTab, setPreviewTab] = useState<"rendered" | "markdown" | "diff">("rendered");
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);
  const [savedDrafts, setSavedDrafts] = useState<SavedDraft[]>([]);
  const [isLoadingDrafts, setIsLoadingDrafts] = useState(false);
  const [isCreatingPr, setIsCreatingPr] = useState(false);
  const [toasts, setToasts] = useState<GlassToastItem[]>([]);
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);

  const markdown = useMemo(
    () => (sections.length ? joinMarkdown(sections) : DEFAULT_MARKDOWN),
    [sections],
  );
  const deferredMarkdown = useDeferredValue(markdown);
  const beforeMarkdown = context?.existingReadme ?? "";
  const diff = useMemo(() => createMarkdownDiff(beforeMarkdown, markdown), [beforeMarkdown, markdown]);

  function dismissToast(id: string) {
    setToasts((current) => current.filter((item) => item.id !== id));
  }

  function pushToast(toast: Omit<GlassToastItem, "id">) {
    const id = crypto.randomUUID();
    setToasts((current) => [...current, { id, ...toast }].slice(-4));
    window.setTimeout(() => {
      dismissToast(id);
    }, 3600);
  }

  useEffect(() => {
    const nextWorkspaceId = getWorkspaceId();
    setWorkspaceId(nextWorkspaceId);

    if (!nextWorkspaceId) {
      return;
    }

    setIsLoadingDrafts(true);

    void (async () => {
      try {
        const response = await fetch(
          `/api/drafts?workspaceId=${encodeURIComponent(nextWorkspaceId)}`,
        );
        const payload = (await response.json()) as ApiResponse<{ drafts: SavedDraft[] }>;

        if (!response.ok || !payload.ok) {
          throw new Error(payload.ok ? "Failed to load drafts." : payload.error.message);
        }

        setSavedDrafts(payload.data.drafts);
      } catch (draftError) {
        const id = crypto.randomUUID();
        setToasts((current) => [
          ...current,
          {
            id,
            tone: "error" as const,
            title: "Could not load saved drafts",
            description:
              draftError instanceof Error
                ? draftError.message
                : "Failed to load saved drafts.",
          },
        ].slice(-4));
        window.setTimeout(() => {
          setToasts((current) => current.filter((item) => item.id !== id));
        }, 3600);
      } finally {
        setIsLoadingDrafts(false);
      }
    })();
  }, []);

  function buildDraftPayload(options?: {
    modeValue?: GenerateMode;
    repoUrlValue?: string;
    contextValue?: RepoContext | null;
    scoreValue?: { before: ReadmeScore | null; after: ReadmeScore } | null;
    sectionsValue?: ReadmeSection[];
    providerValue?: GenerateReadmeResponse["provider"];
  }) {
    const repoUrlValue = (options?.repoUrlValue ?? repoUrl).trim();
    const modeValue = options?.modeValue ?? mode;
    const contextValue = options?.contextValue ?? context;
    const scoreValue = options?.scoreValue ?? score;
    const sectionsValue = options?.sectionsValue ?? sections;
    const providerValue = options?.providerValue ?? provider;
    const nextMarkdown = sectionsValue.length ? joinMarkdown(sectionsValue) : markdown;

    if (!workspaceId || !repoUrlValue || !nextMarkdown.trim() || nextMarkdown === DEFAULT_MARKDOWN) {
      return null;
    }

    return {
      id: savedDrafts.find((draft) => draft.repoUrl === repoUrlValue && draft.mode === modeValue)?.id,
      workspaceId,
      repoUrl: repoUrlValue,
      repoName: contextValue?.fullName ?? fallbackRepoName(repoUrlValue),
      mode: modeValue,
      markdown: nextMarkdown,
      summary: summarizeDraft(sectionsValue, nextMarkdown),
      overallScore: scoreValue?.after.overall ?? 0,
      beforeOverallScore: scoreValue?.before?.overall ?? null,
      provider: providerValue,
      existingReadme: contextValue?.existingReadme ?? null,
      frameworks: contextValue?.frameworks ?? [],
    } satisfies Partial<SavedDraft>;
  }

  function upsertSavedDraft(nextDraft: SavedDraft) {
    setSavedDrafts((current) =>
      [nextDraft, ...current.filter((draft) => draft.id !== nextDraft.id)]
        .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))
        .slice(0, 12),
    );
  }

  async function persistDraft(options?: {
    modeValue?: GenerateMode;
    repoUrlValue?: string;
    contextValue?: RepoContext | null;
    scoreValue?: { before: ReadmeScore | null; after: ReadmeScore } | null;
    sectionsValue?: ReadmeSection[];
    providerValue?: GenerateReadmeResponse["provider"];
    successMessage?: string;
  }) {
    const payload = buildDraftPayload(options);
    if (!payload) {
      pushToast({
        tone: "info",
        title: "Nothing to save yet",
        description: "Generate or improve a README before saving a draft.",
      });
      return null;
    }

    try {
      const response = await fetch("/api/drafts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = (await response.json()) as ApiResponse<{ draft: SavedDraft }>;

      if (!response.ok || !result.ok) {
        throw new Error(result.ok ? "Failed to save draft." : result.error.message);
      }

      upsertSavedDraft(result.data.draft);
      pushToast({
        tone: "success",
        title: options?.successMessage ?? "Draft saved",
        description: "The latest README version is now stored in this workspace.",
      });
      return result.data.draft;
    } catch (draftError) {
      pushToast({
        tone: "error",
        title: "Could not save draft",
        description:
          draftError instanceof Error ? draftError.message : "Failed to save the draft.",
      });
      return null;
    }
  }

  async function handleLoadDraft(draftId: string) {
    if (!workspaceId) {
      return;
    }

    try {
      const response = await fetch(
        `/api/drafts/${draftId}?workspaceId=${encodeURIComponent(workspaceId)}`,
      );
      const payload = (await response.json()) as ApiResponse<{ draft: SavedDraft }>;

      if (!response.ok || !payload.ok) {
        throw new Error(payload.ok ? "Failed to load draft." : payload.error.message);
      }

      const draft = payload.data.draft;
      setRepoUrl(draft.repoUrl);
      setMode(draft.mode);
      setProvider(draft.provider ?? "deterministic");
      setContext(createSavedDraftContext(draft));
      setSections([
        {
          id: "overview",
          title: "Saved README",
          markdown: draft.markdown,
          summary: draft.summary,
        },
      ]);
      setScore({
        before:
          draft.beforeOverallScore != null
          ? {
              overall: draft.beforeOverallScore,
              items: [],
              suggestions: [],
            }
          : null,
        after: {
          overall: draft.overallScore,
          items: [],
          suggestions: [],
        },
      });
      setPreviewTab(draft.existingReadme ? "diff" : "rendered");
      pushToast({
        tone: "success",
        title: "Draft loaded",
        description: `${draft.repoName} is back in the editor.`,
      });
    } catch (draftError) {
      pushToast({
        tone: "error",
        title: "Could not load draft",
        description:
          draftError instanceof Error ? draftError.message : "Failed to load the saved draft.",
      });
    }
  }

  async function handleDeleteDraft(draftId: string) {
    if (!workspaceId) {
      return;
    }

    try {
      const response = await fetch(
        `/api/drafts/${draftId}?workspaceId=${encodeURIComponent(workspaceId)}`,
        {
          method: "DELETE",
        },
      );
      const payload = (await response.json()) as ApiResponse<{ deleted: boolean }>;

      if (!response.ok || !payload.ok) {
        throw new Error(payload.ok ? "Failed to delete draft." : payload.error.message);
      }

      setSavedDrafts((current) => current.filter((draft) => draft.id !== draftId));
      pushToast({
        tone: "success",
        title: "Draft deleted",
        description: "The saved workspace draft was removed.",
      });
    } catch (draftError) {
      pushToast({
        tone: "error",
        title: "Could not delete draft",
        description:
          draftError instanceof Error ? draftError.message : "Failed to delete the saved draft.",
      });
    }
  }

  function handleGenerate() {
    startGenerating(async () => {
      try {
        const response = await fetch("/api/generate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ repoUrl, mode }),
        });

        const payload = (await response.json()) as ApiResponse<GenerateReadmeResponse>;

        if (!response.ok || !payload.ok) {
          throw new Error(payload.ok ? "Generation failed." : payload.error.message);
        }

        const data = payload.data;
        setContext(data.context);
        setSections(data.sections);
        setProvider(data.provider);
        setScore(data.score);
        setPreviewTab(data.context.existingReadme ? "diff" : "rendered");
        setHistory(
          addHistoryItem({
            id: `${Date.now()}`,
            repoUrl: data.context.repoUrl,
            mode,
            overallScore: data.score.after.overall,
            createdAt: new Date().toISOString(),
          }),
        );
        const saved = await persistDraft({
          repoUrlValue: data.context.repoUrl,
          modeValue: data.mode,
          contextValue: data.context,
          scoreValue: data.score,
          sectionsValue: data.sections,
          providerValue: data.provider,
          successMessage: "README generated and saved",
        });
        if (!saved) {
          pushToast({
            tone: "success",
            title: "README generated",
            description: "The new README is ready in the preview panel.",
          });
        }
      } catch (requestError) {
        pushToast({
          tone: "error",
          title: "Generation failed",
          description:
            requestError instanceof Error
              ? requestError.message
              : "Failed to generate README.",
        });
      }
    });
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(markdown);
      setCopied(true);
      pushToast({
        tone: "success",
        title: "Markdown copied",
        description: "The README markdown is ready to paste anywhere.",
      });
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      pushToast({
        tone: "error",
        title: "Copy failed",
        description: "The browser could not copy the markdown to your clipboard.",
      });
    }
  }

  function handleDownload() {
    const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
    const objectUrl = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = objectUrl;
    anchor.download = "README.md";
    anchor.click();
    URL.revokeObjectURL(objectUrl);
    pushToast({
      tone: "info",
      title: "README downloaded",
      description: "A fresh README.md file was exported from the preview.",
    });
  }

  async function handleRaisePr() {
    if (!context?.repoUrl || markdown === DEFAULT_MARKDOWN) {
      pushToast({
        tone: "info",
        title: "Generate a README first",
        description: "Raise PR is available after a real README draft is ready.",
      });
      return;
    }

    setIsCreatingPr(true);

    try {
      const response = await fetch("/api/pull-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          repoUrl: context.repoUrl,
          markdown,
        }),
      });
      const payload = (await response.json()) as ApiResponse<{
        pullRequest: { html_url: string; number: number };
      }>;

      if (!response.ok || !payload.ok) {
        throw new Error(payload.ok ? "Failed to open pull request." : payload.error.message);
      }

      window.open(payload.data.pullRequest.html_url, "_blank", "noopener,noreferrer");
      pushToast({
        tone: "success",
        title: `PR #${payload.data.pullRequest.number} created`,
        description: "The pull request was opened in a new tab for review.",
      });
    } catch (prError) {
      pushToast({
        tone: "error",
        title: "Could not raise PR",
        description:
          prError instanceof Error
            ? prError.message
            : "Pull request creation failed for this repository.",
      });
    } finally {
      setIsCreatingPr(false);
    }
  }

  return (
    <main className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-[var(--line)] bg-[rgba(8,8,11,0.92)] backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-5 md:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--accent)] text-[var(--accent-ink)]">
              <WandSparkles className="h-4 w-4" />
            </div>
            <span className="text-2xl font-semibold tracking-tight text-[var(--ink-strong)]">
              Readme.AI
            </span>
          </div>

          <nav className="hidden items-center gap-10 text-sm text-[var(--ink-soft)] md:flex">
            <a href="#how-it-works" className="nav-link hover:text-[var(--ink-strong)]">
              How it works
            </a>
            <a href="#preview" className="nav-link hover:text-[var(--ink-strong)]">
              Preview
            </a>
            <a href="#features" className="nav-link hover:text-[var(--ink-strong)]">
              Features
            </a>
          </nav>

          <Button variant="warm" size="sm">
            Contact us
          </Button>
        </div>
      </header>

      <section className="mx-auto max-w-7xl px-5 pb-16 pt-14 md:px-8 md:pt-20">
        <div className="mx-auto max-w-4xl text-center">
          <Badge variant="accent" className="hero-glow mx-auto mb-8 w-fit">
            Powered by real repo context
          </Badge>

          <h1 className="hero-copy text-5xl font-semibold leading-[0.95] tracking-[-0.06em] text-[var(--ink-strong)] md:text-7xl">
            Generate a GitHub <GitBranch className="mb-2 ml-2 inline h-[0.72em] w-[0.72em]" />
            <br />
            README
            <br />
            <span className="handwritten">instantly!!</span>
          </h1>

          <p className="mx-auto mt-8 max-w-3xl text-xl leading-9 text-[var(--ink-soft)]">
            Transform your repository into a beautifully structured,{" "}
            <span className="handwritten-note text-2xl md:text-3xl">production-ready</span>{" "}
            document. Skip the boilerplate and let AI craft your README.
          </p>

          <div className="mx-auto mt-12 max-w-3xl">
            <div className="mb-4 inline-flex rounded-full border border-[var(--line)] bg-[var(--paper)] p-1">
              <button
                type="button"
                onClick={() => setMode("generate")}
                className={`rounded-full px-4 py-2 text-sm transition ${
                  mode === "generate"
                    ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                    : "text-[var(--ink-soft)]"
                }`}
              >
                Generate new
              </button>
              <button
                type="button"
                onClick={() => setMode("improve")}
                className={`rounded-full px-4 py-2 text-sm transition ${
                  mode === "improve"
                    ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                    : "text-[var(--ink-soft)]"
                }`}
              >
                Fix existing
              </button>
            </div>

            <div className="flex flex-col gap-3 md:flex-row">
              <Input
                value={repoUrl}
                onChange={(event) => setRepoUrl(event.target.value)}
                placeholder="https://github.com/user/repo"
                className="h-14 flex-1 rounded-2xl"
              />
              <Button
                size="lg"
                className="h-14 min-w-[220px] rounded-2xl"
                onClick={handleGenerate}
                disabled={isGenerating || !repoUrl.trim()}
              >
                {isGenerating ? (
                  <>
                    <LoaderCircle className="h-4 w-4 animate-spin" />
                    Generating
                  </>
                ) : (
                  <>
                    Generate README
                    <Sparkles className="h-4 w-4" />
                  </>
                )}
              </Button>
            </div>

            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {EXAMPLES.map((example) => (
                <button
                  key={example}
                  type="button"
                  onClick={() => setRepoUrl(example)}
                  className="rounded-full border border-[var(--line)] bg-[var(--paper)] px-3 py-1.5 text-xs text-[var(--ink-soft)] transition hover:border-[var(--accent)] hover:text-[var(--ink-strong)]"
                >
                  {example.replace("https://github.com/", "")}
                </button>
              ))}
            </div>

          </div>
        </div>

        <section id="preview" className="mx-auto mt-24 max-w-5xl">
          <div className="mb-4 flex items-center justify-between">
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-[var(--ink-faint)]">
              Live <span className="handwritten-note text-lg normal-case tracking-normal">preview</span>
            </p>
            <div className="flex items-center gap-2">
              {score ? (
                <Badge variant="accent">Score {score.after.overall}</Badge>
              ) : null}
              <Button
                variant="default"
                size="sm"
                onClick={() => void handleRaisePr()}
                disabled={isCreatingPr || isGenerating || markdown === DEFAULT_MARKDOWN}
              >
                {isCreatingPr ? (
                  <LoaderCircle className="h-4 w-4 animate-spin" />
                ) : (
                  <GitPullRequest className="h-4 w-4" />
                )}
                {isCreatingPr ? "Raising PR" : "Raise PR"}
              </Button>
              <Button variant="warm" size="sm" onClick={handleDownload}>
                <Download className="h-4 w-4" />
                Download
              </Button>
              <Button variant="secondary" size="sm" onClick={handleCopy}>
                <Copy className="h-4 w-4" />
                {copied ? "Copied" : "Copy"}
              </Button>
            </div>
          </div>

          <div className="preview-shell overflow-hidden rounded-[28px] border border-[var(--line)]">
            <div className="preview-toolbar flex items-center justify-between border-b border-[var(--line)] px-4 py-3">
              <div className="flex items-center gap-3">
                <div className="flex gap-2">
                  <span className="h-3 w-3 rounded-full bg-[#ff5f57]" />
                  <span className="h-3 w-3 rounded-full bg-[#febc2e]" />
                  <span className="h-3 w-3 rounded-full bg-[#28c840]" />
                </div>
                <span className="preview-label text-sm text-[var(--ink-soft)]">README.md</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="rounded-full border border-[var(--line)] bg-[var(--paper)] p-1">
                  {(["rendered", "markdown", "diff"] as const).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setPreviewTab(tab)}
                      className={`rounded-full px-3 py-1 text-xs capitalize transition ${
                        previewTab === tab
                          ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                          : "text-[var(--ink-soft)]"
                      }`}
                    >
                      {tab}
                    </button>
                  ))}
                </div>
                <Badge variant="accent">{provider === "gemini" ? "AI" : "Rendered"}</Badge>
              </div>
            </div>

            <div className="preview-body px-6 py-8 md:px-10">
              {previewTab === "rendered" ? (
                <article className="markdown-body min-h-[520px]">
                  <ReactMarkdown>{deferredMarkdown}</ReactMarkdown>
                </article>
              ) : null}

              {previewTab === "markdown" ? (
                <pre className="min-h-[520px] overflow-x-auto rounded-[24px] border border-[var(--line)] bg-[rgba(255,255,255,0.02)] p-5 text-sm leading-7 text-[var(--ink-soft)]">
                  <code>{markdown}</code>
                </pre>
              ) : null}

              {previewTab === "diff" ? (
                beforeMarkdown ? (
                  <div className="space-y-4">
                    <div className="grid gap-3 md:grid-cols-3">
                      <div className="rounded-[18px] border border-[rgba(255,138,61,0.2)] bg-[rgba(255,138,61,0.08)] px-4 py-3">
                        <div className="flex items-center gap-2 text-[var(--accent)]">
                          <Plus className="h-4 w-4" />
                          <span className="text-sm font-medium">Added</span>
                        </div>
                        <p className="mt-2 text-2xl font-semibold text-[var(--ink-strong)]">
                          {diff.stats.added}
                        </p>
                      </div>
                      <div className="rounded-[18px] border border-[rgba(255,95,87,0.2)] bg-[rgba(255,95,87,0.08)] px-4 py-3">
                        <div className="flex items-center gap-2 text-[#ff8c84]">
                          <Minus className="h-4 w-4" />
                          <span className="text-sm font-medium">Removed</span>
                        </div>
                        <p className="mt-2 text-2xl font-semibold text-[var(--ink-strong)]">
                          {diff.stats.removed}
                        </p>
                      </div>
                      <div className="rounded-[18px] border border-[var(--line)] bg-[rgba(255,255,255,0.02)] px-4 py-3">
                        <div className="flex items-center gap-2 text-[var(--ink-soft)]">
                          <span className="text-sm font-medium">Previous score</span>
                        </div>
                        <p className="mt-2 text-2xl font-semibold text-[var(--ink-strong)]">
                          {score?.before?.overall ?? "--"}
                        </p>
                      </div>
                    </div>

                    <div className="overflow-hidden rounded-[24px] border border-[var(--line)] bg-[rgba(255,255,255,0.02)]">
                      <div className="grid grid-cols-[44px_minmax(0,1fr)] border-b border-[var(--line)] bg-[rgba(255,255,255,0.03)] px-4 py-2 text-xs uppercase tracking-[0.18em] text-[var(--ink-faint)]">
                        <span>Type</span>
                        <span>Line</span>
                      </div>
                      <div className="max-h-[520px] overflow-y-auto">
                        {diff.lines.map((line, index) => (
                          <div
                            key={`${line.type}-${index}`}
                            className={`grid grid-cols-[44px_minmax(0,1fr)] px-4 py-1.5 text-sm leading-7 ${
                              line.type === "added"
                                ? "bg-[rgba(255,138,61,0.08)]"
                                : line.type === "removed"
                                  ? "bg-[rgba(255,95,87,0.08)]"
                                  : ""
                            }`}
                          >
                            <span
                              className={`font-mono ${
                                line.type === "added"
                                  ? "text-[var(--accent)]"
                                  : line.type === "removed"
                                    ? "text-[#ff8c84]"
                                    : "text-[var(--ink-faint)]"
                              }`}
                            >
                              {line.type === "added" ? "+" : line.type === "removed" ? "-" : " "}
                            </span>
                            <code className="block overflow-x-auto whitespace-pre text-[var(--ink-soft)]">
                              {line.value || " "}
                            </code>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex min-h-[320px] items-center justify-center rounded-[24px] border border-dashed border-[var(--line)] text-sm text-[var(--ink-soft)]">
                    No existing README was detected for this repository, so there is nothing to diff yet.
                  </div>
                )
              ) : null}
            </div>
          </div>
        </section>

        <section id="how-it-works" className="mx-auto mt-24 max-w-6xl text-center">
          <h2 className="text-4xl font-semibold tracking-[-0.05em] text-[var(--ink-strong)] md:text-5xl">
            Everything you need to{" "}
            <span className="handwritten-accent ml-2 text-5xl md:text-6xl">stand out</span>
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-[var(--ink-soft)]">
            Save hours of manual documentation with repo-aware generation and cleaner markdown output.
          </p>
        </section>

        <section
          id="features"
          className="mx-auto mt-12 grid max-w-6xl gap-6 md:grid-cols-3"
        >
          {FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <Card key={feature.title} className="feature-card surface-hover min-h-[220px]">
                <CardHeader>
                  <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <p className="handwritten-note mb-2 text-2xl">{feature.note}</p>
                  <CardTitle className="text-3xl font-semibold text-[var(--ink-strong)]">
                    {feature.title}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription className="text-base leading-7">
                    {feature.description}
                  </CardDescription>
                </CardContent>
              </Card>
            );
          })}
        </section>

        {context ? (
          <section className="mx-auto mt-18 max-w-6xl">
            <div className="grid gap-4 md:grid-cols-3">
              <div className="rounded-[24px] border border-[var(--line)] bg-[var(--paper)] p-5">
                <p className="text-xs uppercase tracking-[0.18em] text-[var(--ink-faint)]">Repo</p>
                <p className="mt-3 text-xl font-semibold text-[var(--ink-strong)]">
                  {context.fullName}
                </p>
              </div>
              <div className="rounded-[24px] border border-[var(--line)] bg-[var(--paper)] p-5">
                <p className="text-xs uppercase tracking-[0.18em] text-[var(--ink-faint)]">Detected</p>
                <p className="mt-3 text-xl font-semibold text-[var(--ink-strong)]">
                  {context.frameworks.slice(0, 2).join(", ") || "Project signals"}
                </p>
              </div>
              <div className="rounded-[24px] border border-[var(--line)] bg-[var(--paper)] p-5">
                <p className="text-xs uppercase tracking-[0.18em] text-[var(--ink-faint)]">Mode</p>
                <p className="mt-3 text-xl font-semibold text-[var(--ink-strong)]">
                  {mode === "generate" ? "Fresh generation" : "README repair"}
                </p>
              </div>
            </div>
          </section>
        ) : null}

        {workspaceId ? (
          <section className="mx-auto mt-18 max-w-6xl">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold uppercase tracking-[0.2em] text-[var(--ink-faint)]">
                  Saved <span className="handwritten-note text-lg normal-case tracking-normal">drafts</span>
                </p>
                <p className="mt-2 text-sm text-[var(--ink-soft)]">
                  Server-backed drafts for this workspace.
                </p>
              </div>
              {isLoadingDrafts ? (
                <div className="flex items-center gap-2 text-sm text-[var(--ink-soft)]">
                  <LoaderCircle className="h-4 w-4 animate-spin" />
                  Syncing drafts
                </div>
              ) : null}
            </div>

            {savedDrafts.length ? (
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {savedDrafts.map((draft) => (
                  <div
                    key={draft.id}
                    className="surface-hover rounded-[22px] border border-[var(--line)] bg-[var(--paper)] p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="truncate text-sm font-semibold text-[var(--ink-strong)]">
                          {draft.repoName}
                        </p>
                        <p className="mt-2 text-xs uppercase tracking-[0.15em] text-[var(--ink-faint)]">
                          {draft.mode === "generate" ? "Generated" : "Improved"}
                        </p>
                      </div>
                      <p className="text-2xl font-semibold text-[var(--accent)]">
                        {draft.overallScore}
                      </p>
                    </div>
                    <p className="mt-4 line-clamp-2 text-sm leading-6 text-[var(--ink-soft)]">
                      {draft.summary}
                    </p>
                    <p className="mt-4 text-xs text-[var(--ink-faint)]">
                      Updated{" "}
                      {new Date(draft.updatedAt).toLocaleString(undefined, {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </p>
                    <div className="mt-4 flex items-center gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => void handleLoadDraft(draft.id)}
                      >
                        Load
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setPendingAction({ type: "delete-draft", draft })}
                      >
                        <Trash2 className="h-4 w-4" />
                        Delete
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            ) : !isLoadingDrafts ? (
              <div className="rounded-[24px] border border-dashed border-[var(--line)] px-5 py-10 text-center text-sm text-[var(--ink-soft)]">
                Generate a README or save the current preview to create your first persistent draft.
              </div>
            ) : null}
          </section>
        ) : null}

        {history.length ? (
          <section className="mx-auto mt-18 max-w-6xl">
            <div className="mb-4 flex items-center justify-between">
              <p className="text-sm font-semibold uppercase tracking-[0.2em] text-[var(--ink-faint)]">
                Recent{" "}
                <span className="handwritten-note text-lg normal-case tracking-normal">
                  generations
                </span>
              </p>
              <p className="text-sm text-[var(--ink-soft)]">
                Stored locally in this browser
              </p>
            </div>
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
              {history.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setRepoUrl(item.repoUrl);
                    setMode(item.mode);
                  }}
                  className="surface-hover rounded-[22px] border border-[var(--line)] bg-[var(--paper)] p-4 text-left"
                >
                  <p className="truncate text-sm font-semibold text-[var(--ink-strong)]">
                    {item.repoUrl.replace("https://github.com/", "")}
                  </p>
                  <p className="mt-2 text-xs uppercase tracking-[0.15em] text-[var(--ink-faint)]">
                    {item.mode === "generate" ? "Generated" : "Improved"}
                  </p>
                  <p className="mt-3 text-2xl font-semibold text-[var(--accent)]">
                    {item.overallScore}
                  </p>
                </button>
              ))}
            </div>
          </section>
        ) : null}
      </section>

      <footer className="border-t border-[var(--line)]">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-5 py-8 text-sm text-[var(--ink-faint)] md:flex-row md:items-center md:justify-between md:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent)]">
              <WandSparkles className="h-4 w-4" />
            </div>
            <span className="text-[var(--ink-soft)]">Readme.AI</span>
          </div>
          <div className="flex flex-wrap gap-8">
            <span>Privacy</span>
            <span>Terms</span>
            <span>Twitter</span>
            <span>GitHub</span>
          </div>
          <span className="handwritten-note text-xl">Documentation redefined.</span>
        </div>
      </footer>

      <GlassModal
        open={isGenerating}
        dismissible={false}
        title="Generating README"
        description="Parsing the repository, scoring the current README, and building a cleaner markdown draft."
      >
        <div className="flex items-center gap-3 rounded-[22px] border border-[rgba(255,255,255,0.08)] bg-[rgba(255,255,255,0.03)] px-4 py-4 text-sm text-[var(--ink-soft)]">
          <LoaderCircle className="h-5 w-5 animate-spin text-[var(--accent)]" />
          Working through the repo context and formatting the output.
        </div>
      </GlassModal>

      <GlassModal
        open={isCreatingPr}
        dismissible={false}
        title="Raising pull request"
        description="Preparing the README branch and opening a pull request from the configured GitHub bot flow."
      >
        <div className="flex items-center gap-3 rounded-[22px] border border-[rgba(255,255,255,0.08)] bg-[rgba(255,255,255,0.03)] px-4 py-4 text-sm text-[var(--ink-soft)]">
          <LoaderCircle className="h-5 w-5 animate-spin text-[var(--accent)]" />
          Creating the README update branch and submitting the pull request.
        </div>
      </GlassModal>

      <GlassModal
        open={pendingAction?.type === "delete-draft"}
        title="Delete saved draft?"
        description="This removes the draft from the shared workspace storage for this browser session."
        onClose={() => setPendingAction(null)}
        actions={
          <>
            <Button variant="ghost" onClick={() => setPendingAction(null)}>
              Cancel
            </Button>
            <Button
              variant="default"
              onClick={() => {
                if (pendingAction?.type !== "delete-draft") {
                  return;
                }

                void handleDeleteDraft(pendingAction.draft.id);
                setPendingAction(null);
              }}
            >
              Delete draft
            </Button>
          </>
        }
      >
        {pendingAction?.type === "delete-draft" ? (
          <div className="rounded-[22px] border border-[rgba(255,255,255,0.08)] bg-[rgba(255,255,255,0.03)] px-4 py-4 text-sm leading-6 text-[var(--ink-soft)]">
            <p className="font-semibold text-[var(--ink-strong)]">{pendingAction.draft.repoName}</p>
            <p className="mt-2">{pendingAction.draft.summary}</p>
          </div>
        ) : null}
      </GlassModal>

      <GlassToastViewport items={toasts} onDismiss={dismissToast} />
    </main>
  );
}
