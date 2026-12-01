"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { App, Button, Checkbox, Form, Input, Space, Tag } from "antd";
import type { ColumnsType } from "antd/es/table";
import { Plus } from "lucide-react";
import { Ico, Tabla, VacioConMotivo } from "@arc2-0/claro-one-kit";
import { CreateModal, ResetPasswordModal, callApi, useToggleActive } from "@/components/admin/admin-actions";
import { fmt, type ClinicUserRow, type UiText } from "../../types";

interface Props {
  clinicId: string;
  initial: ClinicUserRow[];
  text: UiText;
}

interface CreateValues {
  full_name: string;
  email: string;
  clinic_admin?: boolean;
  initial_password?: string;
}

function errorText(code: string | undefined, text: UiText): string {
  if (!code) return text.errors.internal_error ?? "Error";
  return text.errors[code] ?? text.errors.internal_error ?? code;
}

export function ClinicUsersAdmin({ clinicId, initial, text }: Props) {
  const router = useRouter();
  const { message } = App.useApp();
  const c = text.m.clinics;
  const common = text.common;
  const toggle = useToggleActive(common);

  const [createOpen, setCreateOpen] = useState(false);
  const [resetUser, setResetUser] = useState<{ id: string; name: string } | null>(null);

  async function patchUser(row: ClinicUserRow, body: Record<string, unknown>): Promise<boolean> {
    const { ok, data } = await callApi(`/api/users/${row.id}`, "PATCH", body);
    if (!ok) {
      message.error(errorText(data?.error?.code, text));
      return false;
    }
    router.refresh();
    return true;
  }

  const roleTag = (row: ClinicUserRow) => (
    <Tag color={row.clinic_admin ? "blue" : "default"}>{row.clinic_admin ? c.role_admin : c.role_staff}</Tag>
  );
  const statusTag = (row: ClinicUserRow) => (
    <Tag color={row.active ? "success" : "default"}>{row.active ? c.active : c.inactive}</Tag>
  );

  const actions = (row: ClinicUserRow) => (
    <Space wrap size="small">
      <Button size="small" onClick={() => void patchUser(row, { clinic_admin: !row.clinic_admin })}>
        {row.clinic_admin ? c.remove_admin : c.make_admin}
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
        {row.active ? c.deactivate : c.activate}
      </Button>
    </Space>
  );

  const columns: ColumnsType<ClinicUserRow> = [
    { title: c.user_col_name, dataIndex: "full_name", key: "name" },
    { title: c.user_col_email, dataIndex: "email", key: "email" },
    { title: c.user_col_role, key: "role", render: (_, r) => roleTag(r) },
    { title: c.user_col_status, key: "status", render: (_, r) => statusTag(r) },
    { title: c.user_col_actions, key: "actions", width: 300, render: (_, r) => actions(r) },
  ];

  async function create(v: CreateValues) {
    const { ok, data } = await callApi(`/api/clinics/${clinicId}/users`, "POST", {
      full_name: v.full_name.trim(),
      email: v.email.trim(),
      clinic_admin: Boolean(v.clinic_admin),
      ...(v.initial_password?.trim() ? { initial_password: v.initial_password.trim() } : {}),
    });
    if (!ok) return { error: errorText(data?.error?.code, text) };
    if (data.invite_sent) {
      return { tempNote: fmt(common.invite_sent_note, { email: data.email }) };
    }
    if (data.temp_password) {
      return { tempNote: fmt(c.temp_password_note, { email: data.email, password: data.temp_password }) };
    }
    return {};
  }

  return (
    <>
      <Tabla<ClinicUserRow>
        rowKey="id"
        titulo={c.users_title}
        toolbar={
          <Button type="primary" icon={<Ico de={Plus} />} onClick={() => setCreateOpen(true)}>
            {c.add_user_title}
          </Button>
        }
        columns={columns}
        dataSource={initial}
        pagination={false}
        locale={{ emptyText: <VacioConMotivo sinTarjeta titulo={c.users_title} motivo={c.users_empty} /> }}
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
        title={c.add_user_title}
        submitLabel={c.user_submit}
        submittingLabel={c.user_submitting}
        createdOk={c.user_created_ok}
        common={common}
        initialValues={{ clinic_admin: false }}
        submit={create}
        onClose={(created) => {
          setCreateOpen(false);
          if (created) router.refresh();
        }}
      >
        <Form.Item name="full_name" label={c.user_full_name} rules={[{ required: true, whitespace: true, message: c.user_full_name }]}>
          <Input maxLength={160} />
        </Form.Item>
        <Form.Item name="email" label={c.user_email} rules={[{ required: true, type: "email", message: c.user_email }]}>
          <Input type="email" autoComplete="off" />
        </Form.Item>
        <Form.Item name="clinic_admin" valuePropName="checked" extra={c.user_clinic_admin_hint}>
          <Checkbox>{c.user_clinic_admin_label}</Checkbox>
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
