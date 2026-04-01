import { getCacheValue, setCacheValue } from "@/lib/cache";
import { buildRepoContext } from "@/lib/github";
import { RepoContext } from "@/lib/types";

const CONTEXT_TTL_MS = 1000 * 60 * 10;

export async function getRepoContext(repoUrl: string): Promise<RepoContext> {
  const key = `repo-context:${repoUrl}`;
  const cached = getCacheValue<RepoContext>(key);

  if (cached) {
    return cached;
  }

  const context = await buildRepoContext(repoUrl);
  setCacheValue(key, context, CONTEXT_TTL_MS);
  return context;
}
