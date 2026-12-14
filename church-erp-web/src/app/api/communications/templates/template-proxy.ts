import { NextResponse } from "next/server.js";
import { normalizeAuthResponse } from "@/features/auth/auth-response";
import { AUTH_SESSION_COOKIE_NAME, buildSessionCookieOptions, readSessionTokenFromCookieValue } from "@/features/auth/session";
import { normalizeCommunicationTemplateResponse } from "@/features/communications/communication-template";
import { callLaravel } from "@/lib/api/client";

const fields = ["name", "short_description", "body_template", "category"] as const;
const categories = ["visitor_follow_up", "member_update", "weekly_notice", "event_reminder", "other"];

export async function proxyTemplate(request: Request, key?: string): Promise<Response> {
  const url = new URL(request.url);
  if (url.search || (key !== undefined && !/^[a-z0-9_:-]{1,80}$/.test(key))) {
    return NextResponse.json({ message: "Dados do modelo invalidos." }, { status: 422 });
  }
  if (request.method !== "GET") {
    const origin = request.headers.get("origin");
    const host = request.headers.get("host") ?? url.host;
    const protocol = request.headers.get("x-forwarded-proto") ?? url.protocol.slice(0, -1);
    try {
      const originUrl = new URL(origin ?? "");
      if (originUrl.host !== host || originUrl.protocol !== `${protocol}:`) throw new Error();
    } catch {
      return NextResponse.json({ message: "Acesso negado para esta area." }, { status: 403 });
    }
  }
  const cookie = request.headers.get("cookie")?.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${AUTH_SESSION_COOKIE_NAME}=`));
  const token = readSessionTokenFromCookieValue(cookie?.slice(AUTH_SESSION_COOKIE_NAME.length + 1));
  if (!token) return NextResponse.json({ message: "Sessao invalida. Entre novamente." }, { status: 401 });

  let payload: Record<string, unknown> | undefined;
  if (request.method !== "GET") {
    try {
      if (!request.headers.get("content-type")?.toLowerCase().includes("application/json")) throw new Error();
      const body: unknown = await request.json();
      if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error();
      const record = body as Record<string, unknown>;
      if (Object.keys(record).length !== fields.length || fields.some((field) => typeof record[field] !== "string") || Object.keys(record).some((field) => !fields.includes(field as typeof fields[number]))) throw new Error();
      if (!(record.name as string).trim() || (record.name as string).length > 120 || !(record.short_description as string).trim() || (record.short_description as string).length > 240 || !(record.body_template as string).trim() || Array.from(record.body_template as string).length > 4000 || !categories.includes(record.category as string)) throw new Error();
      payload = Object.fromEntries(fields.map((field) => [field, record[field]]));
    } catch {
      return NextResponse.json({ message: "Revise os dados do modelo." }, { status: 422 });
    }
  }
  try {
    const response = await callLaravel(`/api/v1/communications/templates${key ? `/${encodeURIComponent(key)}` : ""}`, {
      method: request.method,
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      ...(payload ? { body: JSON.stringify(payload) } : {}),
    });
    const { body, status } = await normalizeAuthResponse(response);
    const data = body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>).data : null;
    const normalized = normalizeCommunicationTemplateResponse({ data: [data] });
    const templateBody = data && typeof data === "object" ? (data as Record<string, unknown>).body_template : null;
    const valid = response.ok && normalized && typeof templateBody === "string";
    const safeStatus = response.ok && !valid ? 500 : status;
    const message = status === 401 ? "Sessao invalida. Entre novamente." : status === 403 ? "Acesso negado para esta area." : status === 404 ? "Modelo nao encontrado." : status === 422 ? "Revise os dados do modelo." : "Nao foi possivel salvar ou carregar o modelo agora.";
    const result = NextResponse.json(valid ? { data: { ...normalized.data[0], body_template: templateBody } } : { message }, { status: safeStatus });
    if (status === 401) result.cookies.set(AUTH_SESSION_COOKIE_NAME, "", { ...buildSessionCookieOptions(), maxAge: 0 });
    return result;
  } catch {
    return NextResponse.json({ message: "Nao foi possivel salvar ou carregar o modelo agora." }, { status: 500 });
  }
}
