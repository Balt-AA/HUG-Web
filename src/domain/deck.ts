import type { DeckCard, EventCard, EvacueePersonCard } from "./types";

export function buildDeck(
  evacuees: EvacueePersonCard[],
  events: EventCard[],
  mode: "shuffled-households" | "integrated" | "evacuees-first" | "manual-events",
  random: () => number = Math.random
): DeckCard[] {
  if (mode === "shuffled-households") {
    const households = new Map<number, EvacueePersonCard[]>();
    for (const card of evacuees) {
      const members = households.get(card.householdNo) ?? [];
      members.push(card);
      households.set(card.householdNo, members);
    }
    const units: DeckCard[][] = [
      ...[...households.values()].map((members) => members.slice().sort((a, b) => a.deckNo - b.deckNo)),
      ...events.map((event) => [event])
    ];
    for (let index = units.length - 1; index > 0; index -= 1) {
      const swapIndex = Math.floor(random() * (index + 1));
      [units[index], units[swapIndex]] = [units[swapIndex], units[index]];
    }
    return units.flat();
  }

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

export function restoreDeckOrder(
  storedDeck: DeckCard[] | undefined,
  evacuees: EvacueePersonCard[],
  events: EventCard[],
  mode: "shuffled-households" | "integrated" | "evacuees-first" | "manual-events"
) {
  const currentCards = new Map<number, DeckCard>([...evacuees, ...events].map((card) => [card.deckNo, card]));
  const restored = (storedDeck ?? []).flatMap((card) => {
    const current = currentCards.get(card.deckNo);
    return current ? [current] : [];
  });
  const restoredDeckNos = new Set(restored.map((card) => card.deckNo));
  return restored.length === currentCards.size && restoredDeckNos.size === currentCards.size
    ? restored
    : buildDeck(evacuees, events, mode);
}

export function getCurrentCard(deck: DeckCard[], revealedDeckNos: number[]): DeckCard | undefined {
  const last = revealedDeckNos[revealedDeckNos.length - 1];
  return deck.find((card) => card.deckNo === last);
}
