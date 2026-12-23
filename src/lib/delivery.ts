import { NIGERIA_LGAS } from "@/lib/nigeria";

// Which delivery options cover an address. An option covers its states; one
// limited to local government areas (Lagos) covers only those LGAs.

export type CoverageZone = { states: string[]; lgas: string[]; isPickup: boolean };

export function zoneCovers(zone: CoverageZone, state: string, lga?: string | null) {
  if (zone.isPickup) return true;
  if (!zone.states.includes(state)) return false;
  return zone.lgas.length === 0 || Boolean(lga && zone.lgas.includes(lga));
}

/** Every address has a local government area; Lagos delivery can be priced by it. */
export function isValidLga(state: string, lga: string | null | undefined) {
  return Boolean(lga && (NIGERIA_LGAS as Record<string, readonly string[]>)[state]?.includes(lga));
}
