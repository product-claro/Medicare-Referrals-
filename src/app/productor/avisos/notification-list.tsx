"use client";

import { Tag } from "antd";
import { Bell } from "lucide-react";
import { FilaEnTarjeta, Ico, ListaEnTarjeta, Pila, TINTA, TIPO, VacioConMotivo } from "@arc2-0/claro-one-kit";
import { NavButton } from "../nav-button";

export interface NotificationItem {
  id: string;
  text: string;
  createdIso: string;
  createdText: string;
  unread: boolean;
  referralHref: string | null;
}

export function NotificationList({
  items,
  text,
}: {
  items: NotificationItem[];
  text: { title: string; empty: string; new: string; open_referral: string };
}) {
  return (
    <div style={{ maxWidth: 880 }}>
      <Pila gap="md">
        <h1 style={{ ...TIPO.headingL, color: TINTA.primario, margin: 0 }}>{text.title}</h1>
        {items.length === 0 ? (
          <VacioConMotivo titulo={text.title} motivo={text.empty} />
        ) : (
          <ListaEnTarjeta etiqueta={text.title}>
            {items.map((it) => (
              <FilaEnTarjeta
                key={it.id}
                // Los no leidos se resaltan y ademas lo dicen con texto ("Nuevo"), no solo con color.
                tono={it.unread ? "atencion" : undefined}
                inicio={<Ico de={Bell} />}
                primario={
                  <>
                    {it.unread && (
                      <Tag color="error" style={{ marginInlineEnd: 8 }}>
                        {text.new}
                      </Tag>
                    )}
                    {it.text}
                  </>
                }
                hora={{ iso: it.createdIso, texto: it.createdText }}
                accion={
                  it.referralHref ? (
                    <NavButton type="link" href={it.referralHref} style={{ minHeight: 44 }}>
                      {text.open_referral}
                    </NavButton>
                  ) : undefined
                }
              />
            ))}
          </ListaEnTarjeta>
        )}
      </Pila>
    </div>
  );
}
