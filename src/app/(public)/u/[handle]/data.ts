import { cache } from "react";
import { getPublicProfile } from "@/lib/public";

/** Una sola consulta por petición aunque la usen la página y sus metadatos. */
export const loadProfile = cache((handle: string) => {
  let h = handle;
  try {
    h = decodeURIComponent(handle);
  } catch {
    return Promise.resolve(null);
  }
  return getPublicProfile(h);
});
