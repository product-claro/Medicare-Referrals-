// Direccion del paciente: estados de EE. UU. y formato de una linea. Lo usan servidor y cliente.

export const US_STATES = [
  "AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "DC", "FL", "GA", "HI", "ID", "IL", "IN", "IA", "KS", "KY",
  "LA", "ME", "MD", "MA", "MI", "MN", "MS", "MO", "MT", "NE", "NV", "NH", "NJ", "NM", "NY", "NC", "ND", "OH",
  "OK", "OR", "PA", "PR", "RI", "SC", "SD", "TN", "TX", "UT", "VT", "VA", "WA", "WV", "WI", "WY",
] as const;

export const DEFAULT_STATE = "FL";

export interface Address {
  line1: string;
  line2: string | null;
  city: string;
  state: string;
  zip: string;
}

/** "123 Main St, Apt 4, Miami, FL 33101" (sin las partes vacias). */
export function formatAddress(a: Address | null | undefined): string {
  if (!a) return "";
  const cityLine = [a.city, [a.state, a.zip].filter(Boolean).join(" ")].filter(Boolean).join(", ");
  return [a.line1, a.line2, cityLine].filter(Boolean).join(", ");
}

/** De las columnas de la base a la forma de la API (null si el referido es anterior a la direccion). */
export function addressFromRow(r: {
  addressLine1: string | null;
  addressLine2: string | null;
  city: string | null;
  state: string | null;
  zipCode: string | null;
}): Address | null {
  if (!r.addressLine1) return null;
  return { line1: r.addressLine1, line2: r.addressLine2, city: r.city ?? "", state: r.state ?? "", zip: r.zipCode ?? "" };
}
