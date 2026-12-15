import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import {
  buildAccessDeniedPath,
  canAccessAppArea,
  getAccessibleAppAreaLinks,
  getAppAreaLabel,
  getRouteAccessDecision,
} from "../src/features/app-shell/navigation-policy.js";
import { getSafeNextPath } from "../src/features/auth/navigation-runtime.js";
import { AUTH_SESSION_COOKIE_NAME } from "../src/features/auth/session-constants.ts";
import {
  GENERIC_ACCESS_ERROR_MESSAGE,
  normalizeAccessResponse,
} from "../src/features/auth/access-response-runtime.js";
import { normalizeInitialSetupResponse } from "../src/features/auth/initial-setup-response.js";
import {
  isLatestTermsRequest,
  parseOnboardingTerms,
} from "../src/features/auth/onboarding-terms.ts";
import {
  buildSessionCookieOptions,
  createInternalJwt,
  decodeJwtPayload,
  InternalJwtConfigurationError,
} from "../src/features/auth/session.ts";
import {
  buildInternalBffRequestHeaders,
  resolveInternalBffBaseUrl,
} from "../src/lib/api/internal-bff.ts";
import {
  emptyChurchUserGridFilters,
  filterAndSortChurchUsers,
  paginateChurchUsers,
} from "../src/features/church-users/user-grid.ts";

test("session cookie uses secure transport by default in production and permits explicit HTTP development", () => {
  const restoreEnv = setEnv({ NODE_ENV: "production", AUTH_COOKIE_SECURE: undefined });
  try {
    assert.equal(buildSessionCookieOptions().secure, true);
    process.env.AUTH_COOKIE_SECURE = "false";
    assert.equal(buildSessionCookieOptions().secure, false);
    process.env.AUTH_COOKIE_SECURE = "unexpected";
    assert.equal(buildSessionCookieOptions().secure, true);
  } finally {
    restoreEnv();
  }
});
import { parseSecretaryHomeCommunicationContext } from "../src/features/communications/message-draft.ts";

test("church user grid filters visible draft values, ignores accents, and sorts columns", () => {
  const users = [
    {
      membership_id: 1,
      user: { id: 1, name: "João Silva", email: "joao@igreja.org" },
      membership: { role: "treasurer", status: "active" },
      is_current_user: false,
    },
    {
      membership_id: 2,
      user: { id: 2, name: "Ana Souza", email: "ana@igreja.org" },
      membership: { role: "secretary", status: "inactive" },
      is_current_user: false,
    },
  ];
  const drafts = {
    2: { role: "leadership", status: "active" },
  };

  assert.deepEqual(
    filterAndSortChurchUsers(
      users,
      drafts,
      { ...emptyChurchUserGridFilters, name: "joao" },
      "name",
      "asc",
    ).map((user) => user.membership_id),
    [1],
  );
  assert.deepEqual(
    filterAndSortChurchUsers(
      users,
      drafts,
      { ...emptyChurchUserGridFilters, role: "lideranca", status: "ativo" },
      "role",
      "asc",
    ).map((user) => user.membership_id),
    [2],
  );
  assert.deepEqual(
    filterAndSortChurchUsers(
      users,
      drafts,
      emptyChurchUserGridFilters,
      "email",
      "desc",
    ).map((user) => user.membership_id),
    [1, 2],
  );
  assert.deepEqual(
    paginateChurchUsers(users, 2, 1).map((user) => user.membership_id),
    [2],
  );
});

function setEnv(overrides) {
  const previous = new Map();

  for (const [key, value] of Object.entries(overrides)) {
    previous.set(key, process.env[key]);

    if (value === undefined) {
      delete process.env[key];
      continue;
    }

    process.env[key] = value;
  }

  return () => {
    for (const [key, value] of previous.entries()) {
      if (value === undefined) {
        delete process.env[key];
        continue;
      }

      process.env[key] = value;
    }
  };
}

function createNextLikeRequest(pathname, sessionToken = null) {
  const url = new URL(pathname, "http://web.test");
  const headers = new Headers();

  if (sessionToken) {
    headers.set("cookie", `${AUTH_SESSION_COOKIE_NAME}=${sessionToken}`);
  }

  return {
    url: url.toString(),
    nextUrl: url,
    headers,
    cookies: {
      get(name) {
        if (name === AUTH_SESSION_COOKIE_NAME && sessionToken) {
          return { value: sessionToken };
        }

        return undefined;
      },
    },
  };
}

test("BFF env example exposes internal API variables", () => {
  const envExample = readFileSync(new URL("../.env.example", import.meta.url), "utf8");

  assert.match(envExample, /API_BASE_URL=/);
  assert.match(envExample, /BFF_INTERNAL_BASE_URL=/);
  assert.match(envExample, /INTERNAL_API_AUDIENCE=/);
  assert.match(envExample, /INTERNAL_API_ISSUER=/);
  assert.match(envExample, /INTERNAL_JWT_PRIVATE_KEY=/);
  assert.match(envExample, /secret manager/);
  assert.doesNotMatch(envExample, /BEGIN PRIVATE KEY/); // pragma: allowlist secret
});

test("internal BFF requests prefer a valid configured URL and preserve the session cookie", () => {
  assert.equal(
    resolveInternalBffBaseUrl("http://web-dev:3000/", "http://localhost:8080"),
    "http://web-dev:3000",
  );
  assert.equal(
    resolveInternalBffBaseUrl("", "http://localhost:8080"),
    "http://localhost:8080",
  );
  assert.equal(
    resolveInternalBffBaseUrl("not a URL", "http://localhost:8080"),
    "http://localhost:8080",
  );
  assert.deepEqual(buildInternalBffRequestHeaders("session-token"), {
    cookie: "session-token",
  });
  assert.equal(buildInternalBffRequestHeaders(""), undefined);
});

test("logout BFF clears the local session even when Laravel is unavailable", async () => {
  const originalFetch = globalThis.fetch;
  const restoreEnv = setEnv({
    API_BASE_URL: "http://api.test",
    INTERNAL_API_AUDIENCE: "church-erp-api",
    INTERNAL_API_ISSUER: "church-erp-web",
  });
  globalThis.fetch = async (url, init) => {
    assert.equal(url, "http://api.test/api/v1/auth/logout");
    assert.equal(init?.method, "POST");
    assert.equal(init?.headers.get("Authorization"), "Bearer runtime-token");
    throw new Error("Laravel unavailable");
  };

  try {
    const { POST } = await import("../src/app/api/auth/logout/route.ts");
    const response = await POST(
      new Request("http://web.test/api/auth/logout", {
        method: "POST",
        headers: {
          cookie: `${AUTH_SESSION_COOKIE_NAME}=runtime-token`,
        },
      }),
    );

    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
      message: "Sessao encerrada com sucesso.",
    });
    assert.match(response.headers.get("set-cookie") ?? "", /Max-Age=0/);
  } finally {
    globalThis.fetch = originalFetch;
    restoreEnv();
  }
});

test("onboarding terms BFF keeps the browser behind the Laravel boundary", async () => {
  const originalFetch = globalThis.fetch;
  const restoreEnv = setEnv({
    API_BASE_URL: "http://api.test",
    INTERNAL_API_AUDIENCE: "church-erp-api",
    INTERNAL_API_ISSUER: "church-erp-web",
  });
  globalThis.fetch = async (url, init) => {
    assert.equal(url, "http://api.test/api/v1/onboarding/terms");
    assert.equal(init?.headers.get("X-Internal-Audience"), "church-erp-api");
    assert.equal(init?.headers.get("X-Internal-Issuer"), "church-erp-web");

    return Response.json({
      data: {
        id: 1,
        version: 1,
        content: "Mocked terms",
        content_hash: "a".repeat(64),
      },
    });
  };

  try {
    const { GET } = await import("../src/app/api/onboarding/terms/route.ts");
    const response = await GET();

    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
      data: {
        id: 1,
        version: 1,
        content: "Mocked terms",
        content_hash: "a".repeat(64),
      },
    });
  } finally {
    globalThis.fetch = originalFetch;
    restoreEnv();
  }
});

test("onboarding terms reject invalid payloads and stale responses", () => {
  const validTerms = {
    data: {
      id: 2,
      version: 3,
      content: "Termos publicados",
      content_hash: "b".repeat(64),
    },
  };

  assert.deepEqual(parseOnboardingTerms(validTerms), validTerms.data);
  assert.equal(parseOnboardingTerms({ data: { ...validTerms.data, content: "" } }), null);
  assert.equal(parseOnboardingTerms({ data: { ...validTerms.data, id: "2" } }), null);
  assert.equal(parseOnboardingTerms({ data: { ...validTerms.data, content_hash: "invalid" } }), null);
  assert.equal(parseOnboardingTerms({}), null);
  assert.equal(isLatestTermsRequest(2, 2), true);
  assert.equal(isLatestTermsRequest(1, 2), false);
});

test("communications message drafts BFF route is registered behind Laravel boundary", () => {
  const routeSource = readFileSync(new URL("../src/app/api/communications/message-drafts/route.ts", import.meta.url), "utf8");
  const listSource = readFileSync(new URL("../src/components/operational/communication-template-list.tsx", import.meta.url), "utf8");
  const composerSource = readFileSync(new URL("../src/components/operational/communication-message-composer.tsx", import.meta.url), "utf8");
  const communicationPendingSource = readFileSync(new URL("../src/components/operational/communication-pending-block.tsx", import.meta.url), "utf8");
  const contractSource = readFileSync(new URL("../src/features/communications/message-draft.ts", import.meta.url), "utf8");
  const validDeepLink = new URLSearchParams("template_key=visitante_primeiro_contato&person_type=visitor&person_id=7&source=secretary_home");

  assert.equal(existsSync(new URL("../src/app/api/communications/message-drafts/route.ts", import.meta.url)), true);
  assert.match(routeSource, /export async function POST/);
  assert.doesNotMatch(routeSource, /export async function (GET|PUT|PATCH|DELETE)/);
  assert.match(routeSource, /callLaravel\("\/api\/v1\/communications\/message-drafts"/);
  assert.match(routeSource, /cache:\s*"no-store"/);
  assert.match(routeSource, /AUTH_SESSION_COOKIE_NAME/);
  assert.match(listSource, /useSearchParams/);
  assert.match(listSource, /parseSecretaryHomeCommunicationContext/);
  assert.match(composerSource, /fetch\("\/api\/communications\/message-drafts"/);
  assert.match(composerSource, /<Button type="button" onClick=\{\(\) => void prepareDraft\(\)\}/);
  assert.equal(composerSource.match(/void prepareDraft/g)?.length, 1);
  assert.match(communicationPendingSource, /<Link href=\{item\.href\}>/);
  assert.doesNotMatch([listSource, composerSource, communicationPendingSource].join("\n"), /api\/v1|API_BASE_URL|Authorization|Bearer/);
  assert.match(contractSource, /COMMUNICATION_MESSAGE_DRAFT_STATES/);
  assert.deepEqual(parseSecretaryHomeCommunicationContext(validDeepLink), {
    state: "communication_context_loaded",
    context: {
      template_key: "visitante_primeiro_contato",
      person_type: "visitor",
      person_id: 7,
      source: "secretary_home",
    },
  });
  assert.deepEqual(
    parseSecretaryHomeCommunicationContext(
      new URLSearchParams(validDeepLink.toString() + "&church_id=9"),
    ),
    {
      state: "communication_context_invalid",
      context: null,
    },
  );
});

test("internal session signing fails fast when the private key env is missing", () => {
  const restoreEnv = setEnv({
    INTERNAL_JWT_PRIVATE_KEY: "",
  });

  try {
    assert.throws(
      () =>
        createInternalJwt({
          user_id: 1,
          church_id: 1,
          roles: ["administrator"],
          session_id: "missing-key",
          permissions_version: 1,
          issuer: "church-erp-web",
          audience: "church-erp-api",
        }),
      (error) =>
        error instanceof InternalJwtConfigurationError &&
        error.message === "Missing required server env: INTERNAL_JWT_PRIVATE_KEY",
    );
  } finally {
    restoreEnv();
  }
});

test("internal session signing rejects malformed private keys with a controlled error", () => {
  const restoreEnv = setEnv({
    INTERNAL_JWT_PRIVATE_KEY: "invalid-key", // pragma: allowlist secret
  });

  try {
    assert.throws(
      () =>
        createInternalJwt({
          user_id: 1,
          church_id: 1,
          roles: ["administrator"],
          session_id: "invalid-key",
          permissions_version: 1,
          issuer: "church-erp-web",
          audience: "church-erp-api",
        }),
      (error) =>
        error instanceof InternalJwtConfigurationError &&
        error.message ===
          "INTERNAL_JWT_PRIVATE_KEY must be a valid PEM-encoded private key",
    );
  } finally {
    restoreEnv();
  }
});

test("internal session signing accepts multiline PEM keys and escaped newline values", () => {
  const { privateKey } = generateKeyPairSync("rsa", {
    modulusLength: 2048,
    privateKeyEncoding: {
      type: "pkcs8",
      format: "pem",
    },
    publicKeyEncoding: {
      type: "spki",
      format: "pem",
    },
  });

  const issueToken = () =>
    createInternalJwt({
      user_id: 1,
      church_id: 7,
      roles: ["administrator"],
      session_id: "normalized-key",
      permissions_version: 3,
      issuer: "church-erp-web",
      audience: "church-erp-api",
    });

  const restoreMultilineEnv = setEnv({
    INTERNAL_JWT_PRIVATE_KEY: privateKey,
  });

  try {
    const payload = decodeJwtPayload(issueToken());

    assert.equal(payload?.session_id, "normalized-key");
    assert.equal(payload?.church_id, 7);
  } finally {
    restoreMultilineEnv();
  }

  const restoreEscapedEnv = setEnv({
    INTERNAL_JWT_PRIVATE_KEY: privateKey.replace(/\n/g, "\\n"),
  });

  try {
    const payload = decodeJwtPayload(issueToken());

    assert.equal(payload?.session_id, "normalized-key");
    assert.equal(payload?.church_id, 7);
  } finally {
    restoreEscapedEnv();
  }
});

test("web baseline contains route shells and BFF boundary files", () => {
  const requiredPaths = [
    "../src/app/(auth)/login/page.tsx",
    "../src/app/(auth)/logout/page.tsx",
    "../src/app/api/onboarding/terms/route.ts",
    "../src/app/admin/users/loading.tsx",
    "../src/app/admin/users/page.tsx",
    "../src/app/api/admin/users/route.ts",
    "../src/app/api/admin/users/[id]/route.ts",
    "../src/app/api/auth/login/route.ts",
    "../src/app/api/auth/me/route.ts",
    "../src/app/api/auth/logout/route.ts",
    "../src/app/api/backoffice/access/[area]/route.ts",
    "../src/app/api/categories/defaults/route.ts",
    "../src/app/api/finance/categories/route.ts",
    "../src/app/api/finance/counterparties/route.ts",
    "../src/app/api/finance/closing-summary/route.ts",
    "../src/app/api/finance/entries/route.ts",
    "../src/app/api/finance/entries/[id]/route.ts",
    "../src/app/api/finance/entries/[id]/audits/route.ts",
    "../src/app/api/secretary/home/route.ts",
    "../src/app/api/secretary/people/route.ts",
    "../src/app/api/secretary/members/route.ts",
    "../src/app/api/secretary/members/[memberId]/route.ts",
    "../src/app/api/secretary/visitors/route.ts",
    "../src/app/api/secretary/visitors/[visitorId]/route.ts",
    "../src/app/api/communications/templates/route.ts",
    "../src/app/acesso-negado/page.tsx",
    "../src/app/treasury/page.tsx",
    "../src/app/secretaria/page.tsx",
    "../src/app/secretaria/pessoas/page.tsx",
    "../src/app/secretaria/membros/novo/page.tsx",
    "../src/app/secretaria/membros/[memberId]/editar/page.tsx",
    "../src/app/secretaria/visitantes/novo/page.tsx",
    "../src/app/secretaria/visitantes/[visitorId]/editar/page.tsx",
    "../src/app/leadership/page.tsx",
    "../src/app/communications/page.tsx",
    "../src/lib/api/client.ts",
    "../src/lib/env/server.ts",
    "../src/proxy.ts",
    "../src/features/auth/session.ts",
    "../src/features/auth/session-constants.ts",
    "../src/features/auth/session-types.ts",
    "../src/features/church-users/contracts.ts",
    "../src/features/categories/defaults.ts",
    "../src/features/finance/financial-entry.ts",
    "../src/features/finance/closing-summary.ts",
    "../src/features/finance/counterparty.ts",
    "../src/features/finance/amount.ts",
    "../src/features/secretaria/secretary-home.ts",
    "../src/features/communications/communication-template.ts",
    "../src/features/people/person-search.ts",
    "../src/features/people/person-search-state.ts",
    "../src/features/people/member.ts",
    "../src/features/people/visitor.ts",
    "../src/features/people/visitor-form-state.ts",
    "../src/features/treasury/home-view-model.ts",
    "../src/features/auth/auth-response.ts",
    "../src/features/auth/access-response.ts",
    "../src/features/auth/access-response-runtime.js",
    "../src/features/auth/navigation-runtime.js",
    "../src/features/app-shell/navigation.ts",
    "../src/features/app-shell/navigation-policy.js",
    "../src/components/ui/button.tsx",
    "../src/components/ui/dialog.tsx",
    "../src/components/ui/input.tsx",
    "../src/components/ui/label.tsx",
    "../src/components/ui/select.tsx",
    "../src/components/ui/textarea.tsx",
    "../src/components/design-system/surface.tsx",
    "../src/components/operational/area-card.tsx",
    "../src/components/operational/access-denied-panel.tsx",
    "../src/components/operational/area-guard.tsx",
    "../src/components/operational/church-user-create-form.tsx",
    "../src/components/operational/church-user-management-panel.tsx",
    "../src/components/operational/counterparty-inline-dialog.tsx",
    "../src/components/operational/financial-entry-history-dialog.tsx",
    "../src/components/operational/treasury-entry-form.tsx",
    "../src/components/operational/treasury-home-shell.tsx",
    "../src/components/operational/secretary-home-shell.tsx",
    "../src/components/operational/person-search-list.tsx",
    "../src/components/operational/member-form.tsx",
    "../src/components/operational/visitor-form.tsx",
    "../src/components/operational/people-followup-block.tsx",
    "../src/components/operational/event-schedule-block.tsx",
    "../src/components/operational/communication-pending-block.tsx",
    "../src/components/operational/communication-template-list.tsx",
    "../src/components/operational/weekly-checklist-block.tsx",
    "../src/components/operational/weekly-priority-block.tsx",
    "../src/components/operational/quick-action-rail.tsx",
    "../src/components/operational/operational-pending-block.tsx",
    "../src/components/operational/closing-status-block.tsx",
    "../src/components/operational/payables-receivables-block.tsx",
    "../src/design-system/tokens.ts",
    "../src/styles/README.md",
  ];

  for (const path of requiredPaths) {
    assert.equal(existsSync(new URL(path, import.meta.url)), true, `${path} should exist`);
  }
});

test("auth pages provide reciprocal registration and login calls to action", () => {
  const loginPage = readFileSync(
    new URL("../src/app/(auth)/login/page.tsx", import.meta.url),
    "utf8",
  );
  const onboardingPage = readFileSync(
    new URL("../src/app/(auth)/onboarding/page.tsx", import.meta.url),
    "utf8",
  );

  assert.match(loginPage, /<Link href="\/onboarding">Registrar-se<\/Link>/);
  assert.match(loginPage, /variant="secondary"/);
  assert.match(onboardingPage, /<Link href="\/login">Já é registrado\?<\/Link>/);
  assert.match(onboardingPage, /<Button type="submit" className="w-full"/);
  assert.match(onboardingPage, /variant="secondary"/);
  assert.match(onboardingPage, /name="terms_accepted"/);
  assert.match(onboardingPage, /\/api\/onboarding\/terms/);
  assert.match(onboardingPage, /function openTermsFromTrigger\(\)/);
  assert.doesNotMatch(onboardingPage, /hasOpenedInitialTermsRef/);
});

test("app shell navigation is role-aware", () => {
  assert.deepEqual(getAccessibleAppAreaLinks("administrator"), [
    {
      href: "/treasury",
      label: "Tesouraria",
      description: "Fluxo operacional para lancamentos, pendencias e fechamento.",
    },
    {
      href: "/secretaria",
      label: "Secretaria",
      description: "Base para cadastro, busca e acompanhamento de pessoas.",
    },
    {
      href: "/leadership",
      label: "Lideranca",
      description: "Visao resumida para acompanhamento e alinhamento ministerial.",
    },
    {
      href: "/communications",
      label: "Comunicacao",
      description: "Prepare, copie ou partilhe mensagens pelo canal que preferir.",
    },
    {
      href: "/admin/users",
      label: "Usuarios do sistema",
      description: "Cadastro administrativo de acessos e perfis basicos da igreja.",
    },
  ]);
  assert.deepEqual(getAccessibleAppAreaLinks("treasurer"), [
    {
      href: "/treasury",
      label: "Tesouraria",
      description: "Fluxo operacional para lancamentos, pendencias e fechamento.",
    },
  ]);
  assert.deepEqual(getAccessibleAppAreaLinks("secretary"), [
    {
      href: "/secretaria",
      label: "Secretaria",
      description: "Base para cadastro, busca e acompanhamento de pessoas.",
    },
    {
      href: "/communications",
      label: "Comunicacao",
      description: "Prepare, copie ou partilhe mensagens pelo canal que preferir.",
    },
  ]);
  assert.equal(canAccessAppArea("leadership", "treasury"), false);
  assert.equal(canAccessAppArea("leadership", "leadership"), true);
  assert.deepEqual(getAccessibleAppAreaLinks(["secretary", "leadership"]), [
    {
      href: "/secretaria",
      label: "Secretaria",
      description: "Base para cadastro, busca e acompanhamento de pessoas.",
    },
    {
      href: "/leadership",
      label: "Lideranca",
      description: "Visao resumida para acompanhamento e alinhamento ministerial.",
    },
    {
      href: "/communications",
      label: "Comunicacao",
      description: "Prepare, copie ou partilhe mensagens pelo canal que preferir.",
    },
  ]);
  assert.equal(canAccessAppArea(["secretary", "leadership"], "communications"), true);
  assert.equal(getAppAreaLabel("communications"), "Comunicacao");
});

test("protected routes are denied server-side before the browser renders content", () => {
  assert.deepEqual(getRouteAccessDecision(["administrator"], "/treasury"), {
    area: "treasury",
    allowed: true,
  });
  assert.deepEqual(getRouteAccessDecision(["leadership"], "/treasury"), {
    area: "treasury",
    allowed: false,
  });
  assert.deepEqual(getRouteAccessDecision(["secretary"], "/admin/users"), {
    area: "admin/users",
    allowed: false,
  });
  assert.deepEqual(getRouteAccessDecision(["secretary"], "/secretaria"), {
    area: "secretaria",
    allowed: true,
  });
  assert.equal(
    buildAccessDeniedPath("treasury", "/treasury"),
    "/acesso-negado?area=treasury&from=%2Ftreasury",
  );
});

test("safe next path helper rejects open redirect attempts", () => {
  assert.equal(getSafeNextPath("https://evil.com"), "/");
  assert.equal(getSafeNextPath("//evil.com"), "/");
  assert.equal(getSafeNextPath("/secretaria"), "/secretaria");
});

test("access response helper strips technical errors from browser-facing responses", async () => {
  const sanitized = await normalizeAccessResponse(
    new Response(
      JSON.stringify({
        message: "Acesso negado para esta area.",
        errors: {
          church_id: ["Nao foi possivel aplicar a igreja correta."],
        },
        debug: "internal",
      }),
      {
        status: 403,
        headers: {
          "content-type": "application/json",
        },
      },
    ),
  );

  const fallback = await normalizeAccessResponse(
    new Response("<html>upstream failure</html>", {
      status: 500,
      headers: {
        "content-type": "text/html",
      },
    }),
  );

  assert.deepEqual(sanitized, {
    body: {
      message: "Acesso negado para esta area.",
    },
    status: 403,
  });
  assert.deepEqual(fallback, {
    body: {
      message: GENERIC_ACCESS_ERROR_MESSAGE,
    },
    status: 500,
  });
});

test("backend response normalizer still forwards valid onboarding payloads", async () => {
  const htmlResult = await normalizeInitialSetupResponse(
    new Response("<html>upstream failure</html>", {
      status: 500,
      headers: {
        "content-type": "text/html",
      },
    }),
  );

  const jsonResult = await normalizeInitialSetupResponse(
    new Response(JSON.stringify({ ok: true }), {
      status: 201,
      headers: {
        "content-type": "application/json",
      },
    }),
  );

  assert.deepEqual(htmlResult, {
    body: {
      message: "Nao foi possivel concluir agora. Tente novamente em instantes.",
    },
    status: 500,
  });
  assert.deepEqual(jsonResult, {
    body: {
      ok: true,
    },
    status: 201,
  });
});

test("BFF route handlers and proxy keep authorization logic outside the browser", () => {
  const proxyFile = readFileSync(new URL("../src/proxy.ts", import.meta.url), "utf8");
  const adminUsersPage = readFileSync(
    new URL("../src/app/admin/users/page.tsx", import.meta.url),
    "utf8",
  );
  const adminUsersRoute = readFileSync(
    new URL("../src/app/api/admin/users/route.ts", import.meta.url),
    "utf8",
  );
  const adminUsersItemRoute = readFileSync(
    new URL("../src/app/api/admin/users/[id]/route.ts", import.meta.url),
    "utf8",
  );
  const authLoginRoute = readFileSync(
    new URL("../src/app/api/auth/login/route.ts", import.meta.url),
    "utf8",
  );
  const authMeRoute = readFileSync(
    new URL("../src/app/api/auth/me/route.ts", import.meta.url),
    "utf8",
  );
  const logoutPage = readFileSync(
    new URL("../src/app/(auth)/logout/page.tsx", import.meta.url),
    "utf8",
  );
  const backofficeAccessRoute = readFileSync(
    new URL("../src/app/api/backoffice/access/[area]/route.ts", import.meta.url),
    "utf8",
  );
  const categoryDefaultsRoute = readFileSync(
    new URL("../src/app/api/categories/defaults/route.ts", import.meta.url),
    "utf8",
  );
  const financeCategoriesRoute = readFileSync(
    new URL("../src/app/api/finance/categories/route.ts", import.meta.url),
    "utf8",
  );
  const financeCounterpartiesRoute = readFileSync(
    new URL("../src/app/api/finance/counterparties/route.ts", import.meta.url),
    "utf8",
  );
  const financeEntriesRoute = readFileSync(
    new URL("../src/app/api/finance/entries/route.ts", import.meta.url),
    "utf8",
  );
  const adminUsersForm = readFileSync(
    new URL("../src/components/operational/church-user-create-form.tsx", import.meta.url),
    "utf8",
  );
  const adminUsersManagementPanel = readFileSync(
    new URL("../src/components/operational/church-user-management-panel.tsx", import.meta.url),
    "utf8",
  );
  const adminUsersEditForm = readFileSync(
    new URL("../src/components/operational/church-user-edit-form.tsx", import.meta.url),
    "utf8",
  );

  assert.match(proxyFile, /getRouteAccessDecision/);
  assert.match(proxyFile, /buildAccessDeniedPath/);
  assert.match(adminUsersPage, /fetch\(/);
  assert.match(adminUsersPage, /\/api\/auth\/me/);
  assert.match(adminUsersPage, /\/api\/admin\/users/);
  assert.match(adminUsersPage, /resolveInternalBffBaseUrl/);
  assert.match(adminUsersPage, /buildInternalBffRequestHeaders/);
  assert.doesNotMatch(adminUsersPage, /decodeJwtPayload/);
  assert.match(adminUsersPage, /AccessDeniedPanel/);
  assert.doesNotMatch(adminUsersPage, /AreaGuard/);
  assert.match(adminUsersRoute, /callLaravel\("\/api\/v1\/church-users"/);
  assert.match(adminUsersRoute, /method:\s*"GET"/);
  assert.match(adminUsersRoute, /normalizeAuthResponse/);
  assert.match(adminUsersItemRoute, /callLaravel\(`\/api\/v1\/church-users\/\$\{id\}`/);
  assert.match(adminUsersItemRoute, /method:\s*"PATCH"/);
  assert.match(adminUsersItemRoute, /normalizeAuthResponse/);
  assert.match(adminUsersRoute, /AUTH_SESSION_COOKIE_NAME/);
  assert.match(authLoginRoute, /auth_login_internal_session_failed/);
  assert.match(authLoginRoute, /Nao foi possivel concluir o login agora/);
  assert.match(authMeRoute, /safeBody/);
  assert.match(logoutPage, /fetch\("\/api\/auth\/logout"/);
  assert.match(logoutPage, /method:\s*"POST"/);
  assert.match(logoutPage, /router\.replace\("\/login"\)/);
  assert.doesNotMatch(logoutPage, /api\/v1/);
  assert.match(backofficeAccessRoute, /safeBody/);
  assert.match(categoryDefaultsRoute, /safeBody/);
  assert.match(financeCategoriesRoute, /callLaravel/);
  assert.match(financeCounterpartiesRoute, /callLaravel/);
  assert.match(financeEntriesRoute, /callLaravel/);
  assert.match(financeEntriesRoute, /financial_category_id/);
  assert.match(adminUsersForm, /fetch\("\/api\/admin\/users"/);
  assert.match(adminUsersManagementPanel, /Dialog/);
  assert.match(adminUsersManagementPanel, /ChurchUserCreateForm/);
  assert.match(adminUsersManagementPanel, /ChurchUserEditForm/);
  assert.match(adminUsersManagementPanel, /Editar/);
  assert.doesNotMatch(adminUsersManagementPanel, /Confirmar ajuste/);
  assert.match(adminUsersManagementPanel, /church-user-filter-/);
  assert.match(adminUsersManagementPanel, /displayedUsers/);
  assert.match(adminUsersManagementPanel, /toggleSort/);
  assert.match(adminUsersManagementPanel, /<DataGrid/);
  assert.match(adminUsersForm, /Select/);
  assert.match(adminUsersForm, /onUserCreated/);
  assert.match(adminUsersEditForm, /fetch\("\/api\/admin\/users\/" \+ user\.membership_id/);
  assert.match(adminUsersEditForm, /method:\s*"PATCH"/);
  assert.match(adminUsersEditForm, /password_confirmation/);
  assert.match(adminUsersEditForm, /onUserUpdated/);
  assert.doesNotMatch(adminUsersForm, /Use o nome como a pessoa deve ver/);
  assert.doesNotMatch(adminUsersForm, /Perfis liberados neste MVP/);
  assert.match(adminUsersForm, /status === 401/);
  assert.match(adminUsersForm, /session_invalid/);
  assert.match(adminUsersForm, /status === 403/);
  assert.doesNotMatch(authLoginRoute, /password/);
  assert.doesNotMatch(authMeRoute, /errors:\s*\{/);
  assert.doesNotMatch(backofficeAccessRoute, /errors:\s*\{/);
  assert.doesNotMatch(categoryDefaultsRoute, /errors:\s*\{/);
  assert.doesNotMatch(financeCategoriesRoute, /errors:\s*\{/);
  assert.doesNotMatch(financeCounterpartiesRoute, /errors:\s*\{/);
});

test("finance BFF routes stay on the web boundary and keep snake_case contracts", () => {
  const financeCategoriesRoute = readFileSync(
    new URL("../src/app/api/finance/categories/route.ts", import.meta.url),
    "utf8",
  );
  const financeCounterpartiesRoute = readFileSync(
    new URL("../src/app/api/finance/counterparties/route.ts", import.meta.url),
    "utf8",
  );
  const financeEntriesRoute = readFileSync(
    new URL("../src/app/api/finance/entries/route.ts", import.meta.url),
    "utf8",
  );
  const treasuryEntryForm = readFileSync(
    new URL("../src/components/operational/treasury-entry-form.tsx", import.meta.url),
    "utf8",
  );
  const counterpartyDialog = readFileSync(
    new URL("../src/components/operational/counterparty-inline-dialog.tsx", import.meta.url),
    "utf8",
  );
  const financeContracts = readFileSync(
    new URL("../src/features/finance/financial-entry.ts", import.meta.url),
    "utf8",
  );
  const counterpartyContracts = readFileSync(
    new URL("../src/features/finance/counterparty.ts", import.meta.url),
    "utf8",
  );

  assert.match(financeCategoriesRoute, /callLaravel\("\/api\/v1\/finance\/categories"/);
  assert.match(financeCounterpartiesRoute, /callLaravel\("\/api\/v1\/finance\/counterparties"/);
  assert.match(financeEntriesRoute, /callLaravel\("\/api\/v1\/finance\/entries"/);
  assert.match(financeCounterpartiesRoute, /safeBody/);
  assert.match(financeEntriesRoute, /counterparty_id/);
  assert.match(financeEntriesRoute, /cost_center_name/);
  assert.match(financeContracts, /entry_type/);
  assert.match(financeContracts, /financial_category_id/);
  assert.match(financeContracts, /counterparty_id/);
  assert.match(financeContracts, /counterparty_name/);
  assert.match(financeContracts, /cost_center_name/);
  assert.match(counterpartyContracts, /financial_counterparties/);
  assert.match(treasuryEntryForm, /\/api\/finance\/counterparties/);
  assert.match(treasuryEntryForm, /CounterpartyInlineDialog/);
  assert.match(treasuryEntryForm, /counterparty_id/);
  assert.match(counterpartyDialog, /DialogContent/);
  assert.doesNotMatch(financeEntriesRoute, /apiBaseUrl/);
  assert.doesNotMatch(financeEntriesRoute, /church_id/);
  assert.doesNotMatch(treasuryEntryForm, /\/api\/v1\/finance\//);
});

test("treasury page keeps AreaGuard as the access boundary for the operational home shell", () => {
  const treasuryPage = readFileSync(
    new URL("../src/app/treasury/page.tsx", import.meta.url),
    "utf8",
  );

  assert.match(treasuryPage, /import\s+\{\s*AreaGuard\s*\}.*area-guard/);
  assert.match(
    treasuryPage,
    /import\s+\{\s*TreasuryHomeShell\s*\}.*treasury-home-shell/,
  );
  assert.match(treasuryPage, /<AreaGuard[\s\S]*area="treasury"/);
  assert.match(treasuryPage, /<TreasuryHomeShell\s*\/>/);
  assert.doesNotMatch(treasuryPage, /api\/v1/);
  assert.doesNotMatch(treasuryPage, /API_BASE_URL/);
});

test("treasury home shell composes the five operational blocks without dashboard-generic naming", () => {
  const treasuryHomeShell = readFileSync(
    new URL("../src/components/operational/treasury-home-shell.tsx", import.meta.url),
    "utf8",
  );

  assert.match(
    treasuryHomeShell,
    /WeeklyPriorityBlock|QuickActionRail|OperationalPendingBlock|ClosingStatusBlock|PayablesReceivablesBlock/,
  );
  assert.match(treasuryHomeShell, /<WeeklyPriorityBlock/);
  assert.match(treasuryHomeShell, /<QuickActionRail/);
  assert.match(treasuryHomeShell, /<OperationalPendingBlock/);
  assert.match(treasuryHomeShell, /<ClosingStatusBlock/);
  assert.match(treasuryHomeShell, /<PayablesReceivablesBlock/);
  assert.match(treasuryHomeShell, /<FinancialEntryGrid/);
  assert.doesNotMatch(treasuryHomeShell, /DashboardCard|GenericPanel|Widget/i);
});

test("treasury quick entry form stays inside the existing home anchor and only calls the web BFF", () => {
  const treasuryEntryForm = readFileSync(
    new URL("../src/components/operational/treasury-entry-form.tsx", import.meta.url),
    "utf8",
  );

  const financialEntryGrid = readFileSync(
    new URL("../src/components/operational/financial-entry-grid.tsx", import.meta.url),
    "utf8",
  );
  assert.match(financialEntryGrid, /id="lancamento-rapido"/);
  assert.match(financialEntryGrid, /TreasuryEntryForm/);
  assert.match(financialEntryGrid, /<DataGrid/);
  assert.match(treasuryEntryForm, /fetch\("\/api\/finance\/categories"/);
  assert.match(treasuryEntryForm, /fetch\("\/api\/finance\/entries"/);
  assert.match(treasuryEntryForm, /blocked_categories_missing/);
  assert.match(treasuryEntryForm, /server_error/);
  assert.match(treasuryEntryForm, /financial_category_id/);
  assert.match(treasuryEntryForm, /counterparty_name/);
  assert.match(treasuryEntryForm, /cost_center_name/);
  assert.match(treasuryEntryForm, /Subtipo/);
  assert.match(treasuryEntryForm, /Contraparte/);
  assert.match(treasuryEntryForm, /Centro de custo/);
  assert.doesNotMatch(treasuryEntryForm, /api\/v1/);
  assert.doesNotMatch(treasuryEntryForm, /API_BASE_URL/);
});

test("finance BFF routes sanitize upstream 500 errors as Server error", async () => {
  const restoreEnv = setEnv({
    API_BASE_URL: "http://api.test",
    INTERNAL_API_AUDIENCE: "church-erp-api",
    INTERNAL_API_ISSUER: "church-erp-web",
  });
  const originalFetch = globalThis.fetch;

  globalThis.fetch = async (input, init) => {
    const url = typeof input === "string" ? input : input.toString();

    if (url === "http://api.test/api/v1/finance/categories") {
      assert.equal(init?.headers instanceof Headers, true);

      return new Response(
        JSON.stringify({
          message: "database exploded",
          debug: "stack-trace",
        }),
        {
          status: 500,
          headers: {
            "content-type": "application/json",
          },
        },
      );
    }

    if (url === "http://api.test/api/v1/finance/counterparties") {
      assert.equal(init?.headers instanceof Headers, true);

      return new Response(
        JSON.stringify({
          message: "duplicate key",
          errors: {
            name: ["internal details"],
          },
        }),
        {
          status: 500,
          headers: {
            "content-type": "application/json",
          },
        },
      );
    }

    if (url === "http://api.test/api/v1/finance/entries") {
      assert.equal(init?.headers instanceof Headers, true);

      return new Response(
        JSON.stringify({
          message: "sql error",
          errors: {
            server: ["internal details"],
          },
        }),
        {
          status: 500,
          headers: {
            "content-type": "application/json",
          },
        },
      );
    }

    throw new Error(`Unexpected fetch: ${url}`);
  };

  try {
    const { GET: financeCategoriesGET } = await import(
      "../src/app/api/finance/categories/route.ts"
    );
    const {
      POST: financeCounterpartiesPOST,
    } = await import("../src/app/api/finance/counterparties/route.ts");
    const { POST: financeEntriesPOST } = await import(
      "../src/app/api/finance/entries/route.ts"
    );

    const financeCategoriesResponse = await financeCategoriesGET(
      new Request("http://web.test/api/finance/categories", {
        headers: {
          cookie: `${AUTH_SESSION_COOKIE_NAME}=runtime-token`,
        },
      }),
    );
    const financeEntriesResponse = await financeEntriesPOST(
      new Request("http://web.test/api/finance/entries", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          cookie: `${AUTH_SESSION_COOKIE_NAME}=runtime-token`,
        },
        body: JSON.stringify({
          entry_type: "income",
          amount: "125.40",
          financial_category_id: 7,
          counterparty_id: 11,
          cost_center_name: "Cultos de domingo",
        }),
      }),
    );
    const financeCounterpartiesResponse = await financeCounterpartiesPOST(
      new Request("http://web.test/api/finance/counterparties", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          cookie: `${AUTH_SESSION_COOKIE_NAME}=runtime-token`,
        },
        body: JSON.stringify({
          name: "Maria Souza",
          church_id: 999,
        }),
      }),
    );

    assert.equal(financeCategoriesResponse.status, 500);
    assert.deepEqual(await financeCategoriesResponse.json(), {
      message: "Server error",
    });

    assert.equal(financeEntriesResponse.status, 500);
    assert.deepEqual(await financeEntriesResponse.json(), {
      message: "Server error",
    });

    assert.equal(financeCounterpartiesResponse.status, 500);
    assert.deepEqual(await financeCounterpartiesResponse.json(), {
      message: "Server error",
    });
  } finally {
    globalThis.fetch = originalFetch;
    restoreEnv();
  }
});

test("finance edit and audit BFF routes preserve snake_case contracts and sanitize failures", async () => {
  const restoreEnv = setEnv({
    API_BASE_URL: "http://api.test",
    INTERNAL_API_AUDIENCE: "church-erp-api",
    INTERNAL_API_ISSUER: "church-erp-web",
  });
  const originalFetch = globalThis.fetch;

  globalThis.fetch = async (input, init) => {
    const url = typeof input === "string" ? input : input.toString();

    if (url === "http://api.test/api/v1/finance/entries/15" && init?.method === "PUT") {
      assert.equal(init?.headers instanceof Headers, true);
      assert.equal(init?.headers.get("Authorization"), "Bearer runtime-token");

      const payload = JSON.parse(init?.body ?? "{}");

      assert.deepEqual(payload, {
        entry_type: "income",
        amount: "250.75",
        financial_category_id: 7,
        counterparty_id: 11,
        cost_center_name: "Missoes",
        reason: "Corrigir subtipo e contraparte apos conferencia.",
        resolve_pending_review: true,
      });

      return new Response(
        JSON.stringify({
          data: {
            id: 15,
            entry_type: "income",
            amount: "250.75",
            financial_category_id: 7,
            financial_category_name: "Oferta especial",
            counterparty_id: 11,
            counterparty_name: "Familia Lima",
            cost_center_name: "Missoes",
            created_at: "2026-05-13T10:00:00.000Z",
            updated_at: "2026-05-13T11:00:00.000Z",
            latest_audit: {
              id: 91,
              reason: "Corrigir subtipo e contraparte apos conferencia.",
              user_name: "Maria Silva",
              created_at: "2026-05-13T11:00:00.000Z",
            },
            message: "Lancamento atualizado com sucesso.",
          },
        }),
        {
          status: 200,
          headers: {
            "content-type": "application/json",
          },
        },
      );
    }

    if (url === "http://api.test/api/v1/finance/entries/15/audits") {
      assert.equal(init?.headers instanceof Headers, true);
      assert.equal(init?.headers.get("Authorization"), "Bearer runtime-token");

      return new Response(
        JSON.stringify({
          message: "sql error",
          debug: "stack trace",
        }),
        {
          status: 500,
          headers: {
            "content-type": "application/json",
          },
        },
      );
    }

    throw new Error(`Unexpected fetch: ${url}`);
  };

  try {
    const { PUT: financeEntryPUT } = await import(
      "../src/app/api/finance/entries/[id]/route.ts"
    );
    const { GET: financeEntryAuditsGET } = await import(
      "../src/app/api/finance/entries/[id]/audits/route.ts"
    );

    const updateResponse = await financeEntryPUT(
      new Request("http://web.test/api/finance/entries/15", {
        method: "PUT",
        headers: {
          "content-type": "application/json",
          cookie: `${AUTH_SESSION_COOKIE_NAME}=runtime-token`,
        },
        body: JSON.stringify({
          entry_type: "income",
          amount: "250.75",
          financial_category_id: 7,
          counterparty_id: 11,
          cost_center_name: "Missoes",
          reason: "Corrigir subtipo e contraparte apos conferencia.",
          resolve_pending_review: true,
        }),
      }),
      {
        params: Promise.resolve({ id: "15" }),
      },
    );
    const auditsResponse = await financeEntryAuditsGET(
      new Request("http://web.test/api/finance/entries/15/audits", {
        headers: {
          cookie: `${AUTH_SESSION_COOKIE_NAME}=runtime-token`,
        },
      }),
      {
        params: Promise.resolve({ id: "15" }),
      },
    );

    assert.equal(updateResponse.status, 200);
    assert.deepEqual(await updateResponse.json(), {
      data: {
        id: 15,
        entry_type: "income",
        amount: "250.75",
        financial_category_id: 7,
        financial_category_name: "Oferta especial",
        counterparty_id: 11,
        counterparty_name: "Familia Lima",
        cost_center_name: "Missoes",
        created_at: "2026-05-13T10:00:00.000Z",
        updated_at: "2026-05-13T11:00:00.000Z",
        latest_audit: {
          id: 91,
          reason: "Corrigir subtipo e contraparte apos conferencia.",
          user_name: "Maria Silva",
          created_at: "2026-05-13T11:00:00.000Z",
        },
        message: "Lancamento atualizado com sucesso.",
      },
    });

    assert.equal(auditsResponse.status, 500);
    assert.deepEqual(await auditsResponse.json(), {
      message: "Nao foi possivel concluir a solicitacao agora.",
    });
  } finally {
    globalThis.fetch = originalFetch;
    restoreEnv();
  }
});

test("finance pending-items BFF route preserves snake_case contracts and sanitizes upstream failures", async () => {
  const restoreEnv = setEnv({
    API_BASE_URL: "http://api.test",
    INTERNAL_API_AUDIENCE: "church-erp-api",
    INTERNAL_API_ISSUER: "church-erp-web",
  });
  const originalFetch = globalThis.fetch;
  let mode = "success";

  globalThis.fetch = async (input, init) => {
    const url = typeof input === "string" ? input : input.toString();

    if (url !== "http://api.test/api/v1/finance/pending-items") {
      throw new Error(`Unexpected fetch: ${url}`);
    }

    assert.equal(init?.headers instanceof Headers, true);
    assert.equal(init?.headers.get("Authorization"), "Bearer runtime-token");

    if (mode === "success") {
      return new Response(
        JSON.stringify({
          data: {
            financial_pending_items: [
              {
                id: "recent-audit-review-15",
                entry_id: 15,
                pending_type: "recent_audit_review",
                pending_type_label: "Revisao de alteracao recente",
                count: 2,
                label: "Familia Lima",
                context: "2 campos alterados em Oferta especial. Motivo: Corrigir subtipo e contraparte apos conferencia.",
                cta_label: "Revisar lancamento",
                resolution_action: "edit_entry",
                financial_entry: {
                  id: 15,
                  entry_type: "income",
                  amount: "250.75",
                  financial_category_id: 7,
                  financial_category_name: "Oferta especial",
                  counterparty_id: 11,
                  counterparty_name: "Familia Lima",
                  cost_center_name: "Missoes",
                  created_at: "2026-05-13T10:00:00.000Z",
                  updated_at: "2026-05-13T11:00:00.000Z",
                  latest_audit: {
                    id: 91,
                    reason: "Corrigir subtipo e contraparte apos conferencia.",
                    user_name: "Maria Silva",
                    created_at: "2026-05-13T11:00:00.000Z",
                  },
                },
                latest_audit: {
                  id: 91,
                  reason: "Corrigir subtipo e contraparte apos conferencia.",
                  user_name: "Maria Silva",
                  created_at: "2026-05-13T11:00:00.000Z",
                  changed_fields: [
                    {
                      field: "financial_category_name",
                      old_value: "Dizimos",
                      new_value: "Oferta especial",
                    },
                  ],
                },
              },
            ],
          },
        }),
        {
          status: 200,
          headers: {
            "content-type": "application/json",
          },
        },
      );
    }

    return new Response(
      JSON.stringify({
        message: "sql error",
        debug: "stack trace",
      }),
      {
        status: 500,
        headers: {
          "content-type": "application/json",
        },
      },
    );
  };

  try {
    const { GET: pendingItemsGET } = await import(
      "../src/app/api/finance/pending-items/route.ts"
    );

    const successResponse = await pendingItemsGET(
      new Request("http://web.test/api/finance/pending-items", {
        headers: {
          cookie: `${AUTH_SESSION_COOKIE_NAME}=runtime-token`,
        },
      }),
    );

    assert.equal(successResponse.status, 200);
    assert.equal(
      (await successResponse.json()).data.financial_pending_items[0].entry_id,
      15,
    );

    mode = "failure";

    const failureResponse = await pendingItemsGET(
      new Request("http://web.test/api/finance/pending-items", {
        headers: {
          cookie: `${AUTH_SESSION_COOKIE_NAME}=runtime-token`,
        },
      }),
    );

    assert.equal(failureResponse.status, 500);
    assert.deepEqual(await failureResponse.json(), {
      message: "Server error",
    });
  } finally {
    globalThis.fetch = originalFetch;
    restoreEnv();
  }
});

test("finance edit BFF rejects invalid JSON before touching the upstream API", async () => {
  const restoreEnv = setEnv({
    API_BASE_URL: "http://api.test",
    INTERNAL_API_AUDIENCE: "church-erp-api",
    INTERNAL_API_ISSUER: "church-erp-web",
  });
  const originalFetch = globalThis.fetch;
  let fetchCalls = 0;

  globalThis.fetch = async () => {
    fetchCalls += 1;
    throw new Error("upstream should not be called for invalid JSON");
  };

  try {
    const { PATCH: financeEntryPATCH } = await import(
      "../src/app/api/finance/entries/[id]/route.ts"
    );

    const invalidEditResponse = await financeEntryPATCH(
      new Request("http://web.test/api/finance/entries/15", {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          cookie: `${AUTH_SESSION_COOKIE_NAME}=runtime-token`,
        },
        body: "{bad json",
      }),
      {
        params: Promise.resolve({ id: "15" }),
      },
    );

    assert.equal(fetchCalls, 0);
    assert.equal(invalidEditResponse.status, 400);
    assert.deepEqual(await invalidEditResponse.json(), {
      message: "Envie um JSON valido.",
    });
  } finally {
    globalThis.fetch = originalFetch;
    restoreEnv();
  }
});

test("counterparty BFF routes stay on the web boundary, sanitize payloads, and preserve snake_case", async () => {
  const restoreEnv = setEnv({
    API_BASE_URL: "http://api.test",
    INTERNAL_API_AUDIENCE: "church-erp-api",
    INTERNAL_API_ISSUER: "church-erp-web",
  });
  const originalFetch = globalThis.fetch;

  globalThis.fetch = async (input, init) => {
    const url = typeof input === "string" ? input : input.toString();

    if (url === "http://api.test/api/v1/finance/counterparties" && init?.method === "GET") {
      assert.equal(init?.headers instanceof Headers, true);
      assert.equal(init?.headers.get("Authorization"), "Bearer runtime-token");

      return new Response(
        JSON.stringify({
          data: {
            financial_counterparties: [
              {
                id: 9,
                name: "Maria Souza",
                slug: "maria-souza",
              },
            ],
          },
        }),
        {
          status: 200,
          headers: {
            "content-type": "application/json",
          },
        },
      );
    }

    if (url === "http://api.test/api/v1/finance/counterparties" && init?.method === "POST") {
      assert.equal(init?.headers instanceof Headers, true);
      assert.equal(init?.headers.get("Authorization"), "Bearer runtime-token");

      const payload = JSON.parse(init?.body ?? "{}");

      assert.deepEqual(payload, {
        name: "Maria Souza",
      });

      return new Response(
        JSON.stringify({
          data: {
            id: 9,
            name: "Maria Souza",
            slug: "maria-souza",
            message: "Contraparte cadastrada com sucesso.",
          },
        }),
        {
          status: 201,
          headers: {
            "content-type": "application/json",
          },
        },
      );
    }

    throw new Error(`Unexpected fetch: ${url}`);
  };

  try {
    const {
      GET: financeCounterpartiesGET,
      POST: financeCounterpartiesPOST,
    } = await import("../src/app/api/finance/counterparties/route.ts");

    const listResponse = await financeCounterpartiesGET(
      new Request("http://web.test/api/finance/counterparties", {
        headers: {
          cookie: `${AUTH_SESSION_COOKIE_NAME}=runtime-token`,
        },
      }),
    );
    const createResponse = await financeCounterpartiesPOST(
      new Request("http://web.test/api/finance/counterparties", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          cookie: `${AUTH_SESSION_COOKIE_NAME}=runtime-token`,
        },
        body: JSON.stringify({
          name: "Maria Souza",
          church_id: 999,
          note: "nao deve seguir para o Laravel",
        }),
      }),
    );

    assert.equal(listResponse.status, 200);
    assert.deepEqual(await listResponse.json(), {
      data: {
        financial_counterparties: [
          {
            id: 9,
            name: "Maria Souza",
            slug: "maria-souza",
          },
        ],
      },
    });

    assert.equal(createResponse.status, 201);
    assert.deepEqual(await createResponse.json(), {
      data: {
        id: 9,
        name: "Maria Souza",
        slug: "maria-souza",
        message: "Contraparte cadastrada com sucesso.",
      },
    });
  } finally {
    globalThis.fetch = originalFetch;
    restoreEnv();
  }
});

test("finance BFF POST routes reject invalid JSON before touching the upstream API", async () => {
  const restoreEnv = setEnv({
    API_BASE_URL: "http://api.test",
    INTERNAL_API_AUDIENCE: "church-erp-api",
    INTERNAL_API_ISSUER: "church-erp-web",
  });
  const originalFetch = globalThis.fetch;
  let fetchCalls = 0;

  globalThis.fetch = async () => {
    fetchCalls += 1;
    throw new Error("upstream should not be called for invalid JSON");
  };

  try {
    const {
      POST: financeCounterpartiesPOST,
    } = await import("../src/app/api/finance/counterparties/route.ts");
    const { POST: financeEntriesPOST } = await import(
      "../src/app/api/finance/entries/route.ts"
    );

    const invalidCounterpartyResponse = await financeCounterpartiesPOST(
      new Request("http://web.test/api/finance/counterparties", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          cookie: `${AUTH_SESSION_COOKIE_NAME}=runtime-token`,
        },
        body: "{bad json",
      }),
    );
    const invalidEntryResponse = await financeEntriesPOST(
      new Request("http://web.test/api/finance/entries", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          cookie: `${AUTH_SESSION_COOKIE_NAME}=runtime-token`,
        },
        body: "{bad json",
      }),
    );

    assert.equal(fetchCalls, 0);
    assert.equal(invalidCounterpartyResponse.status, 400);
    assert.deepEqual(await invalidCounterpartyResponse.json(), {
      message: "Envie um JSON valido.",
    });
    assert.equal(invalidEntryResponse.status, 400);
    assert.deepEqual(await invalidEntryResponse.json(), {
      message: "Envie um JSON valido.",
    });
  } finally {
    globalThis.fetch = originalFetch;
    restoreEnv();
  }
});

test("treasury home links only to anchors that exist in the shell", () => {
  const treasuryHomeShell = readFileSync(
    new URL("../src/components/operational/treasury-home-shell.tsx", import.meta.url),
    "utf8",
  );
  const treasuryHomeViewModel = readFileSync(
    new URL("../src/features/treasury/home-view-model.ts", import.meta.url),
    "utf8",
  );

  const shellIds = new Set(
    [...(treasuryHomeShell + readFileSync(new URL("../src/components/operational/financial-entry-grid.tsx", import.meta.url), "utf8")).matchAll(/id="([^"]+)"/g)].map(([, id]) => id),
  );
  const hrefAnchors = [
    ...treasuryHomeViewModel.matchAll(/href:\s*"\/treasury#([^"]+)"/g),
  ].map(([, anchor]) => anchor);

  assert.ok(hrefAnchors.length > 0, "expected treasury anchors in the view-model");

  for (const anchor of hrefAnchors) {
    assert.equal(
      shellIds.has(anchor),
      true,
      `anchor #${anchor} should exist in TreasuryHomeShell`,
    );
  }
});

test("treasury home shell keeps the static chrome in the feature layer but loads financial pending items from the BFF", () => {
  const treasuryHomeShell = readFileSync(
    new URL("../src/components/operational/treasury-home-shell.tsx", import.meta.url),
    "utf8",
  );
  const treasuryHomeViewModel = readFileSync(
    new URL("../src/features/treasury/home-view-model.ts", import.meta.url),
    "utf8",
  );

  assert.match(
    treasuryHomeShell,
    /from\s+"@\/features\/treasury\/home-view-model"/,
  );
  assert.match(treasuryHomeShell, /treasury_home_view_model/);
  assert.match(treasuryHomeShell, /fetch\("\/api\/finance\/pending-items"/);
  assert.match(treasuryHomeShell, /fetch\("\/api\/finance\/closing-summary"/);
  assert.match(treasuryHomeViewModel, /weekly_priority_block/);
  assert.match(treasuryHomeViewModel, /quick_action_rail/);
  assert.match(treasuryHomeViewModel, /operational_pending_block/);
  assert.match(treasuryHomeViewModel, /payables_receivables_block/);
  assert.match(treasuryHomeViewModel, /quick_action_rail:[\s\S]*empty_state/);
  assert.match(treasuryHomeViewModel, /operational_pending_block:[\s\S]*empty_state/);
  assert.doesNotMatch(treasuryHomeViewModel, /closing_status_block/);
});

test("treasury home keeps an action-oriented empty state when a block lacks enough data", () => {
  const quickActionRail = readFileSync(
    new URL("../src/components/operational/quick-action-rail.tsx", import.meta.url),
    "utf8",
  );
  const operationalPendingBlock = readFileSync(
    new URL("../src/components/operational/operational-pending-block.tsx", import.meta.url),
    "utf8",
  );
  const closingStatusBlock = readFileSync(
    new URL("../src/components/operational/closing-status-block.tsx", import.meta.url),
    "utf8",
  );
  const payablesReceivablesBlock = readFileSync(
    new URL("../src/components/operational/payables-receivables-block.tsx", import.meta.url),
    "utf8",
  );
  const treasuryHomeShell = readFileSync(
    new URL("../src/components/operational/treasury-home-shell.tsx", import.meta.url),
    "utf8",
  );
  const treasuryHomeViewModel = readFileSync(
    new URL("../src/features/treasury/home-view-model.ts", import.meta.url),
    "utf8",
  );

  assert.match(quickActionRail, /if\s*\(actions\.length\s*===\s*0\)/);
  assert.match(operationalPendingBlock, /if\s*\(items\.length\s*===\s*0\)/);
  assert.match(closingStatusBlock, /loading_closing_summary/);
  assert.match(payablesReceivablesBlock, /empty_state/);
  assert.match(payablesReceivablesBlock, /Ainda nao existem dados suficientes|empty_state\.summary/);
  assert.match(treasuryHomeShell, /empty_state=\{quickActionRail\?\.empty_state\s+\?\?\s+\{/);
  assert.match(treasuryHomeShell, /empty_state=\{operationalPendingBlock\?\.empty_state\s+\?\?\s+\{/);
  assert.match(treasuryHomeViewModel, /empty_state/);
  assert.match(treasuryHomeViewModel, /Preparar primeiros compromissos/);
});

test("proxy and BFF routes execute real runtime logic with controlled fetch responses", async () => {
  const restoreEnv = setEnv({
    API_BASE_URL: "http://api.test",
    INTERNAL_API_AUDIENCE: "church-erp-api",
    INTERNAL_API_ISSUER: "church-erp-web",
  });
  const originalFetch = globalThis.fetch;

  globalThis.fetch = async (input, init) => {
    const url = typeof input === "string" ? input : input.toString();

    if (url === "http://web.test/api/auth/me") {
      const cookie = init?.headers?.cookie ?? "";

      if (cookie.includes("invalid-token")) {
        return new Response(
          JSON.stringify({
            message: "Sessao invalida. Entre novamente.",
          }),
          {
            status: 401,
            headers: {
              "content-type": "application/json",
            },
          },
        );
      }

      const role = cookie.includes("leadership-token") ? "leadership" : "administrator";

      return new Response(
        JSON.stringify({
          data: {
            roles: [role],
            role,
          },
        }),
        {
          status: 200,
          headers: {
            "content-type": "application/json",
          },
        },
      );
    }

    if (url === "http://api.test/api/v1/auth/me") {
      assert.equal(init?.headers instanceof Headers, true);
      assert.equal(init?.headers.get("Authorization"), "Bearer runtime-token");

      return new Response(
        JSON.stringify({
          message: "Sessao invalida. Entre novamente.",
          errors: {
            session: ["Sessao invalida. Entre novamente."],
          },
        }),
        {
          status: 401,
          headers: {
            "content-type": "application/json",
          },
        },
      );
    }

    if (url === "http://api.test/api/v1/backoffice/access/treasury") {
      assert.equal(init?.headers instanceof Headers, true);
      assert.equal(init?.headers.get("Authorization"), "Bearer runtime-token");

      return new Response(
        JSON.stringify({
          message: "Acesso liberado.",
        }),
        {
          status: 200,
          headers: {
            "content-type": "application/json",
          },
        },
      );
    }

    if (url === "http://api.test/api/v1/categories/defaults") {
      assert.equal(init?.headers instanceof Headers, true);
      assert.equal(init?.headers.get("Authorization"), "Bearer runtime-token");

      return new Response(
        JSON.stringify({
          data: {
            financial_categories: [
              {
                id: 1,
                name: "Dizimos",
                slug: "dizimos",
                kind: "income",
              },
            ],
            person_categories: [
              {
                id: 2,
                name: "Membros",
                slug: "membros",
              },
            ],
          },
        }),
        {
          status: 200,
          headers: {
            "content-type": "application/json",
          },
        },
      );
    }

    if (url === "http://api.test/api/v1/finance/categories") {
      assert.equal(init?.headers instanceof Headers, true);
      assert.equal(init?.headers.get("Authorization"), "Bearer runtime-token");

      return new Response(
        JSON.stringify({
          data: {
            financial_categories: [
              {
                id: 7,
                name: "Oferta especial",
                slug: "oferta-especial",
                kind: "income",
              },
            ],
          },
        }),
        {
          status: 200,
          headers: {
            "content-type": "application/json",
          },
        },
      );
    }

    if (url === "http://api.test/api/v1/finance/entries") {
      assert.equal(init?.method, "POST");
      assert.equal(init?.headers instanceof Headers, true);
      assert.equal(init?.headers.get("Authorization"), "Bearer runtime-token");

      const payload = JSON.parse(init?.body ?? "{}");

      assert.deepEqual(payload, {
        entry_type: "income",
        amount: "125.40",
        financial_category_id: 7,
        counterparty_id: 11,
        cost_center_name: "Cultos de domingo",
      });

      return new Response(
        JSON.stringify({
          data: {
            id: 15,
            entry_type: "income",
            amount: "125.40",
            financial_category_id: 7,
            counterparty_id: 11,
            counterparty_name: "Maria Souza",
            cost_center_name: "Cultos de domingo",
            created_at: "2026-05-06T18:30:00.000000Z",
            message: "Lancamento salvo com sucesso.",
          },
        }),
        {
          status: 201,
          headers: {
            "content-type": "application/json",
          },
        },
      );
    }

    if (url === "http://api.test/api/v1/church-users") {
      if (init?.method === "GET") {
        return new Response(
          JSON.stringify({
            data: [
              {
                membership_id: 7,
                user: {
                  id: 3,
                  name: "Maria Silva",
                  email: "admin@example.com",
                },
                membership: {
                  role: "administrator",
                  status: "active",
                },
                is_current_user: true,
              },
              {
                membership_id: 18,
                user: {
                  id: 18,
                  name: "Carlos Pereira",
                  email: "carlos@example.com",
                },
                membership: {
                  role: "treasurer",
                  status: "active",
                },
                is_current_user: false,
              },
            ],
          }),
          {
            status: 200,
            headers: {
              "content-type": "application/json",
            },
          },
        );
      }

      assert.equal(init?.method, "POST");
      assert.equal(init?.headers instanceof Headers, true);
      assert.equal(init?.headers.get("Authorization"), "Bearer runtime-token");

      const payload = JSON.parse(init?.body ?? "{}");

      assert.deepEqual(payload, {
        name: "Carlos Pereira",
        email: "carlos@example.com",
        password: "secret-password", // pragma: allowlist secret
        password_confirmation: "secret-password", // pragma: allowlist secret
        role: "treasurer",
      });

      return new Response(
        JSON.stringify({
          data: {
            membership_id: 18,
            user: {
              id: 18,
              name: "Carlos Pereira",
              email: "carlos@example.com",
            },
            membership: {
              church_id: 7,
              role: "treasurer",
              status: "active",
            },
            is_current_user: false,
            action: "created",
            message: "Usuario cadastrado com sucesso.",
          },
        }),
        {
          status: 201,
          headers: {
            "content-type": "application/json",
          },
        },
      );
    }

    if (url === "http://api.test/api/v1/church-users/18") {
      assert.equal(init?.method, "PATCH");
      assert.equal(init?.headers instanceof Headers, true);
      assert.equal(init?.headers.get("Authorization"), "Bearer runtime-token");

      const payload = JSON.parse(init?.body ?? "{}");

      assert.deepEqual(payload, {
        role: "leadership",
        status: "inactive",
      });

      return new Response(
        JSON.stringify({
          data: {
            membership_id: 18,
            user: {
              id: 18,
              name: "Carlos Pereira",
              email: "carlos@example.com",
            },
            membership: {
              role: "leadership",
              status: "inactive",
            },
            is_current_user: false,
            action: "updated",
            message: "Usuario atualizado com sucesso.",
          },
        }),
        {
          status: 200,
          headers: {
            "content-type": "application/json",
          },
        },
      );
    }

    throw new Error(`Unexpected fetch: ${url}`);
  };

  try {
    const { config: proxyConfig, proxy } = await import("../src/proxy.ts");
    const { unstable_doesMiddlewareMatch } = await import(
      "next/experimental/testing/server.js"
    );
    const { GET: authMeGET } = await import("../src/app/api/auth/me/route.ts");
    const { GET: backofficeAccessGET } = await import("../src/app/api/backoffice/access/[area]/route.ts");
    const { GET: categoryDefaultsGET } = await import(
      "../src/app/api/categories/defaults/route.ts"
    );
    const { GET: financeCategoriesGET } = await import(
      "../src/app/api/finance/categories/route.ts"
    );
    const { GET: adminUsersGET, POST: adminUsersPOST } = await import(
      "../src/app/api/admin/users/route.ts"
    );
    const { PATCH: adminUsersPATCH } = await import(
      "../src/app/api/admin/users/[id]/route.ts"
    );
    const { POST: financeEntriesPOST } = await import(
      "../src/app/api/finance/entries/route.ts"
    );

    const unauthenticatedRootProxyResponse = await proxy(createNextLikeRequest("/"));
    const unauthenticatedPageProxyResponse = await proxy(
      createNextLikeRequest("/pagina-publica"),
    );
    const unauthenticatedDeepLinkProxyResponse = await proxy(
      createNextLikeRequest("/secretaria?people=pending"),
    );
    const loginProxyResponse = await proxy(createNextLikeRequest("/login"));
    const onboardingProxyResponse = await proxy(createNextLikeRequest("/onboarding"));
    const logoutProxyResponse = await proxy(createNextLikeRequest("/logout"));
    const termsProxyResponse = await proxy(createNextLikeRequest("/termos-de-responsabilidade"));
    const loginHelpProxyResponse = await proxy(createNextLikeRequest("/login-help"));
    const invalidSessionRootProxyResponse = await proxy(
      createNextLikeRequest("/", "invalid-token"),
    );
    const allowedProxyResponse = await proxy(createNextLikeRequest("/treasury", "runtime-token"));
    const deniedProxyResponse = await proxy(createNextLikeRequest("/treasury", "leadership-token"));
    const authMeResponse = await authMeGET(
      new Request("http://web.test/api/auth/me", {
        headers: {
          cookie: `${AUTH_SESSION_COOKIE_NAME}=runtime-token`,
        },
      }),
    );
    const accessResponse = await backofficeAccessGET(
      new Request("http://web.test/api/backoffice/access/treasury", {
        headers: {
          cookie: `${AUTH_SESSION_COOKIE_NAME}=runtime-token`,
        },
      }),
      {
        params: {
          area: "treasury",
        },
      },
    );
    const categoryDefaultsResponse = await categoryDefaultsGET(
      new Request("http://web.test/api/categories/defaults", {
        headers: {
          cookie: `${AUTH_SESSION_COOKIE_NAME}=runtime-token`,
        },
      }),
    );
    const financeCategoriesResponse = await financeCategoriesGET(
      new Request("http://web.test/api/finance/categories", {
        headers: {
          cookie: `${AUTH_SESSION_COOKIE_NAME}=runtime-token`,
        },
      }),
    );
    const adminUsersListResponse = await adminUsersGET(
      new Request("http://web.test/api/admin/users", {
        headers: {
          cookie: `${AUTH_SESSION_COOKIE_NAME}=runtime-token`,
        },
      }),
    );
    const financeEntriesResponse = await financeEntriesPOST(
      new Request("http://web.test/api/finance/entries", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          cookie: `${AUTH_SESSION_COOKIE_NAME}=runtime-token`,
        },
        body: JSON.stringify({
          entry_type: "income",
          amount: "125.40",
          financial_category_id: 7,
          counterparty_id: 11,
          cost_center_name: "Cultos de domingo",
        }),
      }),
    );
    const adminUsersResponse = await adminUsersPOST(
      new Request("http://web.test/api/admin/users", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          cookie: `${AUTH_SESSION_COOKIE_NAME}=runtime-token`,
        },
        body: JSON.stringify({
          name: "Carlos Pereira",
          email: "carlos@example.com",
          password: "secret-password", // pragma: allowlist secret
          password_confirmation: "secret-password", // pragma: allowlist secret
          role: "treasurer",
        }),
      }),
    );
    const adminUsersPatchResponse = await adminUsersPATCH(
      new Request("http://web.test/api/admin/users/18", {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          cookie: `${AUTH_SESSION_COOKIE_NAME}=runtime-token`,
        },
        body: JSON.stringify({
          role: "leadership",
          status: "inactive",
        }),
      }),
      {
        params: {
          id: "18",
        },
      },
    );

    assert.equal(unauthenticatedRootProxyResponse.status, 307);
    assert.equal(
      unauthenticatedRootProxyResponse.headers.get("location"),
      "http://web.test/login?next=%2F",
    );
    assert.equal(unauthenticatedPageProxyResponse.status, 307);
    assert.equal(
      unauthenticatedPageProxyResponse.headers.get("location"),
      "http://web.test/login?next=%2Fpagina-publica",
    );
    assert.equal(unauthenticatedDeepLinkProxyResponse.status, 307);
    assert.equal(
      unauthenticatedDeepLinkProxyResponse.headers.get("location"),
      "http://web.test/login?next=%2Fsecretaria%3Fpeople%3Dpending",
    );
    assert.equal(loginProxyResponse.status, 200);
    assert.equal(onboardingProxyResponse.status, 200);
    assert.equal(logoutProxyResponse.status, 200);
    assert.equal(termsProxyResponse.status, 200);
    assert.equal(loginHelpProxyResponse.status, 307);
    assert.equal(invalidSessionRootProxyResponse.status, 307);
    assert.equal(
      invalidSessionRootProxyResponse.headers.get("location"),
      "http://web.test/login?next=%2F",
    );
    assert.match(
      invalidSessionRootProxyResponse.headers.get("set-cookie") ?? "",
      /Max-Age=0/,
    );
    assert.equal(allowedProxyResponse.status, 200);
    assert.equal(deniedProxyResponse.status, 307);
    assert.equal(
      deniedProxyResponse.headers.get("location"),
      "http://web.test/acesso-negado?area=treasury&from=%2Ftreasury",
    );
    assert.equal(
      unstable_doesMiddlewareMatch({
        config: proxyConfig,
        url: "http://web.test/secretaria",
      }),
      true,
    );
    assert.equal(
      unstable_doesMiddlewareMatch({
        config: proxyConfig,
        url: "http://web.test/api/auth/me",
      }),
      false,
    );
    assert.equal(
      unstable_doesMiddlewareMatch({
        config: proxyConfig,
        url: "http://web.test/_next/static/chunks/app.js",
      }),
      false,
    );
    assert.equal(
      unstable_doesMiddlewareMatch({
        config: proxyConfig,
        url: "http://web.test/next.svg",
      }),
      false,
    );
    assert.equal(
      unstable_doesMiddlewareMatch({
        config: proxyConfig,
        url: "http://web.test/robots.txt",
      }),
      false,
    );

    assert.equal(authMeResponse.status, 401);
    assert.deepEqual(await authMeResponse.json(), {
      message: "Sessao invalida. Entre novamente.",
    });

    assert.equal(accessResponse.status, 200);
    assert.deepEqual(await accessResponse.json(), {
      message: "Acesso liberado.",
    });

    assert.equal(categoryDefaultsResponse.status, 200);
    assert.deepEqual(await categoryDefaultsResponse.json(), {
      data: {
        financial_categories: [
          {
            id: 1,
            name: "Dizimos",
            slug: "dizimos",
            kind: "income",
          },
        ],
        person_categories: [
          {
            id: 2,
            name: "Membros",
            slug: "membros",
          },
        ],
      },
    });

    assert.equal(financeCategoriesResponse.status, 200);
    assert.deepEqual(await financeCategoriesResponse.json(), {
      data: {
        financial_categories: [
          {
            id: 7,
            name: "Oferta especial",
            slug: "oferta-especial",
            kind: "income",
          },
        ],
      },
    });

    assert.equal(adminUsersListResponse.status, 200);
    assert.deepEqual(await adminUsersListResponse.json(), {
      data: [
        {
          membership_id: 7,
          user: {
            id: 3,
            name: "Maria Silva",
            email: "admin@example.com",
          },
          membership: {
            role: "administrator",
            status: "active",
          },
          is_current_user: true,
        },
        {
          membership_id: 18,
          user: {
            id: 18,
            name: "Carlos Pereira",
            email: "carlos@example.com",
          },
          membership: {
            role: "treasurer",
            status: "active",
          },
          is_current_user: false,
        },
      ],
    });

    assert.equal(financeEntriesResponse.status, 201);
    assert.deepEqual(await financeEntriesResponse.json(), {
      data: {
        id: 15,
        entry_type: "income",
        amount: "125.40",
        financial_category_id: 7,
        counterparty_id: 11,
        counterparty_name: "Maria Souza",
        cost_center_name: "Cultos de domingo",
        created_at: "2026-05-06T18:30:00.000000Z",
        message: "Lancamento salvo com sucesso.",
      },
    });

    assert.equal(adminUsersResponse.status, 201);
    assert.deepEqual(await adminUsersResponse.json(), {
      data: {
        membership_id: 18,
        user: {
          id: 18,
          name: "Carlos Pereira",
          email: "carlos@example.com",
        },
        membership: {
          church_id: 7,
          role: "treasurer",
          status: "active",
        },
        is_current_user: false,
        action: "created",
        message: "Usuario cadastrado com sucesso.",
      },
    });

    assert.equal(adminUsersPatchResponse.status, 200);
    assert.deepEqual(await adminUsersPatchResponse.json(), {
      data: {
        membership_id: 18,
        user: {
          id: 18,
          name: "Carlos Pereira",
          email: "carlos@example.com",
        },
        membership: {
          role: "leadership",
          status: "inactive",
        },
        is_current_user: false,
        action: "updated",
        message: "Usuario atualizado com sucesso.",
      },
    });
  } finally {
    globalThis.fetch = originalFetch;
    restoreEnv();
  }
});
