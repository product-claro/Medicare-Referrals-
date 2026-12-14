"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "antd";
import { Upload as UploadIcon } from "lucide-react";
import { Ico } from "@arc2-0/claro-one-kit";
import { BulkUploadModal, type BulkTexts } from "@/components/admin/bulk-upload-modal";
import { fill } from "@/components/admin/admin-actions";

interface Row {
  row: number;
  status: "created" | "error";
  ref_code?: string;
  name?: string;
  error_code?: string;
  error_fields?: Record<string, string>;
}

type Texts = BulkTexts & {
  open: string;
  event_label: string;
  event_placeholder: string;
  event_required: string;
  created_note: string;
  fields_note: string;
};

// Prospectos de un evento de la clinica: nombre del evento + hoja de registro en Excel.
export function EventUpload({ texts, errors }: { texts: Texts; errors: Record<string, string> }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const errorText = (code?: string) => (code ? (errors[code] ?? errors.internal_error ?? code) : (errors.internal_error ?? "Error"));
  return (
    <>
      <Button icon={<Ico de={UploadIcon} />} onClick={() => setOpen(true)}>
        {texts.open}
      </Button>
      <BulkUploadModal<Row>
        open={open}
        texts={texts}
        templateHref="/api/referrals/template"
        uploadUrl="/api/referrals/bulk"
        extraField={{
          name: "event_name",
          label: texts.event_label,
          placeholder: texts.event_placeholder,
          requiredText: texts.event_required,
          minLength: 2,
        }}
        errorText={errorText}
        detail={(r) =>
          r.status === "created"
            ? fill(texts.created_note, { ref_code: r.ref_code ?? "", name: r.name ?? "" })
            : r.error_fields && r.error_code !== "mbi_not_allowed"
              ? fill(texts.fields_note, { fields: Object.keys(r.error_fields).join(", ") })
              : errorText(r.error_code)
        }
        onClose={(changed) => {
          setOpen(false);
          if (changed) router.refresh();
        }}
      />
    </>
  );
}
