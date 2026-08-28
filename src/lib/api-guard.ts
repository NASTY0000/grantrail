import { NextResponse } from "next/server";
import { authenticateApiKey } from "./api-keys";
import type { ApiKey } from "@prisma/client";

export async function requireApiKey(req: Request): Promise<
  { key: ApiKey } | { response: NextResponse }
> {
  const header =
    req.headers.get("authorization") ?? req.headers.get("x-api-key");
  const key = await authenticateApiKey(header);
  if (!key) {
    return {
      response: NextResponse.json(
        { error: "Invalid or missing API key" },
        { status: 401 },
      ),
    };
  }
  return { key };
}

export function apiError(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}
