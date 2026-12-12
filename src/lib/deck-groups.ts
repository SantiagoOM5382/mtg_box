const TYPE_GROUPS: [RegExp, string][] = [
  [/\bCreature\b/, "Criaturas"],
  [/\bPlaneswalker\b/, "Planeswalkers"],
  [/\bBattle\b/, "Batallas"],
  [/\bInstant\b/, "Instantáneos"],
  [/\bSorcery\b/, "Conjuros"],
  [/\bArtifact\b/, "Artefactos"],
  [/\bEnchantment\b/, "Encantamientos"],
  [/\bLand\b/, "Tierras"],
];

/** Agrupa por el tipo de la cara frontal, en el orden habitual de una lista de mazo. */
export function groupByType<T extends { typeLine: string; quantity: number }>(cards: T[]): [string, T[]][] {
  const groups = new Map<string, T[]>();
  for (const c of cards) {
    const front = c.typeLine.split("//")[0];
    const label = TYPE_GROUPS.find(([re]) => re.test(front))?.[1] ?? "Otras";
    groups.set(label, [...(groups.get(label) ?? []), c]);
  }
  const order = [...TYPE_GROUPS.map(([, l]) => l), "Otras"];
  return [...groups.entries()].sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0]));
}

/** Las cartas en el orden en que la página del mazo las muestra (zona, luego grupo de tipo), para el visor. */
export function inDisplayOrder<T extends { zone: string; typeLine: string; quantity: number }>(
  cards: T[],
  zones: string[],
): T[] {
  return zones.flatMap((z) => {
    const list = cards.filter((c) => c.zone === z);
    return z === "commander" ? list : groupByType(list).flatMap(([, cs]) => cs);
  });
}
