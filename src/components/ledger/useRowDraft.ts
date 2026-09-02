"use client";

import { useEffect, useRef, useState } from "react";
import { mergeRemoteDraft, valuesEqual } from "@/domain/draftMerge";

export type RowSaveStatus = "idle" | "dirty" | "saving" | "saved" | "error" | "conflict";

export function useRowDraft<T extends { id: string }>(remoteValue: T) {
  const [draft, setDraft] = useState(remoteValue);
  const [status, setStatus] = useState<RowSaveStatus>("idle");
  const baseRef = useRef(remoteValue);

  useEffect(() => {
    if (valuesEqual(remoteValue, baseRef.current)) return;
    setDraft((current) => {
      const merged = mergeRemoteDraft(baseRef.current, current, remoteValue);
      if (merged.conflict) {
        setStatus("conflict");
        return current;
      }
      baseRef.current = remoteValue;
      setStatus(valuesEqual(merged.value, remoteValue) ? "idle" : "dirty");
      return merged.value;
    });
  }, [remoteValue]);

  function update(patch: Partial<T>) {
    setDraft((current) => ({ ...current, ...patch }));
    setStatus((current) => current === "conflict" ? current : "dirty");
  }

  async function save(onSave: (value: T) => Promise<boolean>) {
    const snapshot = draft;
    setStatus("saving");
    const saved = await onSave(snapshot);
    if (saved) {
      baseRef.current = snapshot;
      setStatus("saved");
    } else {
      setStatus("error");
    }
    return saved;
  }

  function loadRemote() {
    baseRef.current = remoteValue;
    setDraft(remoteValue);
    setStatus("idle");
  }

  return {
    draft,
    status,
    dirty: !valuesEqual(draft, baseRef.current),
    update,
    save,
    loadRemote
  };
}
