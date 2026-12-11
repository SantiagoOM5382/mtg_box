"use client";

import { useState } from "react";
import { whatsappLink } from "@/lib/contact";

/**
 * Lleva al enlace de contacto del dueño. Con WhatsApp abre el chat con el mensaje escrito; con otro enlace
 * copia el mensaje para que la persona lo pegue en el chat.
 */
export function ContactButton({
  contactUrl,
  message,
  label,
  className = "",
}: {
  contactUrl: string;
  message?: string;
  label: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  const wa = message ? whatsappLink(contactUrl, message) : null;

  return (
    <span className="flex flex-col gap-1">
      <a
        href={wa ?? contactUrl}
        target="_blank"
        rel="noopener noreferrer nofollow"
        onClick={() => {
          if (message && !wa) {
            navigator.clipboard?.writeText(message).then(() => setCopied(true), () => {});
          }
        }}
        className={className}
      >
        {label}
      </a>
      {copied && (
        <span role="status" className="text-sm text-ok">
          Copiamos el mensaje: pégalo en el chat.
        </span>
      )}
    </span>
  );
}
