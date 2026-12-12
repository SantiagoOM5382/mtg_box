import { CardImage } from "./CardImage";
import { ViewerTrigger } from "./viewer/ViewerTrigger";
import { askMessage } from "@/lib/contact";
import { FINISH_LABEL, formatUsd, LANGUAGE_LABEL } from "@/lib/format";
import type { PublicCard } from "@/lib/public";
import { ContactButton } from "./ContactButton";
import { SetIcon } from "./SetIcon";
import { Badge, buttonClass } from "./ui";

export function PublicCardTile({ card, contactUrl }: { card: PublicCard; contactUrl: string | null }) {
  const foil = card.finish !== "nonfoil";
  const label = card.printedName ?? card.name;
  const trade = card.forTradeQuantity > 0;

  return (
    <li className="flex flex-col gap-2.5">
      <div className="relative">
        <ViewerTrigger itemKey={card.key} label={label}>
          <CardImage src={card.imageNormal} alt={label} name={card.name} foil={foil} />
        </ViewerTrigger>
        {trade && (
          <span className="pointer-events-none absolute bottom-[8%] left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-felt-deep/90 px-3 py-1 text-sm font-medium text-brass ring-1 ring-brass/70">
            Para cambio{card.quantity > 1 ? ` (${card.forTradeQuantity} de ${card.quantity})` : ""}
          </span>
        )}
        <span
          className="tabular pointer-events-none absolute -right-1.5 top-[14%] rounded-l-md rounded-r-sm bg-brass px-2.5 py-1 font-display text-lg font-bold leading-none text-brass-ink shadow-[0_2px_6px_rgb(0_0_0/0.5)]"
          aria-label={`${card.quantity} copias`}
        >
          ×{card.quantity}
        </span>
      </div>
      <div className="flex flex-col gap-1.5 px-0.5">
        <div>
          <h3 className="line-clamp-2 font-display text-[1.05rem] font-medium leading-tight">{label}</h3>
          {card.printedName && card.printedName !== card.name && (
            <p className="truncate text-sm leading-tight text-muted">{card.name}</p>
          )}
        </div>
        <p className="flex items-center gap-1.5 text-sm text-muted" title={card.setName}>
          <SetIcon code={card.setCode} className="size-3.5" />
          <span className="tabular truncate">
            {card.setCode.toUpperCase()} · #{card.collectorNumber}
          </span>
          {card.unitPriceUsd != null && (
            <span className="tabular ml-auto whitespace-nowrap">{formatUsd(card.unitPriceUsd)}</span>
          )}
        </p>
        {(foil || card.language !== "en") && (
          <p className="flex flex-wrap gap-1">
            {foil && <Badge tone="brass">{FINISH_LABEL[card.finish]}</Badge>}
            {card.language !== "en" && (
              <Badge title={LANGUAGE_LABEL[card.language] ?? card.language}>{card.language.toUpperCase()}</Badge>
            )}
          </p>
        )}
      </div>
      {trade && contactUrl && (
        <ContactButton
          contactUrl={contactUrl}
          message={askMessage(card)}
          label="Preguntar por esta carta"
          className={`${buttonClass("quiet", "sm")} mx-0.5 border-brass/60 text-brass`}
        />
      )}
    </li>
  );
}
