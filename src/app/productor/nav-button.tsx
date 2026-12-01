"use client";

import type { MouseEvent } from "react";
import { useRouter } from "next/navigation";
import { Button, type ButtonProps } from "antd";

// antd Button que navega dentro de la app: es un <a href> real (abrir en otra pestana sigue
// funcionando) y el clic simple usa el router de Next en lugar de recargar la pagina.
export function NavButton({ href, ...props }: Omit<ButtonProps, "href" | "onClick"> & { href: string }) {
  const router = useRouter();
  const onClick = (e: MouseEvent<HTMLElement>) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    router.push(href);
  };
  return <Button {...props} href={href} onClick={onClick} />;
}
