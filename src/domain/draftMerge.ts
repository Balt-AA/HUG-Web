export function valuesEqual(left: unknown, right: unknown) {
  return JSON.stringify(left) === JSON.stringify(right);
}

function changedKeys<T extends object>(base: T, next: T) {
  const baseRecord = base as Record<string, unknown>;
  const nextRecord = next as Record<string, unknown>;
  const keys = new Set([...Object.keys(baseRecord), ...Object.keys(nextRecord)]);
  return new Set([...keys].filter((key) => !valuesEqual(baseRecord[key], nextRecord[key])));
}

export function mergeRemoteDraft<T extends object>(base: T, draft: T, remote: T): { value: T; conflict: boolean } {
  const localKeys = changedKeys(base, draft);
  const remoteKeys = changedKeys(base, remote);
  const draftRecord = draft as Record<string, unknown>;
  const remoteRecord = remote as Record<string, unknown>;
  const conflict = [...remoteKeys].some((key) => localKeys.has(key) && !valuesEqual(draftRecord[key], remoteRecord[key]));
  if (conflict) return { value: draft, conflict: true };
  const value = { ...draft } as Record<string, unknown>;
  for (const key of remoteKeys) value[key] = remoteRecord[key];
  return { value: value as T, conflict: false };
}
