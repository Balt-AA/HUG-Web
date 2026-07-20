import type { DeckCard, EventCard, EvacueePersonCard } from "./types";

export function buildDeck(
  evacuees: EvacueePersonCard[],
  events: EventCard[],
  mode: "integrated" | "evacuees-first" | "manual-events"
): DeckCard[] {
  if (mode === "evacuees-first") {
    return [...evacuees, ...events].sort((a, b) => {
      if (a.type !== b.type) return a.type === "evacuee" ? -1 : 1;
      return a.deckNo - b.deckNo;
    });
  }

  if (mode === "manual-events") {
    return [...evacuees, ...events].sort((a, b) => a.deckNo - b.deckNo);
  }

  return [...evacuees, ...events].sort((a, b) => a.deckNo - b.deckNo);
}

export function nextCard(deck: DeckCard[], revealedDeckNos: number[]): DeckCard | undefined {
  const revealed = new Set(revealedDeckNos);
  return deck.find((card) => !revealed.has(card.deckNo));
}

export function getCurrentCard(deck: DeckCard[], revealedDeckNos: number[]): DeckCard | undefined {
  const last = revealedDeckNos[revealedDeckNos.length - 1];
  return deck.find((card) => card.deckNo === last);
}
