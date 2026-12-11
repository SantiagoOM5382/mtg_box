/** Enlace de WhatsApp con el mensaje escrito; null si la URL no es de WhatsApp. Sin dependencias de servidor. */
export function whatsappLink(url: string, text: string): string | null {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  if (u.protocol !== "https:" || !["wa.me", "api.whatsapp.com"].includes(u.hostname)) return null;
  // Solo se agrega el texto codificado; el resto de la URL (p. ej. un "+57…") queda tal cual.
  return `${u.toString()}${u.search ? "&" : "?"}text=${encodeURIComponent(text)}`;
}

export function askMessage(c: { name: string; setCode: string; collectorNumber: string }): string {
  return `Hola, vi tu ${c.name} (${c.setCode.toUpperCase()} #${c.collectorNumber}) en Gabinete. ¿La cambias o la vendes?`;
}

/** Recorte de arte de Scryfall: misma imagen en su versión `art_crop`. */
export function artCrop(url: string): string {
  return url.replace("/normal/", "/art_crop/");
}
