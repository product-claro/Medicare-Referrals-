import { describe, expect, it } from "vitest";
import { VIEW_AS_WRITABLE_API, encodeViewAs, parseViewAs } from "./view-as";

const A = "11111111-1111-1111-1111-111111111111";
const B = "22222222-2222-2222-2222-222222222222";

describe("cookie de ver como", () => {
  it("ida y vuelta", () => {
    const v = { sid: A, kind: "productor" as const, id: B };
    expect(parseViewAs(encodeViewAs(v))).toEqual(v);
  });

  it("rechaza valores mal formados o roles que no se pueden mirar", () => {
    expect(parseViewAs(undefined)).toBeNull();
    expect(parseViewAs(`maestro.${B}.${A}`)).toBeNull();
    expect(parseViewAs(`clinica.x.${A}`)).toBeNull();
    expect(parseViewAs(`clinica.${B}.${A}.extra`)).toBeNull();
  });

  it("mientras esta activa solo se puede salir, cerrar sesion o cambiar idioma", () => {
    expect([...VIEW_AS_WRITABLE_API].sort()).toEqual(["/api/auth/logout", "/api/me/locale", "/api/view-as"]);
  });
});
