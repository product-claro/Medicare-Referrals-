"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Col, Input, Row, Select, Space, Tag } from "antd";
import type { ColumnsType } from "antd/es/table";
import { LISTA_TARJETAS_TEXTOS_EN, LISTA_TARJETAS_TEXTOS_ES, TINTA, Tabla, VacioConMotivo } from "@arc2-0/claro-one-kit";
import type { Dictionary } from "@/i18n/t";
import type { Locale } from "@/i18n/config";
import { formatDateTime } from "@/i18n/format";
import type { UserRoleLabel } from "@/lib/directory";

export interface UserRow {
  id: string;
  email: string;
  full_name: string;
  role: UserRoleLabel;
  active: boolean;
  must_change_password: boolean;
  last_login_at: string | null;
  created_at: string;
  clinic: { id: string; name: string; active: boolean } | null;
  producer: { id: string; full_name: string; active: boolean } | null;
}

type T = Dictionary["master"]["users"];

const ROLE_ORDER: UserRoleLabel[] = ["super_admin", "maestro", "clinic_admin", "clinic_staff", "productor"];
const ROLE_COLOR: Record<UserRoleLabel, string> = {
  super_admin: "purple",
  maestro: "blue",
  clinic_admin: "cyan",
  clinic_staff: "default",
  productor: "green",
};

export function UsersView({
  initial,
  t,
  locale,
  timezone,
  canManageMasters,
}: {
  initial: UserRow[];
  t: T;
  locale: Locale;
  timezone: string;
  canManageMasters: boolean;
}) {
  const [query, setQuery] = useState("");
  const [role, setRole] = useState<string>("");
  const [status, setStatus] = useState<string>("");

  const roleText = (r: UserRoleLabel) => t[`role_${r}` as const];

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return initial
      .filter((u) => !role || u.role === role)
      .filter((u) => !status || (status === "active" ? u.active : !u.active))
      .filter((u) => !q || [u.full_name, u.email].some((v) => v.toLowerCase().includes(q)))
      .sort((a, b) => ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role) || a.full_name.localeCompare(b.full_name));
  }, [initial, query, role, status]);

  // Donde se administra cada cuenta (crear, restablecer contrasena, desactivar).
  const manageHref = (u: UserRow): string | null => {
    if (u.role === "super_admin" || u.role === "maestro") return canManageMasters ? "/maestro/maestros" : null;
    if (u.clinic) return `/maestro/clinicas/${u.clinic.id}`;
    if (u.producer) return "/maestro/productores";
    return null;
  };

  const roleTag = (u: UserRow) => <Tag color={ROLE_COLOR[u.role]}>{roleText(u.role)}</Tag>;
  const statusTag = (u: UserRow) => (
    <Space size={4} wrap>
      <Tag color={u.active ? "success" : "default"}>{u.active ? t.active : t.inactive}</Tag>
      {u.active && u.must_change_password && <Tag color="warning">{t.pending_first_login}</Tag>}
    </Space>
  );
  const belongs = (u: UserRow) => u.clinic?.name ?? u.producer?.full_name ?? "—";
  const lastLogin = (u: UserRow) => (u.last_login_at ? formatDateTime(u.last_login_at, locale, timezone) : t.never);
  const manage = (u: UserRow) => {
    const href = manageHref(u);
    return href ? <Link href={href}>{t.manage}</Link> : <span style={{ color: TINTA.tenue }}>—</span>;
  };

  const columns: ColumnsType<UserRow> = [
    {
      title: t.col_name,
      key: "name",
      render: (_, u) => (
        <div>
          <div style={{ fontWeight: 600 }}>{u.full_name}</div>
          <div style={{ color: TINTA.secundario, fontSize: 13 }}>{u.email}</div>
        </div>
      ),
    },
    { title: t.col_role, key: "role", render: (_, u) => roleTag(u) },
    { title: t.col_belongs, key: "belongs", render: (_, u) => belongs(u) },
    { title: t.col_status, key: "status", render: (_, u) => statusTag(u) },
    { title: t.col_last_login, key: "last", render: (_, u) => <span style={{ whiteSpace: "nowrap" }}>{lastLogin(u)}</span> },
    { title: t.col_manage, key: "manage", render: (_, u) => manage(u) },
  ];

  const all = { value: "", label: t.all };
  return (
    <Space orientation="vertical" size="middle" style={{ width: "100%" }}>
      <Row gutter={[12, 12]}>
        <Col xs={24} md={10}>
          <Input.Search allowClear placeholder={t.search} aria-label={t.search} onChange={(e) => setQuery(e.target.value)} />
        </Col>
        <Col xs={12} md={7}>
          <Select
            style={{ width: "100%" }}
            aria-label={t.role}
            value={role}
            onChange={setRole}
            options={[all, ...ROLE_ORDER.map((r) => ({ value: r, label: roleText(r) }))]}
          />
        </Col>
        <Col xs={12} md={7}>
          <Select
            style={{ width: "100%" }}
            aria-label={t.status}
            value={status}
            onChange={setStatus}
            options={[all, { value: "active", label: t.active }, { value: "inactive", label: t.inactive }]}
          />
        </Col>
      </Row>

      <Tabla<UserRow>
        rowKey="id"
        toolbar={<span style={{ color: TINTA.secundario }}>{t.total.replace("{count}", String(rows.length))}</span>}
        columns={columns}
        dataSource={rows}
        pagination={rows.length > 25 ? { pageSize: 25, showSizeChanger: false } : false}
        locale={{ emptyText: <VacioConMotivo sinTarjeta titulo={t.title} motivo={t.empty} /> }}
        textosTarjeta={locale === "en" ? LISTA_TARJETAS_TEXTOS_EN : LISTA_TARJETAS_TEXTOS_ES}
        tarjeta={{
          primario: (u) => u.full_name,
          nombre: (u) => u.full_name,
          secundario: (u) => u.email,
          estado: (u) => roleTag(u),
          datos: (u) => [
            { etiqueta: t.col_belongs, valor: belongs(u) },
            { etiqueta: t.col_status, valor: statusTag(u) },
            { etiqueta: t.col_last_login, valor: lastLogin(u) },
          ],
          acciones: (u) => manage(u),
        }}
      />
    </Space>
  );
}
