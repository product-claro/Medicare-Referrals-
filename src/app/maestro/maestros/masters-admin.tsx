"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { App, Button, Checkbox, Form, Input, Space, Tag } from "antd";
import type { ColumnsType } from "antd/es/table";
import { Plus } from "lucide-react";
import { Ico, Tabla, VacioConMotivo } from "@arc2-0/claro-one-kit";
import { CreateModal, ResetPasswordModal, callApi, useToggleActive } from "@/components/admin/admin-actions";
import { fmt, type MasterRow, type UiText } from "../types";

interface Props {
  initial: MasterRow[];
  text: UiText;
}

interface CreateValues {
  full_name: string;
  email: string;
  super_admin?: boolean;
  initial_password?: string;
}

function errorText(code: string | undefined, text: UiText): string {
  if (!code) return text.errors.internal_error ?? "Error";
  return text.errors[code] ?? text.errors.internal_error ?? code;
}

export function MastersAdmin({ initial, text }: Props) {
  const router = useRouter();
  const { message } = App.useApp();
  const m = text.m.masters;
  const common = text.common;
  const toggle = useToggleActive(common);

  const [query, setQuery] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [resetUser, setResetUser] = useState<{ id: string; name: string } | null>(null);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? initial.filter((r) => [r.full_name, r.email].some((v) => v.toLowerCase().includes(q))) : initial;
  }, [initial, query]);

  async function patchUser(row: MasterRow, body: Record<string, unknown>): Promise<boolean> {
    const { ok, data } = await callApi(`/api/users/${row.id}`, "PATCH", body);
    if (!ok) {
      message.error(errorText(data?.error?.code, text));
      return false;
    }
    router.refresh();
    return true;
  }

  const roleTag = (row: MasterRow) => (
    <Tag color={row.super_admin ? "blue" : "default"}>{row.super_admin ? m.role_super_admin : m.role_normal}</Tag>
  );
  const statusTag = (row: MasterRow) => (
    <Tag color={row.active ? "success" : "default"}>{row.active ? m.active : m.inactive}</Tag>
  );

  const actions = (row: MasterRow) => (
    <Space wrap size="small">
      <Button size="small" onClick={() => void patchUser(row, { super_admin: !row.super_admin })}>
        {row.super_admin ? m.remove_super_admin : m.make_super_admin}
      </Button>
      <Button size="small" onClick={() => setResetUser({ id: row.id, name: row.full_name })}>
        {common.reset_password}
      </Button>
      <Button
        size="small"
        danger={row.active}
        onClick={() =>
          toggle({
            name: row.full_name,
            active: row.active,
            consequence: common.confirm_deactivate_user,
            run: () => patchUser(row, { active: !row.active }),
          })
        }
      >
        {row.active ? m.deactivate : m.activate}
      </Button>
    </Space>
  );

  const columns: ColumnsType<MasterRow> = [
    { title: m.col_name, dataIndex: "full_name", key: "name", sorter: (a, b) => a.full_name.localeCompare(b.full_name) },
    { title: m.col_email, dataIndex: "email", key: "email" },
    { title: m.col_role, key: "role", render: (_, r) => roleTag(r) },
    { title: m.col_status, key: "status", render: (_, r) => statusTag(r) },
    { title: m.col_actions, key: "actions", width: 300, render: (_, r) => actions(r) },
  ];

  async function create(v: CreateValues) {
    const { ok, data } = await callApi("/api/masters", "POST", {
      full_name: v.full_name.trim(),
      email: v.email.trim(),
      super_admin: Boolean(v.super_admin),
      ...(v.initial_password?.trim() ? { initial_password: v.initial_password.trim() } : {}),
    });
    if (!ok) return { error: errorText(data?.error?.code, text) };
    if (data.invite_sent) {
      return { tempNote: fmt(text.common.invite_sent_note, { email: data.email }) };
    }
    if (data.temp_password) {
      return { tempNote: fmt(m.temp_password_note, { email: data.email, password: data.temp_password }) };
    }
    return {};
  }

  return (
    <>
      <Tabla<MasterRow>
        rowKey="id"
        titulo={m.list_title}
        toolbar={
          <Space wrap>
            <Input.Search allowClear placeholder={common.search} onChange={(e) => setQuery(e.target.value)} style={{ width: 240 }} />
            <Button type="primary" icon={<Ico de={Plus} />} onClick={() => setCreateOpen(true)}>
              {m.form_title}
            </Button>
          </Space>
        }
        columns={columns}
        dataSource={rows}
        pagination={false}
        locale={{ emptyText: <VacioConMotivo sinTarjeta titulo={m.list_title} motivo={m.empty} /> }}
        tarjeta={{
          primario: (r) => r.full_name,
          nombre: (r) => r.full_name,
          secundario: (r) => r.email,
          estado: (r) => (
            <Space size={4}>
              {roleTag(r)}
              {statusTag(r)}
            </Space>
          ),
          acciones: (r) => actions(r),
        }}
      />

      <CreateModal<CreateValues>
        open={createOpen}
        title={m.form_title}
        submitLabel={m.submit}
        submittingLabel={m.submitting}
        createdOk={m.created_ok}
        common={common}
        initialValues={{ super_admin: false }}
        submit={create}
        onClose={(created) => {
          setCreateOpen(false);
          if (created) router.refresh();
        }}
      >
        <Form.Item name="full_name" label={m.full_name} rules={[{ required: true, whitespace: true, message: m.full_name }]}>
          <Input maxLength={160} />
        </Form.Item>
        <Form.Item name="email" label={m.email} rules={[{ required: true, type: "email", message: m.email }]}>
          <Input type="email" autoComplete="off" />
        </Form.Item>
        <Form.Item name="super_admin" valuePropName="checked" extra={m.super_admin_hint}>
          <Checkbox>{m.super_admin_label}</Checkbox>
        </Form.Item>
        <Form.Item name="initial_password" label={common.initial_password_label} extra={common.initial_password_hint}>
          <Input autoComplete="off" maxLength={200} />
        </Form.Item>
      </CreateModal>

      <ResetPasswordModal
        user={resetUser}
        common={common}
        errorText={(code) => errorText(code, text)}
        onClose={(changed) => {
          setResetUser(null);
          if (changed) router.refresh();
        }}
      />
    </>
  );
}
