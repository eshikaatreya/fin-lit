import { NextResponse } from "next/server";

export const dynamic = "force-static";

export async function GET() {
  const expires = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString();
  const body = [
    "Contact: mailto:security@finlit.in",
    `Expires: ${expires}`,
    "Preferred-Languages: en",
    "Policy: https://fin-lit-three.vercel.app/privacy",
    "",
  ].join("\n");

  return new NextResponse(body, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=86400",
    },
  });
}
