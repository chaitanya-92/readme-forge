export type DiffLine = {
  type: "added" | "removed" | "unchanged";
  value: string;
};

function buildLcsTable(before: string[], after: string[]) {
  const table = Array.from({ length: before.length + 1 }, () =>
    Array.from<number>({ length: after.length + 1 }).fill(0),
  );

  for (let i = before.length - 1; i >= 0; i -= 1) {
    for (let j = after.length - 1; j >= 0; j -= 1) {
      if (before[i] === after[j]) {
        table[i][j] = table[i + 1][j + 1] + 1;
      } else {
        table[i][j] = Math.max(table[i + 1][j], table[i][j + 1]);
      }
    }
  }

  return table;
}

export function createMarkdownDiff(beforeMarkdown: string, afterMarkdown: string) {
  const before = beforeMarkdown.split("\n");
  const after = afterMarkdown.split("\n");
  const table = buildLcsTable(before, after);
  const lines: DiffLine[] = [];

  let i = 0;
  let j = 0;

  while (i < before.length && j < after.length) {
    if (before[i] === after[j]) {
      lines.push({ type: "unchanged", value: before[i] });
      i += 1;
      j += 1;
      continue;
    }

    if (table[i + 1][j] >= table[i][j + 1]) {
      lines.push({ type: "removed", value: before[i] });
      i += 1;
      continue;
    }

    lines.push({ type: "added", value: after[j] });
    j += 1;
  }

  while (i < before.length) {
    lines.push({ type: "removed", value: before[i] });
    i += 1;
  }

  while (j < after.length) {
    lines.push({ type: "added", value: after[j] });
    j += 1;
  }

  const stats = lines.reduce(
    (accumulator, line) => {
      if (line.type === "added") accumulator.added += 1;
      if (line.type === "removed") accumulator.removed += 1;
      if (line.type === "unchanged") accumulator.unchanged += 1;
      return accumulator;
    },
    { added: 0, removed: 0, unchanged: 0 },
  );

  return {
    lines,
    stats,
  };
}
