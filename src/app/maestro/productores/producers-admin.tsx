"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { App, Button, Dropdown, Form, Input, Select, Space, Tag } from "antd";
import type { ColumnsType } from "antd/es/table";
import { ChevronDown, Plus, Upload as UploadIcon } from "lucide-react";
import { Ico, Tabla, VacioConMotivo } from "@arc2-0/claro-one-kit";
import { CreateModal, ResetPasswordModal, callApi, fill, useToggleActive } from "@/components/admin/admin-actions";
import { BulkUploadModal } from "@/components/admin/bulk-upload-modal";
import { ViewAsButton } from "@/components/view-as";
import { fmt, type ProducerImportRow, type ProducerRow, type UiText } from "../types";

interface Props {
  initial: ProducerRow[];
  text: UiText;
  /** Solo el administrador maestro puede usar "Ver como". */
  canViewAs?: boolean;
}

interface ProducerValues {
  full_name: string;
  producer_type: "dependiente" | "independiente";
  npn?: string;
  phone?: string;
  email?: string;
  initial_password?: string;
}

function errorText(code: string | undefined, text: UiText): string {
  if (!code) return text.errors.internal_error ?? "Error";
  return text.errors[code] ?? text.errors.internal_error ?? code;
}

export function ProducersAdmin({ initial, text, canViewAs = false }: Props) {
  const router = useRouter();
  const { message } = App.useApp();
  const p = text.m.producers;
  const c = text.common;
  const toggle = useToggleActive(c);

  const [query, setQuery] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<ProducerRow | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [resetUser, setResetUser] = useState<{ id: string; name: string } | null>(null);
  const [accessFor, setAccessFor] = useState<ProducerRow | null>(null);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return initial;
    return initial.filter((r) => [r.full_name, r.user?.email, r.npn, r.phone].some((v) => v?.toLowerCase().includes(q)));
  }, [initial, query]);

  async function setActive(row: ProducerRow, active: boolean): Promise<boolean> {
    const { ok, data } = await callApi(`/api/producers/${row.id}`, "PATCH", { active });
    if (!ok) {
      message.error(errorText(data?.error?.code, text));
      return false;
    }
    router.refresh();
    return true;
  }

  // Acceso a la plataforma (usuario), independiente de si el productor esta activo para recibir referidos.
  async function setAccess(row: ProducerRow, active: boolean): Promise<boolean> {
    if (!row.user) return false;
    const { ok, data } = await callApi(`/api/users/${row.user.id}`, "PATCH", { active });
    if (!ok) {
      message.error(errorText(data?.error?.code, text));
      return false;
    }
    router.refresh();
    return true;
  }

  async function createAccess(v: { email: string; initial_password?: string }) {
    if (!accessFor) return {};
    const { ok, data } = await callApi(`/api/producers/${accessFor.id}/user`, "POST", {
      email: v.email.trim(),
      ...(v.initial_password?.trim() ? { initial_password: v.initial_password.trim() } : {}),
    });
    if (!ok) return { error: errorText(data?.error?.code, text) };
    if (data.invite_sent && data.user?.email) return { tempNote: fmt(c.invite_sent_note, { email: data.user.email }) };
    if (data.temp_password && data.user?.email) {
      return { tempNote: fmt(p.temp_password_note, { email: data.user.email, password: data.temp_password }) };
    }
    return {};
  }

  const emailCell = (row: ProducerRow) =>
    row.user ? (
      <Space size={4} wrap>
        <span>{row.user.email}</span>
        {!row.user.active && <Tag>{p.access_off}</Tag>}
      </Space>
    ) : (
      p.no_email
    );

  const statusTag = (row: ProducerRow) => (
    <Tag color={row.active ? "success" : "default"}>{row.active ? p.active : p.inactive}</Tag>
  );

  const viewAs = (row: { id: string; active: boolean }) =>
    canViewAs ? (
      <ViewAsButton
        kind="productor"
        id={row.id}
        label={c.view_as.button}
        disabled={!row.active}
        errorText={(code) => errorText(code, text)}
      />
    ) : null;

  const actions = (row: ProducerRow) => (
    <Space wrap size="small">
      {viewAs(row)}
      <Button size="small" onClick={() => setEditing(row)}>
        {c.edit}
      </Button>
      {row.user ? (
        // Acciones sobre el usuario de acceso, agrupadas para que la fila no desborde la tabla.
        <Dropdown
          trigger={["click"]}
          menu={{
            items: [
              { key: "reset", label: c.reset_password },
              { key: "access", label: row.user.active ? p.remove_access : p.give_access, danger: row.user.active },
            ],
            onClick: ({ key }) => {
              const u = row.user!;
              if (key === "reset") setResetUser({ id: u.id, name: row.full_name });
              else
                toggle({
                  name: row.full_name,
                  active: u.active,
                  consequence: p.confirm_remove_access,
                  run: () => setAccess(row, !u.active),
                });
            },
          }}
        >
          <Button size="small">
            {p.access_menu} <ChevronDown size={14} aria-hidden="true" />
          </Button>
        </Dropdown>
      ) : (
        <Button size="small" onClick={() => setAccessFor(row)}>
          {p.create_access}
        </Button>
      )}
      <Button
        size="small"
        danger={row.active}
        onClick={() =>
          toggle({
            name: row.full_name,
            active: row.active,
            consequence: c.confirm_deactivate_producer,
            run: () => setActive(row, !row.active),
          })
        }
      >
        {row.active ? p.deactivate : p.activate}
      </Button>
    </Space>
  );

  const columns: ColumnsType<ProducerRow> = [
    { title: p.col_name, dataIndex: "full_name", key: "full_name", sorter: (a, b) => a.full_name.localeCompare(b.full_name) },
    { title: p.col_type, key: "type", render: (_, r) => text.producerType[r.producer_type] },
    { title: p.col_npn, key: "npn", render: (_, r) => r.npn ?? "—" },
    { title: p.col_phone, key: "phone", render: (_, r) => r.phone ?? "—" },
    { title: p.col_email, key: "email", render: (_, r) => emailCell(r) },
    { title: p.col_status, key: "status", render: (_, r) => statusTag(r) },
    { title: p.col_actions, key: "actions", width: 300, render: (_, r) => actions(r) },
  ];

  async function create(v: ProducerValues) {
    const { ok, data } = await callApi("/api/producers", "POST", {
      full_name: v.full_name.trim(),
      producer_type: v.producer_type,
      ...(v.npn?.trim() ? { npn: v.npn.trim() } : {}),
      ...(v.phone?.trim() ? { phone: v.phone.trim() } : {}),
      ...(v.email?.trim() ? { email: v.email.trim() } : {}),
      ...(v.email?.trim() && v.initial_password?.trim() ? { initial_password: v.initial_password.trim() } : {}),
    });
    if (!ok) return { error: errorText(data?.error?.code, text) };
    if (data.invite_sent && data.user?.email) return { tempNote: fmt(c.invite_sent_note, { email: data.user.email }) };
    if (data.temp_password && data.user?.email) {
      return { tempNote: fmt(p.temp_password_note, { email: data.user.email, password: data.temp_password }) };
    }
    return {};
  }

  async function update(v: ProducerValues) {
    if (!editing) return {};
    // Vacio = se borra el dato (la API acepta null en NPN y telefono).
    const { ok, data } = await callApi(`/api/producers/${editing.id}`, "PATCH", {
      full_name: v.full_name.trim(),
      producer_type: v.producer_type,
      npn: v.npn?.trim() ? v.npn.trim() : null,
      phone: v.phone?.trim() ? v.phone.trim() : null,
    });
    if (!ok) return { error: errorText(data?.error?.code, text) };
    return {};
  }

  const dataFields = (
    <>
      <Form.Item name="full_name" label={p.full_name} rules={[{ required: true, whitespace: true, message: p.full_name }]}>
        <Input maxLength={160} />
      </Form.Item>
      <Form.Item name="producer_type" label={p.producer_type}>
        <Select
          options={[
            { value: "dependiente", label: text.producerType.dependiente },
            { value: "independiente", label: text.producerType.independiente },
          ]}
        />
      </Form.Item>
      <Form.Item name="npn" label={p.npn} extra={p.npn_hint}>
        <Input maxLength={10} />
      </Form.Item>
      <Form.Item name="phone" label={p.phone}>
        <Input placeholder="+13055551234" />
      </Form.Item>
    </>
  );

  return (
    <>
      <Tabla<ProducerRow>
        rowKey="id"
        titulo={p.list_title}
        toolbar={
          <Space wrap>
            <Input.Search allowClear placeholder={c.search} onChange={(e) => setQuery(e.target.value)} style={{ width: 240 }} />
            <Button icon={<Ico de={UploadIcon} />} onClick={() => setBulkOpen(true)}>
              {p.bulk_title}
            </Button>
            <Button type="primary" icon={<Ico de={Plus} />} onClick={() => setCreateOpen(true)}>
              {p.form_title}
            </Button>
          </Space>
        }
        columns={columns}
        dataSource={rows}
        pagination={rows.length > 20 ? { pageSize: 20 } : false}
        locale={{ emptyText: <VacioConMotivo sinTarjeta titulo={p.list_title} motivo={p.empty} /> }}
        tarjeta={{
          primario: (r) => r.full_name,
          nombre: (r) => r.full_name,
          secundario: (r) => (
            <>
              {text.producerType[r.producer_type]} · {emailCell(r)}
            </>
          ),
          estado: (r) => statusTag(r),
          datos: (r) => [
            { etiqueta: p.col_npn, valor: r.npn ?? "—" },
            { etiqueta: p.col_phone, valor: r.phone ?? "—" },
          ],
          acciones: (r) => actions(r),
        }}
      />

      <CreateModal<ProducerValues>
        open={createOpen}
        title={p.form_title}
        submitLabel={p.submit}
        submittingLabel={p.submitting}
        createdOk={p.created_ok}
        common={c}
        initialValues={{ producer_type: "dependiente" }}
        submit={create}
        onClose={(created) => {
          setCreateOpen(false);
          if (created) router.refresh();
        }}
      >
        {dataFields}
        <Form.Item name="email" label={p.email} extra={p.email_hint} rules={[{ type: "email" }]}>
          <Input type="email" autoComplete="off" />
        </Form.Item>
        <Form.Item name="initial_password" label={c.initial_password_label} extra={c.initial_password_hint}>
          <Input autoComplete="off" maxLength={200} />
        </Form.Item>
      </CreateModal>

      <CreateModal<ProducerValues>
        open={editing !== null}
        title={editing ? fill(c.edit_title, { name: editing.full_name }) : ""}
        submitLabel={c.save}
        submittingLabel={c.save}
        createdOk={c.saved_ok}
        common={c}
        initialValues={
          editing
            ? {
                full_name: editing.full_name,
                producer_type: editing.producer_type,
                npn: editing.npn ?? "",
                phone: editing.phone ?? "",
              }
            : undefined
        }
        submit={update}
        onClose={(saved) => {
          setEditing(null);
          if (saved) router.refresh();
        }}
      >
        {dataFields}
      </CreateModal>

      <BulkUploadModal<ProducerImportRow>
        open={bulkOpen}
        templateHref="/api/producers/template"
        uploadUrl="/api/producers/bulk"
        texts={{ ...p, title: p.bulk_title, hint: p.bulk_hint, close: c.close }}
        detail={(r) =>
          r.status === "created"
            ? r.temp_password && r.email
              ? fmt(p.temp_password_note, { email: r.email, password: r.temp_password })
              : r.full_name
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

      <CreateModal<{ email: string; initial_password?: string }>
        open={accessFor !== null}
        title={accessFor ? fill(p.access_title, { name: accessFor.full_name }) : ""}
        submitLabel={p.access_submit}
        submittingLabel={p.submitting}
        createdOk={p.access_created}
        common={c}
        submit={createAccess}
        onClose={(created) => {
          setAccessFor(null);
          if (created) router.refresh();
        }}
      >
        <Form.Item
          name="email"
          label={p.access_email}
          extra={p.access_hint}
          rules={[{ required: true, type: "email", message: p.access_email }]}
        >
          <Input type="email" autoComplete="off" />
        </Form.Item>
        <Form.Item name="initial_password" label={c.initial_password_label} extra={c.initial_password_hint}>
          <Input autoComplete="off" maxLength={200} />
        </Form.Item>
      </CreateModal>

      <ResetPasswordModal
        user={resetUser}
        common={c}
        errorText={(code) => errorText(code, text)}
        onClose={(changed) => {
          setResetUser(null);
          if (changed) router.refresh();
        }}
      />
    </>
  );
}
