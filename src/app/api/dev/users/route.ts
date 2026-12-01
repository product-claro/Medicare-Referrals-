import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { handleError } from "@/lib/errors";
import { devRoleSwitcherEnabled } from "@/lib/dev/role-switcher";

export const dynamic = "force-dynamic";

// Solo desarrollo: lista los usuarios activos para el selector de rol. 404 si esta desactivado.
export async function GET() {
  if (!devRoleSwitcherEnabled()) return new NextResponse(null, { status: 404 });
  try {
    const users = await prisma.user.findMany({
      where: { active: true },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        superAdmin: true,
        clinicAdmin: true,
        clinic: { select: { name: true } },
      },
      orderBy: [{ role: "asc" }, { email: "asc" }],
    });
    return NextResponse.json(
      {
        users: users.map((u) => ({
          id: u.id,
          email: u.email,
          fullName: u.fullName,
          role: u.role,
          superAdmin: u.superAdmin,
          clinicAdmin: u.clinicAdmin,
          clinicName: u.clinic?.name ?? null,
        })),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    return handleError(e);
  }
}
