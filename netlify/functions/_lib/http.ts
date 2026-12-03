export function jsonOk(data: unknown, status = 200): Response {
  return Response.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store",
    },
  });
}

export function jsonError(message: string, status = 400, extra?: Record<string, unknown>): Response {
  return Response.json(
    {
      error: message,
      status,
      ...(extra ?? {}),
    },
    { status }
  );
}

export async function parseJsonBody<T = Record<string, unknown>>(req: Request): Promise<T | null> {
  try {
    return (await req.json()) as T;
  } catch {
    return null;
  }
}

export function requireFields(body: Record<string, unknown>, fields: string[]): string | null {
  for (const f of fields) {
    const val = body[f];
    if (val === undefined || val === null || (typeof val === "string" && val.trim() === "")) {
      return `Missing required field: ${f}`;
    }
  }
  return null;
}

export function toNumber(val: unknown, fallback = 0): number {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}
