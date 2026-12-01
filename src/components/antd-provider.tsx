"use client";

import { App, ConfigProvider } from "antd";
import esES from "antd/locale/es_ES";
import enUS from "antd/locale/en_US";
import dayjs from "dayjs";
import "dayjs/locale/es";
import { TEMA_CLARO_ONE } from "@arc2-0/claro-one-kit";

// Tema de Claro One + idioma de antd (calendarios, paginador, textos por defecto) y de dayjs.
export function AntdProvider({ locale, children }: { locale: "es" | "en"; children: React.ReactNode }) {
  dayjs.locale(locale);
  return (
    <ConfigProvider theme={TEMA_CLARO_ONE} locale={locale === "en" ? enUS : esES}>
      <App>{children}</App>
    </ConfigProvider>
  );
}
