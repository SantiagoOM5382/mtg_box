import type { CollectionRow } from "./collection";
import { askMessage } from "./contact";
import { CONDITION_LABEL, FINISH_LABEL, LANGUAGE_LABEL } from "./format";
import type { PublicCard, PublicProfile } from "./public";
import type { CardData } from "./scryfall";
import type { ViewerItem } from "./viewer";

/** Ítems de la ficha armados en el servidor. Los públicos copian solo campos que se pueden publicar. */

export function fromCollectionRow(
  row: Omit<CollectionRow, "unitPriceUsd">,
  decks: { id: string; name: string; quantity: number }[] = [],
): ViewerItem {
  const label = [
    FINISH_LABEL[row.finish] ?? row.finish,
    CONDITION_LABEL[row.condition] ?? row.condition,
    LANGUAGE_LABEL[row.language] ?? row.language,
  ].join(" · ");
  return {
    key: row.id,
    scryfallId: row.scryfallId,
    name: row.name,
    printedName: row.printedName,
    lang: row.language,
    finish: row.finish,
    imageNormal: row.imageNormal,
    setCode: row.setCode,
    setName: row.setName,
    collectorNumber: row.collectorNumber,
    rarity: row.rarity,
    quantity: row.quantity,
    owner: { entryIds: [row.id], forTrade: row.forTrade, copies: [{ label, quantity: row.quantity }], decks },
    showPrices: true,
  };
}

export function fromPublicCard(card: PublicCard, p: Pick<PublicProfile, "contactUrl" | "showPrices">): ViewerItem {
  return {
    key: card.key,
    scryfallId: card.scryfallId,
    name: card.name,
    printedName: card.printedName,
    lang: card.language,
    finish: card.finish,
    imageNormal: card.imageNormal,
    setCode: card.setCode,
    setName: card.setName,
    collectorNumber: card.collectorNumber,
    rarity: card.rarity,
    quantity: card.quantity,
    public: { forTradeQuantity: card.forTradeQuantity, contactUrl: p.contactUrl, askText: askMessage(card) },
    showPrices: p.showPrices,
  };
}

type DeckCardLike = {
  scryfallId: string;
  name: string;
  printedName: string | null;
  language: string;
  finish: string;
  imageNormal: string | null;
  setCode: string;
  collectorNumber: string;
  quantity: number;
};

/** Carta de un mazo (propio o público): solo la carta y cuántas van, sin estado ni otras copias. */
export function fromDeckCard(key: string, c: DeckCardLike, showPrices: boolean): ViewerItem {
  return {
    key,
    scryfallId: c.scryfallId,
    name: c.name,
    printedName: c.printedName,
    lang: c.language,
    finish: c.finish,
    imageNormal: c.imageNormal,
    setCode: c.setCode,
    setName: c.setCode.toUpperCase(),
    collectorNumber: c.collectorNumber,
    rarity: "",
    quantity: c.quantity,
    showPrices,
  };
}

export function fromSetCard(card: CardData, quantity: number): ViewerItem {
  return {
    key: card.scryfallId,
    scryfallId: card.scryfallId,
    name: card.name,
    printedName: null,
    lang: "en",
    finish: "nonfoil",
    imageNormal: card.imageNormal,
    setCode: card.setCode,
    setName: card.setName,
    collectorNumber: card.collectorNumber,
    rarity: card.rarity,
    quantity,
    showPrices: true,
  };
}
