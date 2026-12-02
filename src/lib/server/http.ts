import { NextRequest } from "next/server";
import { ZodError } from "zod";
import { DbNotConfiguredError } from "./db";

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Ctx = { params: Promise<any> };
type Handler = (req: NextRequest, ctx: Ctx) => Promise<Response | object | null | undefined>;

/** Wrap a route handler: JSON responses, consistent Arabic error messages. */
export function api(fn: Handler) {
  return async (req: NextRequest, ctx: Ctx): Promise<Response> => {
    try {
      const out = await fn(req, ctx);
      if (out instanceof Response) return out;
      return Response.json(out ?? { ok: true }, { headers: { "Cache-Control": "no-store" } });
    } catch (e) {
      if (e instanceof HttpError) return Response.json({ error: e.message }, { status: e.status });
      if (e instanceof ZodError) {
        const first = e.issues[0];
        return Response.json({ error: first?.message || "بيانات غير صالحة" }, { status: 400 });
      }
      if (e instanceof DbNotConfiguredError) {
        return Response.json(
          { error: "قاعدة البيانات غير مهيأة بعد. أضف قاعدة Postgres إلى المشروع في Vercel.", code: "db_not_configured" },
          { status: 503 },
        );
      }
      // Next.js uses thrown values internally (e.g. prerender bail-outs); rethrow those untouched.
      if (e && typeof e === "object" && "digest" in e) throw e;
      console.error("[api]", e);
      return Response.json({ error: "حدث خطأ غير متوقع. حاول مرة أخرى." }, { status: 500 });
    }
  };
}

export async function body<T = unknown>(req: NextRequest): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    throw new HttpError(400, "صيغة الطلب غير صالحة");
  }
}

export async function param(ctx: Ctx, key = "id"): Promise<string> {
  const p = await ctx.params;
  return String(p?.[key] ?? "");
}

export async function intParam(ctx: Ctx, key = "id"): Promise<number> {
  const n = Number(await param(ctx, key));
  if (!Number.isInteger(n) || n <= 0) throw new HttpError(404, "غير موجود");
  return n;
}
