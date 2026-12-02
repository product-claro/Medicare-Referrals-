import { describe, expect, it } from "vitest";
import { roleLabel } from "./directory";

describe("rol efectivo de cada cuenta", () => {
  it("distingue los niveles de maestro y de clinica", () => {
    expect(roleLabel({ role: "maestro", superAdmin: true, clinicAdmin: false })).toBe("super_admin");
    expect(roleLabel({ role: "maestro", superAdmin: false, clinicAdmin: false })).toBe("maestro");
    expect(roleLabel({ role: "clinica", superAdmin: false, clinicAdmin: true })).toBe("clinic_admin");
    expect(roleLabel({ role: "clinica", superAdmin: false, clinicAdmin: false })).toBe("clinic_staff");
    expect(roleLabel({ role: "productor", superAdmin: false, clinicAdmin: false })).toBe("productor");
  });
});
