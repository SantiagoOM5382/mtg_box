import { describe, expect, it } from "vitest";
import { inDisplayOrder } from "@/lib/deck-groups";

const c = (name: string, zone: "commander" | "main" | "side", typeLine: string) => ({ name, zone, typeLine, quantity: 1 });

describe("inDisplayOrder", () => {
  it("sigue el orden de la página: zona, luego grupo de tipo; omite zonas que no se muestran", () => {
    const cards = [
      c("Bosque", "main", "Basic Land — Forest"),
      c("Rayo", "main", "Instant"),
      c("Elfo", "main", "Creature — Elf"),
      c("Banca", "side", "Instant"),
      c("Jefa", "commander", "Legendary Creature — Elf"),
    ];
    expect(inDisplayOrder(cards, ["commander", "main"]).map((x) => x.name)).toEqual(["Jefa", "Elfo", "Rayo", "Bosque"]);
  });
});
