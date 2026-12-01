"use client";

import { useEffect, useState } from "react";

// Solo desarrollo: boton flotante para entrar como cualquier usuario y ver cada rol.
// El layout raiz solo lo monta si devRoleSwitcherEnabled() es true.

interface DevUser {
  id: string;
  email: string;
  fullName: string;
  role: "clinica" | "maestro" | "productor";
  superAdmin: boolean;
  clinicAdmin: boolean;
  clinicName: string | null;
}

const ROLE_LABEL: Record<DevUser["role"], string> = {
  maestro: "Maestro",
  clinica: "Clínica",
  productor: "Productor",
};

function detail(u: DevUser): string {
  if (u.role === "maestro") return u.superAdmin ? "Maestro administrador" : "Maestro";
  if (u.role === "clinica") return `${u.clinicName ?? "Clínica"} · ${u.clinicAdmin ? "Admin" : "Staff"}`;
  return "Productor";
}

export function DevRoleSwitcher() {
  const [open, setOpen] = useState(false);
  const [users, setUsers] = useState<DevUser[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    if (!open || users) return;
    fetch("/api/dev/users", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: { users: DevUser[] }) => setUsers(d.users))
      .catch(() => setError("No se pudo cargar la lista de usuarios"));
  }, [open, users]);

  async function switchTo(id: string) {
    setBusy(id);
    setError(null);
    try {
      const r = await fetch("/api/dev/switch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: id }),
      });
      if (!r.ok) throw new Error(String(r.status));
      const d = (await r.json()) as { home: string };
      window.location.assign(d.home);
    } catch {
      setError("No se pudo cambiar de usuario");
      setBusy(null);
    }
  }

  const groups = (["maestro", "clinica", "productor"] as const).map((role) => ({
    role,
    items: (users ?? []).filter((u) => u.role === role),
  }));

  return (
    <div className="fixed bottom-4 right-4 z-[1000] flex flex-col items-end gap-2 text-sm">
      {open && (
        <div className="max-h-[70vh] w-72 overflow-y-auto rounded-lg border border-slate-200 bg-white p-3 shadow-xl">
          <div className="mb-2 flex items-center justify-between">
            <span className="font-semibold text-slate-900">Ver como...</span>
            <span className="rounded bg-amber-100 px-1.5 py-0.5 text-xs text-amber-800">solo local</span>
          </div>
          {error && <p className="mb-2 text-xs text-red-600">{error}</p>}
          {!users && !error && <p className="text-xs text-slate-500">Cargando...</p>}
          {groups.map(
            (g) =>
              g.items.length > 0 && (
                <div key={g.role} className="mb-2">
                  <p className="mb-1 text-xs font-medium uppercase tracking-wide text-slate-500">
                    {ROLE_LABEL[g.role]}
                  </p>
                  <ul className="space-y-1">
                    {g.items.map((u) => (
                      <li key={u.id}>
                        <button
                          type="button"
                          disabled={busy !== null}
                          onClick={() => switchTo(u.id)}
                          className="w-full rounded-md px-2 py-1.5 text-left hover:bg-slate-100 disabled:opacity-50"
                        >
                          <span className="block truncate text-slate-900">{u.fullName}</span>
                          <span className="block truncate text-xs text-slate-500">
                            {detail(u)} · {u.email}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ),
          )}
        </div>
      )}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="rounded-full bg-amber-500 px-4 py-2 font-medium text-white shadow-lg hover:bg-amber-600"
        aria-expanded={open}
      >
        {open ? "Cerrar" : "Cambiar rol"}
      </button>
    </div>
  );
}
