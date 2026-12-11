import Image from "next/image";
import { askMessage } from "@/lib/contact";
import { FINISH_LABEL, formatUsd, LANGUAGE_LABEL } from "@/lib/format";
import type { PublicCard } from "@/lib/public";
import { ContactButton } from "./ContactButton";

export function PublicCardTile({ card, contactUrl }: { card: PublicCard; contactUrl: string | null }) {
  const foil = card.finish !== "nonfoil";
  const label = card.printedName ?? card.name;
  const trade = card.forTradeQuantity > 0;

  return (
    <li className="flex flex-col gap-2">
      <div className="relative">
        {card.imageNormal ? (
          <Image
            src={card.imageNormal}
            alt={card.name}
            width={488}
            height={680}
            sizes="(min-width: 1280px) 220px, (min-width: 640px) 30vw, 45vw"
            className={`aspect-[488/680] w-full rounded-[4.5%] bg-surface object-cover shadow-[0_6px_16px_rgb(0_0_0/0.45)] ${
              foil ? "ring-1 ring-brass/60" : ""
            }`}
          />
        ) : (
          <div className="flex aspect-[488/680] w-full items-center justify-center rounded-[4.5%] bg-surface p-3 text-center font-display">
            {card.name}
          </div>
        )}
        {trade && (
          <span className="absolute bottom-[8%] left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-felt-deep/90 px-3 py-1 text-sm font-medium text-brass ring-1 ring-brass/70">
            Para cambio{card.quantity > 1 ? ` (${card.forTradeQuantity} de ${card.quantity})` : ""}
          </span>
        )}
        <span
          className="absolute -right-1.5 top-[14%] rounded-l-md rounded-r-sm bg-brass px-2.5 py-1 font-display text-lg font-bold leading-none text-brass-ink shadow-[0_2px_6px_rgb(0_0_0/0.5)]"
          aria-label={`${card.quantity} copias`}
        >
          ×{card.quantity}
        </span>
      </div>
      <div className="flex flex-col gap-0.5 px-0.5">
        <h3 className="font-display text-base font-medium leading-tight">{label}</h3>
        {card.printedName && card.printedName !== card.name && (
          <p className="text-sm leading-tight text-muted">{card.name}</p>
        )}
        <p className="text-sm text-muted">
          {card.setName} <span className="whitespace-nowrap">#{card.collectorNumber}</span>
        </p>
        <p className="text-sm text-muted">
          <span className={foil ? "text-brass" : undefined}>{FINISH_LABEL[card.finish]}</span>
          {card.language !== "en" && `, ${LANGUAGE_LABEL[card.language] ?? card.language}`}
          {card.unitPriceUsd != null && `, ${formatUsd(card.unitPriceUsd)}`}
        </p>
      </div>
      {trade && contactUrl && (
        <ContactButton
          contactUrl={contactUrl}
          message={askMessage(card)}
          label="Preguntar por esta carta"
          className="mx-0.5 inline-flex min-h-11 items-center justify-center rounded-md border border-brass/60 px-3 text-sm font-medium text-brass hover:bg-brass/10"
        />
      )}
    </li>
  );
}
