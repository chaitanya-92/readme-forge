"use client";

import { startTransition, useDeferredValue, useMemo, useState, useTransition } from "react";
import ReactMarkdown from "react-markdown";
import { ArrowUpRight, Copy, Download, LoaderCircle, RefreshCcw, Sparkles } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type {
  GenerateMode,
  GenerateReadmeResponse,
  PullRequestPayload,
  ReadmeSection,
  ReadmeSectionId,
  RepoContext,
} from "@/lib/types";

const EXAMPLES = [
  "https://github.com/vercel/next.js",
  "https://github.com/tailwindlabs/tailwindcss",
  "https://github.com/facebook/react",
];

const FEATURE_PILLARS = [
  "Fix my existing README",
  "Open a PR to my repo",
  "README score + suggestions",
  "Repo-aware parsing from real config files",
];

const DEFAULT_MARKDOWN = `# Readme Forge

Readme Forge turns a public GitHub repository into a structured README draft.

## What it does

- Generates a fresh README from repo context
- Improves an existing README when one already exists
- Scores the document and highlights weak sections
- Prepares markdown for copy, download, or pull request export
`;

function joinMarkdown(sections: ReadmeSection[]) {
  return sections.map((section) => section.markdown.trim()).join("\n\n");
}

function formatNumber(value: number) {
  return new Intl.NumberFormat("en", { notation: "compact" }).format(value);
}

function scoreTone(score: number) {
  if (score >= 80) return "Strong";
  if (score >= 60) return "Usable";
  return "Weak";
}

export function ReadmeStudio() {
  const [repoUrl, setRepoUrl] = useState("");
  const [mode, setMode] = useState<GenerateMode>("generate");
  const [error, setError] = useState("");
  const [provider, setProvider] = useState<GenerateReadmeResponse["provider"]>("deterministic");
  const [context, setContext] = useState<RepoContext | null>(null);
  const [sections, setSections] = useState<ReadmeSection[]>([]);
  const [activeSectionId, setActiveSectionId] = useState<ReadmeSectionId | null>(null);
  const [score, setScore] = useState<GenerateReadmeResponse["score"] | null>(null);
  const [isGenerating, startGenerating] = useTransition();
  const [regeneratingId, setRegeneratingId] = useState<ReadmeSectionId | null>(null);
  const [isOpeningPr, setIsOpeningPr] = useState(false);
  const [pullRequestUrl, setPullRequestUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const markdown = useMemo(
    () => (sections.length ? joinMarkdown(sections) : DEFAULT_MARKDOWN),
    [sections],
  );
  const deferredMarkdown = useDeferredValue(markdown);
  const activeSection =
    sections.find((section) => section.id === activeSectionId) ?? sections[0] ?? null;

  function updateSection(sectionId: ReadmeSectionId, markdownValue: string) {
    startTransition(() => {
      setSections((currentSections) =>
        currentSections.map((section) =>
          section.id === sectionId ? { ...section, markdown: markdownValue } : section,
        ),
      );
    });
  }

  function handleGenerate() {
    setError("");
    setPullRequestUrl(null);

    startGenerating(async () => {
      try {
        const response = await fetch("/api/generate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ repoUrl, mode }),
        });

        const data = (await response.json()) as GenerateReadmeResponse | { error: string };

        if (!response.ok) {
          throw new Error("error" in data ? data.error : "Generation failed.");
        }

        if ("error" in data) {
          throw new Error(data.error);
        }

        setContext(data.context);
        setSections(data.sections);
        setProvider(data.provider);
        setScore(data.score);
        setActiveSectionId(data.sections[0]?.id ?? null);
      } catch (requestError) {
        setError(
          requestError instanceof Error ? requestError.message : "Failed to generate README.",
        );
      }
    });
  }

  async function handleRegenerate(sectionId: ReadmeSectionId) {
    if (!repoUrl) {
      setError("Enter a repository URL before regenerating sections.");
      return;
    }

    setRegeneratingId(sectionId);
    setError("");

    try {
      const response = await fetch("/api/regenerate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repoUrl, sectionId }),
      });

      const data = (await response.json()) as { section?: ReadmeSection; error?: string };

      if (!response.ok || !data.section) {
        throw new Error(data.error || "Section regeneration failed.");
      }

      setSections((currentSections) =>
        currentSections.map((section) =>
          section.id === sectionId ? data.section! : section,
        ),
      );
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to regenerate the selected section.",
      );
    } finally {
      setRegeneratingId(null);
    }
  }

  async function handleCopy() {
    await navigator.clipboard.writeText(markdown);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  function handleDownload() {
    const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
    const objectUrl = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = objectUrl;
    anchor.download = "README.md";
    anchor.click();
    URL.revokeObjectURL(objectUrl);
  }

  async function handleOpenPr() {
    if (!context) {
      setError("Generate a README first before opening a pull request.");
      return;
    }

    setIsOpeningPr(true);
    setError("");

    try {
      const payload: PullRequestPayload = {
        repoUrl: context.repoUrl,
        markdown,
        title:
          mode === "improve"
            ? "Improve README with Readme Forge"
            : "Add generated README with Readme Forge",
      };

      const response = await fetch("/api/pull-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await response.json()) as {
        pullRequest?: { html_url: string };
        error?: string;
      };

      if (!response.ok || !data.pullRequest) {
        throw new Error(
          data.error ||
            "Could not open a pull request. Check whether GITHUB_TOKEN has access to the target repo.",
        );
      }

      setPullRequestUrl(data.pullRequest.html_url);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Failed to create the pull request.",
      );
    } finally {
      setIsOpeningPr(false);
    }
  }

  return (
    <main className="min-h-screen">
      <section className="mx-auto max-w-7xl px-5 py-6 md:px-8 md:py-8">
        <div className="mb-8 grid gap-8 border-b border-[var(--line)] pb-8 xl:grid-cols-[1.15fr_0.85fr]">
          <div className="space-y-5">
            <Badge variant="accent" className="w-fit">
              Rewrite the product, not just the README
            </Badge>
            <h1 className="max-w-4xl text-4xl font-semibold tracking-[-0.06em] text-[var(--ink-strong)] md:text-6xl">
              README generation with scoring, repair mode, real config awareness, and PR export.
            </h1>
            <p className="max-w-3xl text-base leading-7 text-[var(--ink-soft)] md:text-lg">
              This version is built around the actual product surface: create a new README,
              improve the one already in the repo, see where the document is weak, and push
              the result back as a pull request.
            </p>
            <div className="flex flex-wrap gap-2">
              {FEATURE_PILLARS.map((feature) => (
                <Badge key={feature} variant="warm">
                  {feature}
                </Badge>
              ))}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="editorial-panel rounded-[28px] p-5">
              <p className="text-xs uppercase tracking-[0.18em] text-[var(--ink-faint)]">
                Generation mode
              </p>
              <p className="mt-2 text-2xl font-semibold text-[var(--ink-strong)]">
                {mode === "generate" ? "Fresh draft" : "Improve existing"}
              </p>
              <p className="mt-2 text-sm leading-6 text-[var(--ink-soft)]">
                Toggle between first-pass generation and existing README repair.
              </p>
            </div>
            <div className="editorial-panel rounded-[28px] p-5">
              <p className="text-xs uppercase tracking-[0.18em] text-[var(--ink-faint)]">
                Provider
              </p>
              <p className="mt-2 text-2xl font-semibold text-[var(--ink-strong)]">
                {provider === "gemini" ? "Gemini" : "Deterministic"}
              </p>
              <p className="mt-2 text-sm leading-6 text-[var(--ink-soft)]">
                Uses a structured fallback when an AI key is not configured.
              </p>
            </div>
          </div>
        </div>

        <div className="grid gap-6 xl:grid-cols-[420px_minmax(0,1fr)]">
          <div className="space-y-6">
            <Card>
              <CardHeader className="pb-4">
                <CardTitle className="text-[var(--ink-strong)]">Repository input</CardTitle>
                <CardDescription>
                  Generate a fresh README or repair the README already in the repository.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-2 rounded-[24px] bg-[var(--paper-strong)] p-1.5">
                  <button
                    type="button"
                    onClick={() => setMode("generate")}
                    className={`rounded-[18px] px-4 py-3 text-sm font-medium transition ${
                      mode === "generate"
                        ? "bg-white text-[var(--ink-strong)] shadow-sm"
                        : "text-[var(--ink-soft)]"
                    }`}
                  >
                    Generate new
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode("improve")}
                    className={`rounded-[18px] px-4 py-3 text-sm font-medium transition ${
                      mode === "improve"
                        ? "bg-white text-[var(--ink-strong)] shadow-sm"
                        : "text-[var(--ink-soft)]"
                    }`}
                  >
                    Fix existing
                  </button>
                </div>

                <Input
                  value={repoUrl}
                  onChange={(event) => setRepoUrl(event.target.value)}
                  placeholder="https://github.com/owner/repository"
                />

                <div className="flex flex-wrap gap-2">
                  {EXAMPLES.map((example) => (
                    <button
                      key={example}
                      type="button"
                      onClick={() => setRepoUrl(example)}
                      className="rounded-full border border-[var(--line)] bg-white px-3 py-1.5 text-xs text-[var(--ink-soft)] transition hover:border-[var(--accent)] hover:text-[var(--ink-strong)]"
                    >
                      {example.replace("https://github.com/", "")}
                    </button>
                  ))}
                </div>

                <Button
                  type="button"
                  size="lg"
                  className="w-full"
                  onClick={handleGenerate}
                  disabled={isGenerating || !repoUrl.trim()}
                >
                  {isGenerating ? (
                    <>
                      <LoaderCircle className="h-4 w-4 animate-spin" />
                      Working on the draft
                    </>
                  ) : (
                    <>
                      {mode === "generate" ? "Generate README" : "Improve README"}
                      <Sparkles className="h-4 w-4" />
                    </>
                  )}
                </Button>

                {pullRequestUrl ? (
                  <a
                    href={pullRequestUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-between rounded-[20px] border border-[var(--line)] bg-white px-4 py-3 text-sm text-[var(--ink-strong)]"
                  >
                    Pull request created
                    <ArrowUpRight className="h-4 w-4 text-[var(--accent-strong)]" />
                  </a>
                ) : null}

                {error ? (
                  <div className="rounded-[20px] border border-[#f1c0b8] bg-[#fff0eb] px-4 py-3 text-sm text-[#a94d34]">
                    {error}
                  </div>
                ) : null}
              </CardContent>
            </Card>

            {score ? (
              <Card>
                <CardHeader className="pb-4">
                  <CardTitle className="text-[var(--ink-strong)]">README score</CardTitle>
                  <CardDescription>
                    Score the current draft and show where the weak spots still are.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-5">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-[24px] bg-white p-4">
                      <p className="text-xs uppercase tracking-[0.18em] text-[var(--ink-faint)]">
                        Current draft
                      </p>
                      <p className="mt-2 text-4xl font-semibold text-[var(--ink-strong)]">
                        {score.after.overall}
                      </p>
                      <p className="mt-2 text-sm text-[var(--ink-soft)]">
                        {scoreTone(score.after.overall)}
                      </p>
                    </div>
                    <div className="rounded-[24px] bg-white p-4">
                      <p className="text-xs uppercase tracking-[0.18em] text-[var(--ink-faint)]">
                        Existing README
                      </p>
                      <p className="mt-2 text-4xl font-semibold text-[var(--ink-strong)]">
                        {score.before?.overall ?? "--"}
                      </p>
                      <p className="mt-2 text-sm text-[var(--ink-soft)]">
                        {score.before ? scoreTone(score.before.overall) : "No baseline"}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-3">
                    {score.after.items.map((item) => (
                      <div
                        key={item.id}
                        className="rounded-[22px] border border-[var(--line)] bg-white p-4"
                      >
                        <div className="mb-2 flex items-center justify-between gap-3">
                          <p className="font-medium text-[var(--ink-strong)]">{item.label}</p>
                          <Badge variant="accent">{item.score}</Badge>
                        </div>
                        <p className="text-sm leading-6 text-[var(--ink-soft)]">{item.summary}</p>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-3">
                    <p className="text-xs uppercase tracking-[0.18em] text-[var(--ink-faint)]">
                      Suggestions
                    </p>
                    {score.after.suggestions.map((suggestion) => (
                      <div
                        key={suggestion.title}
                        className="rounded-[20px] bg-[var(--paper)] px-4 py-3"
                      >
                        <div className="mb-1 flex items-center gap-2">
                          <Badge variant="warm">{suggestion.priority}</Badge>
                          <p className="font-medium text-[var(--ink-strong)]">{suggestion.title}</p>
                        </div>
                        <p className="text-sm leading-6 text-[var(--ink-soft)]">
                          {suggestion.detail}
                        </p>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            ) : null}

            {context ? (
              <Card>
                <CardHeader className="pb-4">
                  <CardTitle className="text-[var(--ink-strong)]">Repo-aware signals</CardTitle>
                  <CardDescription>
                    Parsed from actual repo files, not just stars and description.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-3 gap-3">
                    <div className="rounded-[20px] bg-white p-4">
                      <p className="text-xs uppercase tracking-[0.15em] text-[var(--ink-faint)]">Stars</p>
                      <p className="mt-2 text-2xl font-semibold text-[var(--ink-strong)]">
                        {formatNumber(context.stars)}
                      </p>
                    </div>
                    <div className="rounded-[20px] bg-white p-4">
                      <p className="text-xs uppercase tracking-[0.15em] text-[var(--ink-faint)]">Forks</p>
                      <p className="mt-2 text-2xl font-semibold text-[var(--ink-strong)]">
                        {formatNumber(context.forks)}
                      </p>
                    </div>
                    <div className="rounded-[20px] bg-white p-4">
                      <p className="text-xs uppercase tracking-[0.15em] text-[var(--ink-faint)]">Issues</p>
                      <p className="mt-2 text-2xl font-semibold text-[var(--ink-strong)]">
                        {formatNumber(context.openIssues)}
                      </p>
                    </div>
                  </div>

                  <div className="rounded-[22px] bg-white p-4">
                    <div className="mb-2 flex items-center justify-between gap-3">
                      <p className="font-medium text-[var(--ink-strong)]">{context.fullName}</p>
                      <a
                        href={context.repoUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-sm text-[var(--accent-strong)]"
                      >
                        Open repo
                        <ArrowUpRight className="h-4 w-4" />
                      </a>
                    </div>
                    <p className="text-sm leading-6 text-[var(--ink-soft)]">{context.description}</p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {context.frameworks.map((framework) => (
                      <Badge key={framework} variant="accent">
                        {framework}
                      </Badge>
                    ))}
                    {!context.frameworks.length ? <Badge>No frameworks detected</Badge> : null}
                  </div>

                  <div className="space-y-3">
                    {context.repoSignals.map((signal) => (
                      <div
                        key={signal.path}
                        className="rounded-[20px] border border-[var(--line)] bg-white p-4"
                      >
                        <div className="mb-1 flex items-center justify-between gap-3">
                          <p className="font-medium text-[var(--ink-strong)]">{signal.label}</p>
                          <code className="text-xs text-[var(--ink-faint)]">{signal.path}</code>
                        </div>
                        {signal.snippet ? (
                          <pre className="overflow-x-auto text-xs leading-6 text-[var(--ink-soft)]">
                            <code>{signal.snippet}</code>
                          </pre>
                        ) : (
                          <p className="text-sm text-[var(--ink-soft)]">
                            Detected in the repository tree.
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            ) : null}
          </div>

          <div className="space-y-6">
            <div className="grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
              <Card className="overflow-hidden">
                <CardHeader className="border-b border-[var(--line)] pb-4">
                  <CardTitle className="text-[var(--ink-strong)]">Editable blocks</CardTitle>
                  <CardDescription>
                    Select a section, rewrite it manually, or regenerate only that part.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-2 pt-4">
                  {sections.length ? (
                    sections.map((section) => {
                      const isActive = activeSection?.id === section.id;
                      return (
                        <button
                          key={section.id}
                          type="button"
                          onClick={() => setActiveSectionId(section.id)}
                          className={`w-full rounded-[22px] border px-4 py-4 text-left transition ${
                            isActive
                              ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                              : "border-[var(--line)] bg-white hover:border-[var(--accent)]"
                          }`}
                        >
                          <p className="font-medium text-[var(--ink-strong)]">{section.title}</p>
                          <p className="mt-1 text-sm leading-6 text-[var(--ink-soft)]">
                            {section.summary}
                          </p>
                        </button>
                      );
                    })
                  ) : (
                    <div className="rounded-[20px] border border-dashed border-[var(--line)] bg-white px-4 py-5 text-sm text-[var(--ink-soft)]">
                      Generate a README first to unlock the editor.
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="border-b border-[var(--line)] pb-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <CardTitle className="text-[var(--ink-strong)]">
                        {activeSection ? activeSection.title : "Section editor"}
                      </CardTitle>
                      <CardDescription>
                        {activeSection
                          ? activeSection.summary
                          : "Choose a section to edit its markdown."}
                      </CardDescription>
                    </div>
                    {activeSection ? (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => handleRegenerate(activeSection.id)}
                        disabled={regeneratingId === activeSection.id}
                      >
                        {regeneratingId === activeSection.id ? (
                          <>
                            <LoaderCircle className="h-4 w-4 animate-spin" />
                            Regenerating
                          </>
                        ) : (
                          <>
                            <RefreshCcw className="h-4 w-4" />
                            Rewrite section
                          </>
                        )}
                      </Button>
                    ) : null}
                  </div>
                </CardHeader>
                <CardContent className="pt-5">
                  {activeSection ? (
                    <Textarea
                      className="min-h-[460px]"
                      value={activeSection.markdown}
                      onChange={(event) => updateSection(activeSection.id, event.target.value)}
                    />
                  ) : (
                    <div className="rounded-[20px] border border-dashed border-[var(--line)] bg-white px-4 py-5 text-sm text-[var(--ink-soft)]">
                      No editable section selected yet.
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader className="border-b border-[var(--line)] pb-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <CardTitle className="text-[var(--ink-strong)]">Preview and export</CardTitle>
                    <CardDescription>
                      Copy markdown, download it, or open a pull request back to the repo.
                    </CardDescription>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="secondary" size="sm" onClick={handleCopy}>
                      <Copy className="h-4 w-4" />
                      {copied ? "Copied" : "Copy"}
                    </Button>
                    <Button variant="warm" size="sm" onClick={handleDownload}>
                      <Download className="h-4 w-4" />
                      Download
                    </Button>
                    <Button
                      variant="default"
                      size="sm"
                      onClick={handleOpenPr}
                      disabled={!context || isOpeningPr}
                    >
                      {isOpeningPr ? (
                        <>
                          <LoaderCircle className="h-4 w-4 animate-spin" />
                          Opening PR
                        </>
                      ) : (
                        "Open PR"
                      )}
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="pt-6">
                <article className="markdown-body min-h-[560px] rounded-[28px] border border-[var(--line)] bg-white p-6">
                  <ReactMarkdown>{deferredMarkdown}</ReactMarkdown>
                </article>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>
    </main>
  );
}
