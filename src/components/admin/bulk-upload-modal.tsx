"use client";

import { useState } from "react";
import { Alert, Button, Input, Modal, Space, Table, Tag, Upload } from "antd";
import type { UploadFile } from "antd/es/upload/interface";
import { Download, Upload as UploadIcon } from "lucide-react";
import { Ico } from "@arc2-0/claro-one-kit";
import { fill } from "./admin-actions";

export interface BulkRow {
  row: number;
  status: "created" | "error";
}

export interface BulkTexts {
  title: string;
  hint: string;
  download_template: string;
  upload_label: string;
  upload_button: string;
  uploading: string;
  results_title: string;
  col_row: string;
  col_result: string;
  col_detail: string;
  status_created: string;
  status_error: string;
  summary: string;
  no_file: string;
  close: string;
}

/** Popup de carga masiva por Excel: descargar plantilla, elegir .xlsx, subir y ver el resultado por fila. */
export function BulkUploadModal<R extends BulkRow>({
  open,
  texts,
  templateHref,
  uploadUrl,
  detail,
  errorText,
  onClose,
  extraField,
}: {
  open: boolean;
  texts: BulkTexts;
  templateHref: string;
  uploadUrl: string;
  detail: (row: R) => React.ReactNode;
  errorText: (code: string | undefined) => string;
  onClose: (changed: boolean) => void;
  /** Campo de texto obligatorio que viaja junto al archivo (p. ej. el nombre del evento). */
  extraField?: { name: string; label: string; placeholder?: string; requiredText: string; minLength?: number; fixedValue?: string };
}) {
  const [extraInput, setExtra] = useState("");
  // Con fixedValue el dato ya se eligio antes (p. ej. el evento): no se pide de nuevo.
  const extra = extraField?.fixedValue ?? extraInput;
  const [files, setFiles] = useState<UploadFile[]>([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<R[] | null>(null);
  const [summary, setSummary] = useState<string | null>(null);

  function close() {
    const changed = results !== null;
    setFiles([]);
    setExtra("");
    setError(null);
    setResults(null);
    setSummary(null);
    onClose(changed);
  }

  async function submit() {
    const file = files[0]?.originFileObj;
    if (!file) {
      setError(texts.no_file);
      return;
    }
    if (extraField && extra.trim().length < (extraField.minLength ?? 1)) {
      setError(extraField.requiredText);
      return;
    }
    setUploading(true);
    setError(null);
    try {
      const body = new FormData();
      body.append("file", file);
      if (extraField) body.append(extraField.name, extra.trim());
      const res = await fetch(uploadUrl, { method: "POST", body });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(errorText(data?.error?.code));
        return;
      }
      setResults(data.items as R[]);
      setSummary(fill(texts.summary, { created: data.created, errors: data.errors, total: data.total }));
      setFiles([]);
    } catch {
      setError(errorText(undefined));
    } finally {
      setUploading(false);
    }
  }

  return (
    <Modal
      open={open}
      title={texts.title}
      onCancel={close}
      width={720}
      destroyOnHidden
      footer={
        <Space>
          <Button onClick={close}>{texts.close}</Button>
          <Button type="primary" loading={uploading} disabled={files.length === 0} onClick={submit}>
            {uploading ? texts.uploading : texts.upload_button}
          </Button>
        </Space>
      }
    >
      <Space orientation="vertical" size="middle" style={{ width: "100%" }}>
        <p style={{ margin: 0 }}>{texts.hint}</p>
        {extraField && extraField.fixedValue === undefined && (
          <label style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <span style={{ fontWeight: 500 }}>{extraField.label}</span>
            <Input
              name={extraField.name}
              value={extraInput}
              placeholder={extraField.placeholder}
              maxLength={120}
              onChange={(e) => setExtra(e.target.value)}
            />
          </label>
        )}
        <Space wrap>
          <Button href={templateHref} icon={<Ico de={Download} />}>
            {texts.download_template}
          </Button>
          <Upload
            accept=".xlsx"
            maxCount={1}
            fileList={files}
            beforeUpload={() => false}
            onChange={({ fileList }) => setFiles(fileList.slice(-1))}
          >
            <Button icon={<Ico de={UploadIcon} />}>{texts.upload_label}</Button>
          </Upload>
        </Space>
        {error && <Alert type="error" showIcon title={error} />}
        {results && (
          <>
            {summary && <Alert type="info" showIcon title={texts.results_title} description={summary} />}
            <Table<R>
              size="small"
              rowKey="row"
              pagination={false}
              dataSource={results}
              columns={[
                { title: texts.col_row, dataIndex: "row", width: 70 },
                {
                  title: texts.col_result,
                  key: "status",
                  width: 110,
                  render: (_, r) => (
                    <Tag color={r.status === "created" ? "success" : "warning"}>
                      {r.status === "created" ? texts.status_created : texts.status_error}
                    </Tag>
                  ),
                },
                { title: texts.col_detail, key: "detail", render: (_, r) => detail(r) },
              ]}
            />
          </>
        )}
      </Space>
    </Modal>
  );
}
