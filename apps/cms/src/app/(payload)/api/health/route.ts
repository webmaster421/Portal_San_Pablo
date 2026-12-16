import configPromise from "@payload-config";
import { getPayload } from "payload";
import { NextResponse } from "next/server";

/**
 * Health/readiness check del CMS.
 * Verifica que Payload esté inicializado y pueda atender solicitudes.
 * No expone información sensible.
 */
export async function GET() {
  try {
    await getPayload({ config: configPromise });
    return NextResponse.json(
      {
        status: "ok",
        checks: { payload: { status: "up" } },
      },
      { status: 200 },
    );
  } catch {
    return NextResponse.json(
      {
        status: "error",
        checks: { payload: { status: "down" } },
      },
      { status: 503 },
    );
  }
}
