import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { buildDeck, nextCard, restoreDeckOrder } from "./deck";
import type { EventCard, EvacueePersonCard } from "./types";

const evacuees = JSON.parse(readFileSync(new URL("../../public/seed/evacueeCards.json", import.meta.url), "utf8")) as EvacueePersonCard[];
const events = JSON.parse(readFileSync(new URL("../../public/seed/events.json", import.meta.url), "utf8")) as EventCard[];

function deterministicRandom() {
  let state = 17;
  return () => {
    state = (state * 48271) % 0x7fffffff;
    return state / 0x7fffffff;
  };
}

test("세대 묶음 무작위 덱은 149개 번호를 중복 없이 포함하고 세대원을 연속 배치한다", () => {
  const deck = buildDeck(evacuees, events, "shuffled-households", deterministicRandom());
  assert.equal(deck.length, 149);
  assert.equal(new Set(deck.map((card) => card.deckNo)).size, 149);
  for (const householdNo of new Set(evacuees.map((card) => card.householdNo))) {
    const indexes = deck.flatMap((card, index) => card.type === "evacuee" && card.householdNo === householdNo ? [index] : []);
    assert.equal(Math.max(...indexes) - Math.min(...indexes) + 1, indexes.length);
    const numbers = indexes.map((index) => deck[index].deckNo);
    assert.deepEqual(numbers, numbers.slice().sort((left, right) => left - right));
  }
});

test("번호 지정 공개 카드를 건너뛰고 저장된 무작위 순서의 다음 카드를 계속 공개한다", () => {
  const deck = buildDeck(evacuees, events, "shuffled-households", deterministicRandom());
  const requested = deck[7];
  assert.equal(nextCard(deck, [requested.deckNo])?.deckNo, deck[0].deckNo);
  assert.equal(nextCard(deck, [requested.deckNo, deck[0].deckNo])?.deckNo, deck[1].deckNo);
});

test("저장된 세션 덱은 새로 섞지 않고 순서를 복원한다", () => {
  const stored = buildDeck(evacuees, events, "shuffled-households", deterministicRandom());
  const restored = restoreDeckOrder(stored, evacuees, events, "shuffled-households");
  assert.deepEqual(restored.map((card) => card.deckNo), stored.map((card) => card.deckNo));
});
