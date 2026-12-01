"use client";

import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, Plus } from "lucide-react";
import { ChurchUserCreateForm } from "@/components/operational/church-user-create-form";
import { ChurchUserEditForm } from "@/components/operational/church-user-edit-form";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import { Select } from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  emptyChurchUserGridFilters,
  filterAndSortChurchUsers,
  paginateChurchUsers,
  churchUserGridPageSize,
  type ChurchUserGridColumn,
  type ChurchUserGridFilters,
  type ChurchUserGridSortDirection,
} from "@/features/church-users/user-grid";
import type {
  ChurchUserListItem,
  ChurchUserStatus,
  UpdateChurchUserResponse,
} from "@/features/church-users/contracts";

type ManagementStatus =
  | "ready"
  | "empty_operational_users"
  | "success_created"
  | "success_updated"
  | "server_error";

type ChurchUserManagementPanelProps = {
  initialUsers: ChurchUserListItem[];
  initialStatus?: ManagementStatus;
  initialMessage?: string | null;
};

function deriveInitialStatus(users: ChurchUserListItem[]): ManagementStatus {
  return users.some((user) => user.membership.role !== "administrator")
    ? "ready"
    : "empty_operational_users";
}

function roleLabel(role: ChurchUserListItem["membership"]["role"]): string {
  switch (role) {
    case "administrator":
      return "Administracao";
    case "treasurer":
      return "Tesouraria";
    case "secretary":
      return "Secretaria";
    case "leadership":
      return "Lideranca";
  }
}

function statusLabel(status: ChurchUserStatus): string {
  return status === "active" ? "Ativo" : "Inativo";
}

function feedbackTone(status: ManagementStatus): string {
  return status === "success_created" || status === "success_updated"
    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
    : "border-[rgba(153,27,27,0.18)] bg-red-50 text-red-800";
}

function badgeTone(kind: "role" | "status", value: string): string {
  if (kind === "status") {
    return value === "active"
      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
      : "border-amber-200 bg-amber-50 text-amber-800";
  }

  return value === "administrator"
    ? "border-[rgba(15,118,110,0.18)] bg-teal-50 text-teal-800"
    : "border-[rgba(30,41,59,0.08)] bg-slate-100 text-slate-700";
}

export function ChurchUserManagementPanel({
  initialUsers,
  initialStatus,
  initialMessage = null,
}: ChurchUserManagementPanelProps) {
  const [users, setUsers] = useState(initialUsers);
  const [status, setStatus] = useState<ManagementStatus>(
    initialStatus ?? deriveInitialStatus(initialUsers),
  );
  const [feedback, setFeedback] = useState<string | null>(initialMessage);
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [editingUser, setEditingUser] = useState<ChurchUserListItem | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [filters, setFilters] = useState<ChurchUserGridFilters>(
    emptyChurchUserGridFilters,
  );
  const [sortColumn, setSortColumn] = useState<ChurchUserGridColumn>("name");
  const [sortDirection, setSortDirection] =
    useState<ChurchUserGridSortDirection>("asc");
  const [currentPage, setCurrentPage] = useState(1);

  const displayedUsers = useMemo(
    () => filterAndSortChurchUsers(users, {}, filters, sortColumn, sortDirection),
    [filters, sortColumn, sortDirection, users],
  );
  const totalPages = Math.max(
    1,
    Math.ceil(displayedUsers.length / churchUserGridPageSize),
  );
  const activePage = Math.min(currentPage, totalPages);
  const visibleUsers = useMemo(
    () => paginateChurchUsers(displayedUsers, activePage),
    [activePage, displayedUsers],
  );

  function updateFilter(column: ChurchUserGridColumn, value: string) {
    setFilters((current) => ({ ...current, [column]: value }));
    setCurrentPage(1);
  }

  function toggleSort(column: ChurchUserGridColumn) {
    if (sortColumn === column) {
      setSortDirection((current) => (current === "asc" ? "desc" : "asc"));
      setCurrentPage(1);
      return;
    }

    setSortColumn(column);
    setSortDirection("asc");
    setCurrentPage(1);
  }

  function handleUserCreated(createdUser: ChurchUserListItem & { message: string }) {
    setUsers((current) => [...current, createdUser]);
    setFilters(emptyChurchUserGridFilters);
    setStatus("success_created");
    setFeedback(createdUser.message);
    setIsCreateDialogOpen(false);
    setCurrentPage(1);
  }

  function handleUserUpdated(updatedUser: UpdateChurchUserResponse["data"]) {
    setUsers((current) =>
      current.map((user) =>
        user.membership_id === updatedUser.membership_id ? updatedUser : user,
      ),
    );
    setStatus("success_updated");
    setFeedback(updatedUser.message);
    setEditingUser(null);
  }

  const operationalUsersCount = users.filter(
    (user) => user.membership.role !== "administrator",
  ).length;

  return (
    <section className="rounded-[2rem] border border-[color:var(--color-border)] bg-white/90 p-8 shadow-[0_20px_60px_rgba(30,41,59,0.08)]">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
        <p className="text-sm font-semibold uppercase tracking-[0.24em] text-[color:var(--color-accent)]">
          Gestao de acessos
        </p>

        <Dialog
          open={isCreateDialogOpen}
          onOpenChange={(open) => {
            if (open || !isCreating) {
              setIsCreateDialogOpen(open);
            }
          }}
        >
          <DialogTrigger asChild>
            <Button type="button" className="rounded-[1.25rem]">
              <Plus aria-hidden="true" />
              Novo
            </Button>
          </DialogTrigger>
          <DialogContent className="max-h-[calc(100dvh-2rem)] max-w-2xl overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Novo usuario</DialogTitle>
              <DialogDescription className="sr-only">
                Cadastro de um novo usuario do sistema.
              </DialogDescription>
            </DialogHeader>
            <div className="mt-6">
              <ChurchUserCreateForm
                onUserCreated={handleUserCreated}
                onCancel={() => setIsCreateDialogOpen(false)}
                onPendingChange={setIsCreating}
              />
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {feedback ? (
        <div
          className={"mt-6 rounded-[1.5rem] border px-4 py-3 text-sm " + feedbackTone(status)}
        >
          {feedback}
        </div>
      ) : null}

      {initialStatus !== "server_error" && operationalUsersCount === 0 ? (
        <div className="mt-6 rounded-[1.5rem] border border-[rgba(15,118,110,0.12)] bg-teal-50/70 px-5 py-4 text-sm text-teal-900">
          Ainda nao ha usuarios operacionais alem da administracao atual. Use Novo
          para liberar o primeiro acesso de trabalho.
        </div>
      ) : null}

      <div className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <div>
          <Label htmlFor="church-user-filter-name">Nome</Label>
          <Input
            id="church-user-filter-name"
            value={filters.name}
            onChange={(event) => updateFilter("name", event.target.value)}
            placeholder="Filtrar por nome"
          />
        </div>

        <div>
          <Label htmlFor="church-user-filter-email">Email</Label>
          <Input
            id="church-user-filter-email"
            value={filters.email}
            onChange={(event) => updateFilter("email", event.target.value)}
            placeholder="Filtrar por email"
          />
        </div>

        <div>
          <Label htmlFor="church-user-filter-role">Perfil</Label>
          <Select
            id="church-user-filter-role"
            value={filters.role}
            onChange={(event) => updateFilter("role", event.target.value)}
          >
            <option value="">Selecione</option>
            <option value="administrator">Administracao</option>
            <option value="treasurer">Tesouraria</option>
            <option value="secretary">Secretaria</option>
            <option value="leadership">Lideranca</option>
          </Select>
        </div>

        <div>
          <Label htmlFor="church-user-filter-status">Status</Label>
          <Select
            id="church-user-filter-status"
            value={filters.status}
            onChange={(event) => updateFilter("status", event.target.value)}
          >
            <option value="">Selecione</option>
            <option value="active">Ativo</option>
            <option value="inactive">Inativo</option>
          </Select>
        </div>
      </div>

      <div className="mt-6 overflow-hidden rounded-[1.5rem] border border-[color:var(--color-border)]">
        <Table>
          <TableHeader className="bg-[color:var(--color-surface-muted)]">
            <TableRow>
              {([
                ["name", "Nome"],
                ["email", "Email"],
                ["role", "Perfil"],
                ["status", "Status"],
              ] as Array<[ChurchUserGridColumn, string]>).map(([column, label]) => (
                <TableHead
                  key={column}
                  aria-sort={
                    sortColumn === column
                      ? sortDirection === "asc"
                        ? "ascending"
                        : "descending"
                      : "none"
                  }
                >
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="-ml-3 h-8 px-3 text-xs uppercase tracking-[0.12em] text-[color:var(--color-muted)]"
                    onClick={() => toggleSort(column)}
                  >
                    {label}
                    {sortColumn !== column ? (
                      <ArrowUpDown aria-hidden="true" />
                    ) : sortDirection === "asc" ? (
                      <ArrowUp aria-hidden="true" />
                    ) : (
                      <ArrowDown aria-hidden="true" />
                    )}
                  </Button>
                </TableHead>
              ))}
              <TableHead className="text-right">Acoes</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {displayedUsers.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={5}
                  className="py-10 text-center text-[color:var(--color-muted)]"
                >
                  {initialStatus === "server_error"
                    ? "Nao foi possivel carregar os usuarios agora. Tente novamente."
                    : "Nenhum usuario corresponde aos filtros informados."}
                </TableCell>
              </TableRow>
            ) : null}

            {visibleUsers.map((user, index) => {
              const isAdminMembership = user.membership.role === "administrator";

              return (
                <TableRow
                  key={user.membership_id}
                  className={
                    index % 2 === 1
                      ? "bg-[color:var(--color-surface-muted)]/70"
                      : "bg-white"
                  }
                >
                  <TableCell className="font-semibold text-[color:var(--color-foreground)]">
                    <div className="flex flex-wrap items-center gap-2">
                      {user.user.name}
                      {user.is_current_user ? (
                        <span className="rounded-full border border-[rgba(15,118,110,0.18)] bg-teal-50 px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-teal-800">
                          Sua sessao
                        </span>
                      ) : null}
                    </div>
                  </TableCell>
                  <TableCell className="text-[color:var(--color-muted)]">
                    {user.user.email}
                  </TableCell>
                  <TableCell>
                    <span
                      className={
                        "rounded-full border px-3 py-1 text-xs font-semibold uppercase tracking-[0.14em] " +
                        badgeTone("role", user.membership.role)
                      }
                    >
                      {roleLabel(user.membership.role)}
                    </span>
                  </TableCell>
                  <TableCell>
                    <span
                      className={
                        "rounded-full border px-3 py-1 text-xs font-semibold uppercase tracking-[0.14em] " +
                        badgeTone("status", user.membership.status)
                      }
                    >
                      {statusLabel(user.membership.status)}
                    </span>
                  </TableCell>
                  <TableCell className="text-right">
                    {isAdminMembership ? (
                      <span className="text-sm text-[color:var(--color-muted)]">
                        Somente leitura
                      </span>
                    ) : (
                      <Button type="button" size="sm" onClick={() => setEditingUser(user)}>
                        Editar
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      {displayedUsers.length > 0 ? (
        <div className="mt-5 flex justify-end">
          <Pagination className="mx-0 w-auto">
            <PaginationContent>
              <PaginationItem>
                <PaginationPrevious
                  disabled={activePage === 1}
                  onClick={() => setCurrentPage((page) => page - 1)}
                />
              </PaginationItem>
              {Array.from({ length: totalPages }, (_, index) => index + 1).map((page) => (
                <PaginationItem key={page}>
                  <PaginationLink
                    isActive={page === activePage}
                    onClick={() => setCurrentPage(page)}
                  >
                    {page}
                  </PaginationLink>
                </PaginationItem>
              ))}
              <PaginationItem>
                <PaginationNext
                  disabled={activePage === totalPages}
                  onClick={() => setCurrentPage((page) => page + 1)}
                />
              </PaginationItem>
            </PaginationContent>
          </Pagination>
        </div>
      ) : null}

      <Dialog
        open={editingUser !== null}
        onOpenChange={(open) => {
          if (!open && !isEditing) {
            setEditingUser(null);
          }
        }}
      >
        <DialogContent className="max-h-[calc(100dvh-2rem)] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Editar usuario</DialogTitle>
            <DialogDescription className="sr-only">
              Edite os dados e o acesso do usuario selecionado.
            </DialogDescription>
          </DialogHeader>
          {editingUser ? (
            <div className="mt-6">
              <ChurchUserEditForm
                key={editingUser.membership_id}
                user={editingUser}
                onUserUpdated={handleUserUpdated}
                onCancel={() => setEditingUser(null)}
                onPendingChange={setIsEditing}
              />
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </section>
  );
}
