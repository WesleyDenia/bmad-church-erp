import { NextResponse } from "next/server.js";
import { callLaravel } from "@/lib/api/client";
import { normalizeAuthResponse } from "@/features/auth/auth-response";
import type {
  FinancialEntriesErrorResponse,
  FinancialEntriesResponse,
  FinancialEntryErrorResponse,
  FinancialEntryPayload,
  FinancialEntryResponse,
} from "@/features/finance/financial-entry";
import {
  AUTH_SESSION_COOKIE_NAME,
  buildSessionCookieOptions,
  readSessionTokenFromCookieValue,
} from "@/features/auth/session";

function buildInvalidJsonResponse(): Response {
  return NextResponse.json(
    { message: "Envie um JSON valido." },
    { status: 400 },
  );
}

function readSessionToken(request: Request): string | null {
  return readSessionTokenFromCookieValue(
    request.headers.get("cookie")?.match(
      new RegExp(`${AUTH_SESSION_COOKIE_NAME}=([^;]+)`),
    )?.[1],
  );
}

function buildSafeBody(
  status: number,
  body: Record<string, unknown>,
): Record<string, unknown> {
  if (status === 401 || status === 403) {
    return {
      message:
        typeof body.message === "string"
          ? body.message
          : "Acesso negado para esta area.",
    };
  }

  if (status >= 500) {
    return {
      message: "Server error",
    };
  }

  return body;
}

export async function GET(request: Request): Promise<Response> {
  const token = readSessionToken(request);

  if (!token) {
    return NextResponse.json(
      { message: "Sessao invalida. Entre novamente." },
      { status: 401 },
    );
  }

  const response = await callLaravel(new URL(request.url).searchParams.get("all") === "1" ? "/api/v1/finance/entries?all=1" : "/api/v1/finance/entries", {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
  });

  const { body, status } = await normalizeAuthResponse(response);
  const nextResponse = NextResponse.json(
    response.ok
      ? (body as FinancialEntriesResponse)
      : (buildSafeBody(status, body) as FinancialEntriesErrorResponse),
    { status },
  );

  if (status === 401) {
    nextResponse.cookies.set(AUTH_SESSION_COOKIE_NAME, "", {
      ...buildSessionCookieOptions(),
      maxAge: 0,
    });
  }

  return nextResponse;
}

export async function POST(request: Request): Promise<Response> {
  const token = readSessionToken(request);

  if (!token) {
    return NextResponse.json(
      { message: "Sessao invalida. Entre novamente." },
      { status: 401 },
    );
  }

  let requestBody: Partial<FinancialEntryPayload>;

  try {
    requestBody = (await request.json()) as Partial<FinancialEntryPayload>;
  } catch {
    return buildInvalidJsonResponse();
  }

  const payload: FinancialEntryPayload = {
    entry_type: requestBody.entry_type as FinancialEntryPayload["entry_type"],
    amount: requestBody.amount ?? "",
    financial_category_id: Number(requestBody.financial_category_id),
    counterparty_id: Number(requestBody.counterparty_id),
    cost_center_name: requestBody.cost_center_name ?? "",
  };
  const response = await callLaravel("/api/v1/finance/entries", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const { body, status } = await normalizeAuthResponse(response);
  const nextResponse = NextResponse.json(
    response.ok
      ? (body as FinancialEntryResponse)
      : (buildSafeBody(status, body) as FinancialEntryErrorResponse),
    { status },
  );

  if (status === 401) {
    nextResponse.cookies.set(AUTH_SESSION_COOKIE_NAME, "", {
      ...buildSessionCookieOptions(),
      maxAge: 0,
    });
  }

  return nextResponse;
}
