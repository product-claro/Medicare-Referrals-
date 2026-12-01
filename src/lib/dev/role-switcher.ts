// Selector de rol para desarrollo local: permite entrar como cualquier usuario sin contrasena.
// Solo se activa con las DOS condiciones: NODE_ENV distinto de "production" y DEV_ROLE_SWITCHER=1.
// En Vercel (preview y produccion) NODE_ENV es "production", asi que nunca se activa alli.
export function devRoleSwitcherEnabled(): boolean {
  return process.env.NODE_ENV !== "production" && process.env.DEV_ROLE_SWITCHER === "1";
}
