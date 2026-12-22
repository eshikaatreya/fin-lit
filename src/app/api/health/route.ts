import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

// Secret-free uptime health endpoint (Audit Check H14)
export async function GET() {
  return NextResponse.json(
    {
      status: "ok",
      service: "fin-lit",
      timestamp: new Date().toISOString(),
    },
    {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    }
  );
}
