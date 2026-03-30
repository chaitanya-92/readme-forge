"use client";

import { useMemo, useState, useTransition } from "react";
import ReactMarkdown from "react-markdown";
import { motion } from "motion/react";
import {
  ArrowRight,
  Braces,
  Copy,
  Download,
  FileCode2,
  GitBranch,
  LoaderCircle,
  RefreshCcw,
  Sparkles,
  WandSparkles,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { GenerateReadmeResponse, ReadmeSection, ReadmeSectionId, RepoContext } from "@/lib/types";

const EXAMPLES = [
  "https://github.com/vercel/next.js",
  "https://github.com/tailwindlabs/tailwindcss",
  "https://github.com/facebook/react",
];

const PIPELINE = [
  "Paste a public repository URL",
  "Fetch the repo tree, metadata, and key package files",
  "Build a structured context from code and configuration",
  "Generate README sections with deterministic logic or Gemini",
  "Edit or regenerate weak sections only",
  "Copy or download the final markdown instantly",
];

const DEFAULT_MARKDOWN = `# Readme Forge

Generate structured README files from public GitHub repositories without starting from a blank page.

## What It Produces

- A clean project overview
- Setup and usage instructions
- Tech stack notes inferred from the codebase
- Editable sections you can refine before exporting
`;

function joinMarkdown(sections: ReadmeSection[]) {
  return sections.map((section) => section.markdown.trim()).join("\n\n");
}

export function ReadmeStudio() {
  const [repoUrl, setRepoUrl] = useState("");
  const [error, setError] = useState("");
  const [provider, setProvider] = useState<GenerateReadmeResponse["provider"]>("deterministic");
  const [context, setContext] = useState<RepoContext | null>(null);
  const [sections, setSections] = useState<ReadmeSection[]>([]);
  const [isGenerating, startGenerating] = useTransition();
  const [regeneratingId, setRegeneratingId] = useState<ReadmeSectionId | null>(null);
  const [copied, setCopied] = useState(false);

  const markdown = useMemo(
    () => (sections.length ? joinMarkdown(sections) : DEFAULT_MARKDOWN),
    [sections],
  );

  function updateSection(sectionId: ReadmeSectionId, markdownValue: string) {
    setSections((currentSections) =>
      currentSections.map((section) =>
        section.id === sectionId ? { ...section, markdown: markdownValue } : section,
      ),
    );
  }

  function handleGenerate() {
    setError("");

    startGenerating(async () => {
      try {
        const response = await fetch("/api/generate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ repoUrl }),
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
      } catch (requestError) {
        setError(
          requestError instanceof Error
            ? requestError.message
            : "Failed to generate README.",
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

  return (
    <main className="relative overflow-hidden">
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="animate-pulse-glow absolute top-20 left-[-120px] h-72 w-72 rounded-full bg-[rgba(97,231,200,0.08)] blur-3xl" />
        <div className="animate-drift absolute right-[-90px] top-40 h-80 w-80 rounded-full bg-[rgba(255,179,106,0.09)] blur-3xl" />
      </div>

      <section className="mx-auto flex min-h-screen w-full max-w-7xl flex-col px-6 pb-14 pt-8 lg:px-10">
        <motion.nav
          initial={{ opacity: 0, y: -24 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-10 flex items-center justify-between rounded-full border border-white/8 bg-white/4 px-4 py-3 backdrop-blur"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--accent)] text-[#05221e]">
              <WandSparkles className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-medium uppercase tracking-[0.24em] text-[var(--muted)]">
                Readme Forge
              </p>
              <p className="text-sm text-white/90">Next.js README generator studio</p>
            </div>
          </div>

          <div className="hidden items-center gap-3 md:flex">
            <Badge variant="accent">Next.js</Badge>
            <Badge variant="accent">shadcn-style UI</Badge>
            <Badge variant="warm">Node runtime</Badge>
          </div>
        </motion.nav>

        <div className="grid gap-8 lg:grid-cols-[1.06fr_0.94fr]">
          <div className="space-y-8">
            <motion.div
              initial={{ opacity: 0, y: 22 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.05 }}
              className="space-y-6"
            >
              <Badge variant="warm" className="w-fit">
                Public repo in. Structured README out.
              </Badge>
              <div className="max-w-3xl space-y-4">
                <h1 className="max-w-3xl text-5xl font-semibold tracking-[-0.05em] text-white md:text-7xl">
                  Build polished READMEs from actual repository context, not guesswork.
                </h1>
                <p className="max-w-2xl text-lg leading-8 text-[var(--muted)]">
                  Paste any public GitHub URL. The backend inspects the repo tree,
                  key config files, languages, and README state, then generates editable
                  sections you can refine before export.
                </p>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 22 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.12 }}
            >
              <Card className="overflow-hidden">
                <CardHeader className="gap-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <Badge variant="accent">Reference-inspired motion</Badge>
                    <Badge>Fresh teal/amber palette</Badge>
                  </div>
                  <CardTitle className="text-2xl text-white">
                    README generation pipeline
                  </CardTitle>
                  <CardDescription>
                    Similar energy to the reference UI, but rebuilt for Next.js with a
                    distinct look and an editor-first workflow.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    {PIPELINE.map((item, index) => (
                      <motion.div
                        key={item}
                        initial={{ opacity: 0, y: 16 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.2 + index * 0.05 }}
                        className="rounded-[22px] border border-white/8 bg-black/15 p-4"
                      >
                        <div className="mb-2 flex items-center gap-3">
                          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-white/8 text-sm text-[var(--accent)]">
                            {index + 1}
                          </div>
                          <p className="font-medium text-white">{item}</p>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 22 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.18 }}
            >
              <Card>
                <CardHeader>
                  <CardTitle className="text-2xl text-white">
                    Generate from a repository URL
                  </CardTitle>
                  <CardDescription>
                    Start with any public GitHub repo. You can refine weak sections later
                    without regenerating the full document.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-5">
                  <div className="flex flex-col gap-3 sm:flex-row">
                    <Input
                      value={repoUrl}
                      onChange={(event) => setRepoUrl(event.target.value)}
                      placeholder="https://github.com/owner/repository"
                      className="flex-1"
                    />
                    <Button
                      type="button"
                      size="lg"
                      onClick={handleGenerate}
                      disabled={isGenerating || !repoUrl.trim()}
                    >
                      {isGenerating ? (
                        <>
                          <LoaderCircle className="h-4 w-4 animate-spin" />
                          Building README
                        </>
                      ) : (
                        <>
                          Generate
                          <ArrowRight className="h-4 w-4" />
                        </>
                      )}
                    </Button>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {EXAMPLES.map((example) => (
                      <button
                        key={example}
                        type="button"
                        onClick={() => setRepoUrl(example)}
                        className="rounded-full border border-white/8 bg-white/5 px-3 py-1.5 text-xs text-[var(--muted)] transition hover:border-[rgba(97,231,200,0.2)] hover:text-white"
                      >
                        {example.replace("https://github.com/", "")}
                      </button>
                    ))}
                  </div>

                  {error ? (
                    <div className="rounded-[22px] border border-[rgba(255,124,124,0.18)] bg-[rgba(255,124,124,0.08)] px-4 py-3 text-sm text-[var(--danger)]">
                      {error}
                    </div>
                  ) : null}

                  <div className="grid gap-4 md:grid-cols-3">
                    <div className="rounded-[22px] border border-white/8 bg-black/15 p-4">
                      <GitBranch className="mb-3 h-5 w-5 text-[var(--accent)]" />
                      <p className="font-medium text-white">Repo-aware context</p>
                      <p className="mt-2 text-sm text-[var(--muted)]">
                        Reads repo metadata, file tree, languages, package files, and
                        existing README content.
                      </p>
                    </div>
                    <div className="rounded-[22px] border border-white/8 bg-black/15 p-4">
                      <Sparkles className="mb-3 h-5 w-5 text-[var(--accent-warm)]" />
                      <p className="font-medium text-white">Section-by-section output</p>
                      <p className="mt-2 text-sm text-[var(--muted)]">
                        Generate only the pieces you need to improve instead of replacing
                        the whole README every time.
                      </p>
                    </div>
                    <div className="rounded-[22px] border border-white/8 bg-black/15 p-4">
                      <Braces className="mb-3 h-5 w-5 text-[var(--accent)]" />
                      <p className="font-medium text-white">Export-ready markdown</p>
                      <p className="mt-2 text-sm text-[var(--muted)]">
                        Copy or download clean markdown immediately, with room for future
                        GitHub PR integration.
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          </div>

          <motion.div
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.16 }}
            className="space-y-6"
          >
            <Card className="sticky top-6 overflow-hidden">
              <CardHeader className="border-b border-white/8 pb-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <CardTitle className="text-2xl text-white">Rendered preview</CardTitle>
                    <CardDescription>
                      {context
                        ? `Source: ${context.fullName} · ${provider === "gemini" ? "Gemini" : "Structured fallback"}`
                        : "Preview appears here before export."}
                    </CardDescription>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="secondary" size="sm" onClick={handleCopy}>
                      <Copy className="h-4 w-4" />
                      {copied ? "Copied" : "Copy"}
                    </Button>
                    <Button variant="warm" size="sm" onClick={handleDownload}>
                      <Download className="h-4 w-4" />
                      Download
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="max-h-[72vh] overflow-y-auto pt-6">
                <article className="markdown-body text-sm">
                  <ReactMarkdown>{markdown}</ReactMarkdown>
                </article>
              </CardContent>
            </Card>
          </motion.div>
        </div>

        <section className="mt-10 grid gap-6 lg:grid-cols-[0.95fr_1.05fr]">
          <Card>
            <CardHeader>
              <CardTitle className="text-2xl text-white">Detected repo context</CardTitle>
              <CardDescription>
                This is the structured data the backend extracts before generation.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 text-sm text-[var(--muted)]">
              {context ? (
                <>
                  <div className="flex flex-wrap gap-2">
                    {context.frameworks.map((framework) => (
                      <Badge key={framework} variant="accent">
                        {framework}
                      </Badge>
                    ))}
                    {!context.frameworks.length ? <Badge>No frameworks detected yet</Badge> : null}
                  </div>
                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="rounded-[22px] border border-white/8 bg-black/15 p-4">
                      <p className="mb-2 text-xs uppercase tracking-[0.2em] text-white/60">
                        Commands
                      </p>
                      <p>Install: {context.installCommand}</p>
                      <p>Dev: {context.devCommand}</p>
                      <p>Test: {context.testCommand || "Not detected"}</p>
                    </div>
                    <div className="rounded-[22px] border border-white/8 bg-black/15 p-4">
                      <p className="mb-2 text-xs uppercase tracking-[0.2em] text-white/60">
                        Top directories
                      </p>
                      <p>{context.topLevelDirectories.join(", ") || "No directories detected"}</p>
                    </div>
                  </div>
                  <div className="rounded-[24px] border border-white/8 bg-[#07101b] p-4">
                    <pre className="overflow-x-auto text-xs leading-6 text-[#c9daef]">
                      <code>{JSON.stringify(context, null, 2)}</code>
                    </pre>
                  </div>
                </>
              ) : (
                <div className="rounded-[22px] border border-dashed border-white/12 bg-black/10 p-5 text-sm">
                  Generate a README to populate the parser context, language mix,
                  scripts, framework hints, and tree summary.
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-2xl text-white">Editable README blocks</CardTitle>
              <CardDescription>
                Each section stays editable, and weak sections can be regenerated on demand.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              {sections.length ? (
                sections.map((section) => (
                  <div
                    key={section.id}
                    className="rounded-[24px] border border-white/8 bg-black/12 p-4"
                  >
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-medium text-white">{section.title}</p>
                        <p className="text-xs text-[var(--muted)]">{section.summary}</p>
                      </div>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => handleRegenerate(section.id)}
                        disabled={regeneratingId === section.id}
                      >
                        {regeneratingId === section.id ? (
                          <>
                            <LoaderCircle className="h-4 w-4 animate-spin" />
                            Regenerating
                          </>
                        ) : (
                          <>
                            <RefreshCcw className="h-4 w-4" />
                            Regenerate
                          </>
                        )}
                      </Button>
                    </div>
                    <Textarea
                      value={section.markdown}
                      onChange={(event) => updateSection(section.id, event.target.value)}
                    />
                  </div>
                ))
              ) : (
                <div className="rounded-[22px] border border-dashed border-white/12 bg-black/10 p-5 text-sm text-[var(--muted)]">
                  The first generation will create editable sections for overview,
                  features, stack, getting started, scripts, structure, and contribution notes.
                </div>
              )}

              <div className="rounded-[24px] border border-white/8 bg-black/12 p-4">
                <div className="mb-3 flex items-center gap-3">
                  <FileCode2 className="h-5 w-5 text-[var(--accent-warm)]" />
                  <p className="font-medium text-white">Next step ideas</p>
                </div>
                <ul className="space-y-2 text-sm text-[var(--muted)]">
                  <li>GitHub App auth for opening PRs directly from the editor.</li>
                  <li>Template presets for SaaS, libraries, CLIs, and starter kits.</li>
                  <li>README scoring to show what is still weak after generation.</li>
                </ul>
              </div>
            </CardContent>
          </Card>
        </section>
      </section>
    </main>
  );
}
