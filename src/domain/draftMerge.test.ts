import assert from "node:assert/strict";
import test from "node:test";
import { mergeRemoteDraft } from "./draftMerge";

test("서로 다른 필드의 로컬 초안과 원격 변경을 자동 병합한다", () => {
  const base = { content: "", note: "", relatedResourceIds: [] as string[] };
  const draft = { ...base, content: "한글 초안" };
  const remote = { ...base, relatedResourceIds: ["resource-1"] };
  assert.deepEqual(mergeRemoteDraft(base, draft, remote), {
    value: { content: "한글 초안", note: "", relatedResourceIds: ["resource-1"] },
    conflict: false
  });
});

test("같은 필드를 서로 다르게 편집하면 로컬 초안을 보존하고 충돌을 알린다", () => {
  const base = { content: "기존", note: "" };
  const draft = { content: "내 초안", note: "" };
  const remote = { content: "원격 수정", note: "" };
  assert.deepEqual(mergeRemoteDraft(base, draft, remote), { value: draft, conflict: true });
});
