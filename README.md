# Readme Forge

Readme Forge is a `Next.js` README generator that turns a public GitHub repository into a structured, editable, export-ready `README.md`.

## Current Product Flow

1. Paste a public GitHub repository URL
2. Fetch repo metadata, languages, file tree, and key package/config files
3. Build structured repo context on the backend
4. Generate README sections
5. Let the user edit or regenerate weak sections
6. Copy or download the final markdown

## Stack

- `Next.js 16`
- `React 19`
- `Tailwind CSS 4`
- shadcn-style UI components
- GitHub REST API
- Optional Gemini integration via `GEMINI_API_KEY`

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
GEMINI_API_KEY=
```

- `GITHUB_TOKEN`: optional, helps with GitHub API rate limits
- `GEMINI_API_KEY`: optional, enables Gemini-backed generation instead of deterministic fallback output

## API Routes

- `POST /api/generate`
  - accepts a repo URL
  - returns parsed repo context and generated sections
- `POST /api/regenerate`
  - accepts a repo URL and section id
  - regenerates only one README section

## Notes

- The current UI is inspired by the reference project `FluxHarsh/Readme.AI-`, but rebuilt in `Next.js` with a different visual system.
- GitHub PR creation is not wired yet. The current export path is copy or download.
