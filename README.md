# Readme Forge

Readme Forge is a `Next.js` README generator that turns a public GitHub repository into a structured, editable, export-ready `README.md`.

## Current Product Flow

1. Paste a public GitHub repository URL
2. Fetch repo metadata, languages, file tree, and key package/config files
3. Build structured repo context on the backend
4. Generate or improve README sections
5. Score the README and surface weak areas with suggestions
6. Let the user edit or regenerate weak sections
7. Copy, download, or open a PR with the generated README

## Stack

- `Next.js 16`
- `React 19`
- `Tailwind CSS 4`
- shadcn-style UI components
- GitHub REST API
- Optional Gemini integration via `GEMINI_API_KEY`

## Core Features

- Fresh README generation from a public GitHub repo
- `Fix my existing README` mode using the current repo README as the baseline
- README scoring with section-by-section quality breakdown
- Suggestions for weak sections
- Repo-aware parsing from real files such as `package.json`, `Dockerfile`, `tsconfig.json`, `vercel.json`, and more
- Bot PR export mode that forks public repositories into a shared bot account, commits `README.md`, and opens a pull request back to upstream

## Local Development

Install dependencies:

```bash
npm install
```

Start the app:

```bash
npm run dev
```

Production validation:

```bash
npx tsc --noEmit
npx next build --webpack
```

## Environment Variables

Create a `.env.local` file from `.env.example`.

```bash
GITHUB_TOKEN=
GITHUB_BOT_TOKEN=
GITHUB_BOT_OWNER=
GEMINI_API_KEY=
```

- `GITHUB_TOKEN`: optional, used for higher GitHub API limits while parsing public repositories
- `GITHUB_BOT_TOKEN`: required for bot-owned fork and pull request creation
- `GITHUB_BOT_OWNER`: required GitHub username or organization where the bot fork should be created
- `GEMINI_API_KEY`: optional, enables Gemini-backed generation instead of deterministic fallback output

## API Routes

- `POST /api/generate`
  - accepts a repo URL and mode
  - returns parsed repo context, README sections, and score data
- `POST /api/regenerate`
  - accepts a repo URL and section id
  - regenerates only one README section
- `POST /api/pull-request`
  - accepts a repo URL and markdown
  - forks the public repository into the configured bot account, creates a branch in the fork, updates `README.md`, and opens a pull request upstream

## Notes

- The current UI has been rebuilt around a lighter editorial theme and a faster editing flow.
- PR creation now depends on `GITHUB_BOT_TOKEN` and `GITHUB_BOT_OWNER`, and is designed for public repositories that can be forked by the shared bot account.
