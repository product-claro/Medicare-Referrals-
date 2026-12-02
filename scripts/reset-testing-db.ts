// Reinicia la base del AMBIENTE DE PRUEBAS (medicarereferrals-testing.vercel.app): borra todos los datos y
// vuelve a cargar los de ejemplo (prisma/seed.ts). Nunca toca la base de produccion:
//
//  1. Solo usa TESTING_DATABASE_URL / TESTING_DIRECT_URL (nunca DATABASE_URL). Van en .env.testing, que no
//     se versiona.
//  2. La base tiene que estar marcada como de pruebas (tabla testing_environment). La marca se pone una sola
//     vez, a conciencia, con --marcar-como-pruebas. Produccion nunca la tiene, asi que ahi el script se niega.
//
// Uso:
//   npm run db:reset-testing -- --marcar-como-pruebas   (solo la primera vez, sobre la base nueva)
//   npm run db:reset-testing                            (cada vez que quieras empezar de cero)
import { execFileSync } from "node:child_process";
import { config } from "dotenv";
import { PrismaClient } from "@prisma/client";

config({ path: ".env.testing" });

const url = process.env.TESTING_DATABASE_URL;
const directUrl = process.env.TESTING_DIRECT_URL;
const mark = process.argv.includes("--marcar-como-pruebas");

function host(u: string): string {
  try {
    return new URL(u).host;
  } catch {
    return "(URL invalida)";
  }
}

async function main() {
  if (!url || !directUrl) {
    throw new Error("Define TESTING_DATABASE_URL y TESTING_DIRECT_URL en .env.testing (las de la base de pruebas).");
  }
  if (url === process.env.DATABASE_URL || directUrl === process.env.DIRECT_URL) {
    throw new Error("TESTING_DATABASE_URL no puede ser la misma base que DATABASE_URL.");
  }
  console.log(`Base de pruebas: ${host(directUrl)}`);

  // 1. Estructura al dia (mismas migraciones que produccion).
  const env = { ...process.env, DATABASE_URL: url, DIRECT_URL: directUrl, NODE_ENV: "development" as const };
  execFileSync("npx", ["prisma", "migrate", "deploy"], { stdio: "inherit", env });

  const db = new PrismaClient({ datasourceUrl: directUrl });
  try {
    if (mark) {
      await db.$executeRawUnsafe(
        "CREATE TABLE IF NOT EXISTS testing_environment (marked_at timestamptz NOT NULL DEFAULT now())",
      );
      await db.$executeRawUnsafe("INSERT INTO testing_environment DEFAULT VALUES");
      console.log("Base marcada como de pruebas.");
    }
    const rows = await db.$queryRawUnsafe<{ marked: boolean }[]>(
      "SELECT to_regclass('public.testing_environment') IS NOT NULL AS marked",
    );
    if (!rows[0]?.marked) {
      throw new Error(
        "Esta base no esta marcada como de pruebas, asi que no se borra nada. Si de verdad es la base de pruebas, " +
          "corre una vez: npm run db:reset-testing -- --marcar-como-pruebas",
      );
    }

    // 2. Borra todos los datos. TRUNCATE no dispara los triggers por fila que hacen inmutables la auditoria y
    //    los eventos; el catalogo close_reasons y el historial de migraciones se conservan.
    await db.$executeRawUnsafe(
      "TRUNCATE user_tokens, notifications, referral_events, audit_log, referrals, sessions, users, producers, clinics RESTART IDENTITY CASCADE",
    );
    console.log("Datos borrados.");
  } finally {
    await db.$disconnect();
  }

  // 3. Datos de ejemplo: maestro, 3 clinicas, 4 productores y ~20 referidos (contrasena: SEED_DEFAULT_PASSWORD).
  execFileSync("npx", ["tsx", "prisma/seed.ts"], { stdio: "inherit", env });
  console.log("Listo: la base de pruebas quedo con los datos de ejemplo.");
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
