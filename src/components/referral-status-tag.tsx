import { Tag } from "antd";

// Color del estado de un referido, igual en todas las pantallas (antd Tag del tema Claro One).
const COLORS: Record<string, string> = {
  nuevo: "default",
  asignado: "blue",
  contactado: "cyan",
  sin_contacto: "warning",
  inscrito: "success",
  no_inscrito: "error",
};

export function ReferralStatusTag({ status, label }: { status: string; label: string }) {
  return (
    <Tag color={COLORS[status] ?? "default"} style={{ marginInlineEnd: 0, whiteSpace: "nowrap" }}>
      {label}
    </Tag>
  );
}
