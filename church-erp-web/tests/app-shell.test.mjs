import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  getAppPageTitle,
  getAccessibleAppAreaLinks,
  isPublicAppRoute,
} from "../src/features/app-shell/navigation-policy.js";

function readSource(relativePath) {
  return readFileSync(new URL(relativePath, import.meta.url), "utf8");
}

test("app shell keeps page titles and sidebar access aligned with routes and roles", () => {
  assert.equal(getAppPageTitle("/"), "Inicio");
  assert.equal(getAppPageTitle("/secretaria/pessoas"), "Pessoas");
  assert.equal(getAppPageTitle("/secretaria/membros/32/editar"), "Editar membro");
  assert.equal(getAppPageTitle("/secretaria/visitantes/novo"), "Novo visitante");
  assert.equal(getAppPageTitle("/admin/users"), "Usuarios do sistema");
  assert.equal(getAppPageTitle("/secretaria/rotina-nova"), "Rotina Nova");
  assert.equal(isPublicAppRoute("/login"), true);
  assert.equal(isPublicAppRoute("/onboarding/confirmar"), true);
  assert.equal(isPublicAppRoute("/secretaria"), false);

  assert.deepEqual(
    getAccessibleAppAreaLinks("treasurer").map((link) => link.href),
    ["/treasury"],
  );
  assert.deepEqual(
    getAccessibleAppAreaLinks("administrator").map((link) => link.href),
    [
      "/treasury",
      "/secretaria",
      "/leadership",
      "/communications",
      "/admin/users",
    ],
  );
});

test("app shell presents account information and logout in the header", () => {
  const shellSource = readSource("../src/components/operational/app-shell.tsx");
  const rootLayoutSource = readSource("../src/app/layout.tsx");
  const homeSource = readSource("../src/app/page.tsx");

  assert.match(shellSource, /getAccessibleAppAreaLinks/);
  assert.match(shellSource, /isDesktopMenuCollapsed/);
  assert.match(shellSource, /DialogContent/);
  assert.match(shellSource, /<DialogTitle className="sr-only">Areas do sistema<\/DialogTitle>/);
  assert.match(shellSource, /max-w-\[calc\(100%-4\.5rem\)\]/);
  assert.match(shellSource, /getAppPageTitle/);
  assert.match(shellSource, /<header/);
  assert.match(shellSource, /<AccountSummary/);
  assert.match(shellSource, /href="\/logout"/);
  assert.match(shellSource, /aria-label="Abrir menu"/);
  assert.match(shellSource, /Nao foi possivel confirmar a sua sessao/);
  assert.match(rootLayoutSource, /<AppShell>\{children\}<\/AppShell>/);
  assert.doesNotMatch(homeSource, /AppShellCard/);
});
