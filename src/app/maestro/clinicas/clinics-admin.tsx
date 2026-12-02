"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { App, Button, Form, Input, Space, Tag } from "antd";
import type { ColumnsType } from "antd/es/table";
import { Plus, Upload as UploadIcon } from "lucide-react";
import { Ico, Tabla, VacioConMotivo } from "@arc2-0/claro-one-kit";
import { CreateModal, callApi, fill, useToggleActive } from "@/components/admin/admin-actions";
import { BulkUploadModal } from "@/components/admin/bulk-upload-modal";
import { ViewAsButton } from "@/components/view-as";
import { fmt, type ClinicRow, type UiText } from "../types";

interface Props {
  initial: ClinicRow[];
  text: UiText;
  /** Solo el administrador maestro puede usar "Ver como". */
  canViewAs?: boolean;
}

interface ClinicImportRow {
  row: number;
  status: "created" | "error";
  name?: string;
  email?: string;
  temp_password?: string;
  error_code?: string;
  error_fields?: Record<string, string>;
}

interface CreateValues {
  name: string;
  full_name: string;
  email: string;
  initial_password?: string;
}

function errorText(code: string | undefined, text: UiText): string {
  if (!code) return text.errors.internal_error ?? "Error";
  return text.errors[code] ?? text.errors.internal_error ?? code;
}

export function ClinicsAdmin({ initial, text, canViewAs = false }: Props) {
  const router = useRouter();
  const { message } = App.useApp();
  const c = text.m.clinics;
  const common = text.common;
  const toggle = useToggleActive(common);

  const [query, setQuery] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<ClinicRow | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? initial.filter((r) => r.name.toLowerCase().includes(q)) : initial;
  }, [initial, query]);

  async function setActive(row: ClinicRow, active: boolean): Promise<boolean> {
    const { ok, data } = await callApi(`/api/clinics/${row.id}`, "PATCH", { active });
    if (!ok) {
      message.error(errorText(data?.error?.code, text));
      return false;
    }
    router.refresh();
    return true;
  }

  const statusTag = (row: ClinicRow) => (
    <Tag color={row.active ? "success" : "default"}>{row.active ? c.active : c.inactive}</Tag>
  );

  const viewAs = (row: { id: string; active: boolean }) =>
    canViewAs ? (
      <ViewAsButton
        kind="clinica"
        id={row.id}
        label={common.view_as.button}
        disabled={!row.active}
        errorText={(code) => errorText(code, text)}
      />
    ) : null;

  const actions = (row: ClinicRow) => (
    <Space wrap size="small">
      {viewAs(row)}
      <Link href={`/maestro/clinicas/${row.id}`}>
        <Button size="small">{c.open}</Button>
      </Link>
      <Button size="small" onClick={() => setEditing(row)}>
        {common.edit}
      </Button>
      <Button
        size="small"
        danger={row.active}
        onClick={() =>
          toggle({
            name: row.name,
            active: row.active,
            consequence: common.confirm_deactivate_clinic,
            run: () => setActive(row, !row.active),
          })
        }
      >
        {row.active ? c.deactivate : c.activate}
      </Button>
    </Space>
  );

  const columns: ColumnsType<ClinicRow> = [
    {
      title: c.col_name,
      key: "name",
      sorter: (a, b) => a.name.localeCompare(b.name),
      render: (_, r) => <Link href={`/maestro/clinicas/${r.id}`}>{r.name}</Link>,
    },
    { title: c.col_users, key: "users", align: "right", render: (_, r) => r.users_count ?? 0 },
    { title: c.col_referrals, key: "referrals", align: "right", render: (_, r) => r.referrals_count ?? 0 },
    { title: c.col_status, key: "status", render: (_, r) => statusTag(r) },
    { title: c.col_actions, key: "actions", render: (_, r) => actions(r) },
  ];

  async function create(v: CreateValues) {
    const { ok, data } = await callApi("/api/clinics", "POST", {
      name: v.name.trim(),
      full_name: v.full_name.trim(),
      email: v.email.trim(),
      ...(v.initial_password?.trim() ? { initial_password: v.initial_password.trim() } : {}),
    });
    if (!ok) return { error: errorText(data?.error?.code, text) };
    if (data.user?.invite_sent && data.user?.email) {
      return { tempNote: fmt(text.common.invite_sent_note, { email: data.user.email }) };
    }
    if (data.user?.temp_password && data.user?.email) {
      return { tempNote: fmt(c.temp_password_note, { email: data.user.email, password: data.user.temp_password }) };
    }
    return {};
  }

  async function rename(v: { name: string }) {
    if (!editing) return {};
    const { ok, data } = await callApi(`/api/clinics/${editing.id}`, "PATCH", { name: v.name.trim() });
    if (!ok) return { error: errorText(data?.error?.code, text) };
    return {};
  }

  const p = text.m.producers; // textos genericos de la carga masiva (plantilla, resultados)

  return (
    <>
      <Tabla<ClinicRow>
        rowKey="id"
        titulo={c.list_title}
        toolbar={
          <Space wrap>
            <Input.Search allowClear placeholder={common.search} onChange={(e) => setQuery(e.target.value)} style={{ width: 240 }} />
            <Button icon={<Ico de={UploadIcon} />} onClick={() => setBulkOpen(true)}>
              {c.bulk_title}
            </Button>
            <Button type="primary" icon={<Ico de={Plus} />} onClick={() => setCreateOpen(true)}>
              {c.form_title}
            </Button>
          </Space>
        }
        columns={columns}
        dataSource={rows}
        pagination={rows.length > 20 ? { pageSize: 20 } : false}
        locale={{ emptyText: <VacioConMotivo sinTarjeta titulo={c.list_title} motivo={c.empty} /> }}
        tarjeta={{
          primario: (r) => r.name,
          nombre: (r) => r.name,
          estado: (r) => statusTag(r),
          datos: (r) => [
            { etiqueta: c.col_users, valor: r.users_count ?? 0 },
            { etiqueta: c.col_referrals, valor: r.referrals_count ?? 0 },
          ],
          acciones: (r) => actions(r),
          alAbrir: (r) => router.push(`/maestro/clinicas/${r.id}`),
        }}
      />

      <CreateModal<CreateValues>
        open={createOpen}
        title={c.form_title}
        submitLabel={c.submit}
        submittingLabel={c.submitting}
        createdOk={c.created_ok}
        common={common}
        submit={create}
        onClose={(created) => {
          setCreateOpen(false);
          if (created) router.refresh();
        }}
      >
        <Form.Item name="name" label={c.name} rules={[{ required: true, whitespace: true, message: c.name }]}>
          <Input maxLength={200} />
        </Form.Item>
        <Form.Item name="full_name" label={c.admin_name} rules={[{ required: true, whitespace: true, message: c.admin_name }]}>
          <Input maxLength={160} />
        </Form.Item>
        <Form.Item name="email" label={c.admin_email} rules={[{ required: true, type: "email", message: c.admin_email }]}>
          <Input type="email" autoComplete="off" />
        </Form.Item>
        <Form.Item name="initial_password" label={common.initial_password_label} extra={common.initial_password_hint}>
          <Input autoComplete="off" maxLength={200} />
        </Form.Item>
      </CreateModal>

      <CreateModal<{ name: string }>
        open={editing !== null}
        title={editing ? fill(common.edit_title, { name: editing.name }) : ""}
        submitLabel={common.save}
        submittingLabel={common.save}
        createdOk={common.saved_ok}
        common={common}
        initialValues={editing ? { name: editing.name } : undefined}
        submit={rename}
        onClose={(saved) => {
          setEditing(null);
          if (saved) router.refresh();
        }}
      >
        <Form.Item name="name" label={c.name} rules={[{ required: true, whitespace: true, message: c.name }]}>
          <Input maxLength={200} />
        </Form.Item>
      </CreateModal>

      <BulkUploadModal<ClinicImportRow>
        open={bulkOpen}
        templateHref="/api/clinics/template"
        uploadUrl="/api/clinics/bulk"
        texts={{ ...p, title: c.bulk_title, hint: c.bulk_hint, close: common.close }}
        detail={(r) =>
          r.status === "created"
            ? r.temp_password && r.email
              ? fmt(c.bulk_created_note, { name: r.name ?? "", email: r.email, password: r.temp_password })
              : r.name
            : r.error_fields
              ? Object.values(r.error_fields).join("; ")
              : errorText(r.error_code, text)
        }
        errorText={(code) => errorText(code, text)}
        onClose={(changed) => {
          setBulkOpen(false);
          if (changed) router.refresh();
        }}
      />
    </>
  );
}
