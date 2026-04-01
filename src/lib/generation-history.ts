import type { GenerateMode } from "@/lib/types";

export interface HistoryItem {
  id: string;
  repoUrl: string;
  mode: GenerateMode;
  overallScore: number;
  createdAt: string;
}

const STORAGE_KEY = "readme-forge-history";

export function readHistory(): HistoryItem[] {
  if (typeof window === "undefined") {
    return [];
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return [];
    }

    return JSON.parse(raw) as HistoryItem[];
  } catch {
    return [];
  }
}

export function writeHistory(items: HistoryItem[]) {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items.slice(0, 8)));
}

export function addHistoryItem(item: HistoryItem) {
  const current = readHistory();
  const next = [item, ...current.filter((entry) => entry.repoUrl !== item.repoUrl || entry.mode !== item.mode)];
  writeHistory(next);
  return next.slice(0, 8);
}
