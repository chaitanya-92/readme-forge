import { del, get, list, put } from "@vercel/blob";

import { ApiError } from "@/lib/api";
import { SavedDraft } from "@/lib/types";

function ensureBlobToken() {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    throw new ApiError(
      503,
      "MISSING_BLOB_TOKEN",
      "Draft persistence is not configured on this deployment.",
    );
  }
}

function sanitize(value: string, field: string) {
  const trimmed = value.trim();
  if (!/^[a-zA-Z0-9._:-]+$/.test(trimmed)) {
    throw new ApiError(400, "INVALID_FIELD", `${field} contains unsupported characters.`);
  }
  return trimmed;
}

function draftPath(workspaceId: string, draftId: string) {
  return `workspaces/${workspaceId}/drafts/${draftId}.json`;
}

export async function saveDraft(draft: SavedDraft) {
  ensureBlobToken();

  await put(draftPath(sanitize(draft.workspaceId, "workspaceId"), sanitize(draft.id, "draftId")), JSON.stringify(draft, null, 2), {
    access: "private",
    addRandomSuffix: false,
    allowOverwrite: true,
  });

  return draft;
}

export async function listDrafts(workspaceId: string) {
  ensureBlobToken();

  const safeWorkspaceId = sanitize(workspaceId, "workspaceId");
  const result = await list({
    prefix: `workspaces/${safeWorkspaceId}/drafts/`,
    limit: 50,
  });

  const drafts = await Promise.all(
    result.blobs.map(async (blob) => {
      const content = await get(blob.pathname, {
        access: "private",
      });

      if (!content) {
        return null;
      }

      const text = await new Response(content.stream).text();
      return JSON.parse(text) as SavedDraft;
    }),
  );

  return drafts
    .filter((draft): draft is SavedDraft => Boolean(draft))
    .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));
}

export async function getDraft(workspaceId: string, draftId: string) {
  ensureBlobToken();

  const content = await get(draftPath(sanitize(workspaceId, "workspaceId"), sanitize(draftId, "draftId")), {
    access: "private",
  });

  if (!content) {
    throw new ApiError(404, "DRAFT_NOT_FOUND", "Draft not found.");
  }

  const text = await new Response(content.stream).text();
  return JSON.parse(text) as SavedDraft;
}

export async function deleteDraft(workspaceId: string, draftId: string) {
  ensureBlobToken();

  await del(draftPath(sanitize(workspaceId, "workspaceId"), sanitize(draftId, "draftId")));
}
