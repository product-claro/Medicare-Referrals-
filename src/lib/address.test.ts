import { describe, expect, it } from "vitest";
import { addressFromRow, formatAddress } from "./address";
import { createReferralSchema } from "./referrals/schemas";

const base = { first_name: "Ana", last_name: "Pérez", phone: "3055550100", address_line1: "123 Main St", city: "Miami", state: "FL", zip_code: "33101" };

describe("direccion del paciente", () => {
  it("formatea en una linea y omite lo vacio", () => {
    expect(formatAddress({ line1: "123 Main St", line2: null, city: "Miami", state: "FL", zip: "33101" })).toBe("123 Main St, Miami, FL 33101");
    expect(formatAddress(null)).toBe("");
  });

  it("los referidos anteriores a la direccion no traen direccion", () => {
    expect(addressFromRow({ addressLine1: null, addressLine2: null, city: null, state: null, zipCode: null })).toBeNull();
  });

  it("la clinica debe mandar calle, ciudad, estado y codigo postal validos", () => {
    expect(createReferralSchema.safeParse(base).success).toBe(true);
    expect(createReferralSchema.safeParse({ ...base, zip_code: "33101-1234" }).success).toBe(true);
    const { address_line1: _a, ...sinCalle } = base;
    expect(createReferralSchema.safeParse(sinCalle).success).toBe(false);
    expect(createReferralSchema.safeParse({ ...base, zip_code: "3310" }).success).toBe(false);
    expect(createReferralSchema.safeParse({ ...base, state: "XX" }).success).toBe(false);
  });

  it("la direccion tampoco puede llevar un MBI", () => {
    expect(createReferralSchema.safeParse({ ...base, address_line2: "1EG4-TE5-MK73" }).success).toBe(false);
  });
});
