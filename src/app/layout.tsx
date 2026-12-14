import type { Metadata, Viewport } from "next";
import { AntdRegistry } from "@ant-design/nextjs-registry";
import "@arc2-0/claro-one-kit/tokens.css";
import "./globals.css";
import { AntdProvider } from "@/components/antd-provider";
import { DevRoleSwitcher } from "@/components/dev-role-switcher";
import { devRoleSwitcherEnabled } from "@/lib/dev/role-switcher";
import { getLocale } from "@/i18n/server";

export const metadata: Metadata = {
  title: "Medicare Channel Development",
  description: "Referidos de clínicas para Medicare - Claro Insurance",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

// Idioma: cookie lang -> Accept-Language -> es (sin sesion aqui; las paginas de cada rol
// resuelven ademas users.locale para sus textos).
export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  return (
    <html lang={locale}>
      <body>
        <AntdRegistry>
          <AntdProvider locale={locale}>{children}</AntdProvider>
        </AntdRegistry>
        {devRoleSwitcherEnabled() && <DevRoleSwitcher />}
      </body>
    </html>
  );
}
