"use client";

import { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { DataGrid } from "@/components/ui/data-grid";
import { RowActions } from "@/components/ui/row-actions";
import { DeleteConfirmation } from "@/components/ui/delete-confirmation";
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
import { TableCell } from "@/components/ui/table";
import { Select } from "@/components/ui/select";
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
    ? "border-[color:var(--color-success-border)] bg-[color:var(--color-success-surface)] text-[color:var(--color-success)]"
    : "border-[color:var(--color-error-border)] bg-[color:var(--color-error-surface)] text-[color:var(--color-error)]";
}

function badgeTone(kind: "role" | "status", value: string): string {
  if (kind === "status") {
    return value === "active"
      ? "border-[color:var(--color-success-border)] bg-[color:var(--color-success-surface)] text-[color:var(--color-success)]"
      : "border-[color:var(--color-warning-border)] bg-[color:var(--color-warning-surface)] text-[color:var(--color-warning)]";
  }

  return value === "administrator"
    ? "border-[color:var(--color-border-accent)] bg-[color:var(--color-accent-soft-surface)] text-[color:var(--color-accent)]"
    : "border-[color:var(--color-border)] bg-[color:var(--color-neutral-surface)] text-[color:var(--color-muted)]";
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
  const [deletingUser, setDeletingUser] = useState<ChurchUserListItem | null>(null);
  const [deletePending, setDeletePending] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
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

  async function deleteUser() {
    if (!deletingUser) return;
    setDeletePending(true); setDeleteError(null);
    try {
      const response = await fetch(`/api/admin/users/${deletingUser.membership_id}`, { method: "DELETE" });
      const body = await response.json() as { message?: string };
      if (!response.ok) throw new Error(body.message ?? "Não foi possível excluir o usuário.");
      setUsers((current) => current.filter((user) => user.membership_id !== deletingUser.membership_id));
      setStatus("success_updated"); setFeedback(body.message ?? "Acesso excluído."); setDeletingUser(null);
    } catch (error) { setDeleteError(error instanceof Error ? error.message : "Não foi possível excluir o usuário."); }
    finally { setDeletePending(false); }
  }

  const operationalUsersCount = users.filter(
    (user) => user.membership.role !== "administrator",
  ).length;

  return (
    <section className="rounded-[2rem] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-8 shadow-[0_20px_60px_var(--color-shadow)]">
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
        <div className="mt-6 rounded-[1.5rem] border border-[color:var(--color-divider-accent)] bg-[color:var(--color-accent-soft-surface)] px-5 py-4 text-sm text-[color:var(--color-accent)]">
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

      <DataGrid
        columns={[
          { key: "name", label: "Nome" }, { key: "email", label: "Email" },
          { key: "role", label: "Perfil" }, { key: "status", label: "Status" },
        ]}
        rows={visibleUsers} rowKey={(user) => user.membership_id} sortColumn={sortColumn} sortDirection={sortDirection} onSort={toggleSort}
        page={activePage} totalPages={totalPages} totalRows={displayedUsers.length} onPageChange={setCurrentPage}
        emptyMessage={initialStatus === "server_error" ? "Nao foi possivel carregar os usuarios agora. Tente novamente." : "Nenhum usuario corresponde aos filtros informados."}
        renderCells={(user) => <>
                  <TableCell className="font-semibold text-[color:var(--color-foreground)]">
                    <div className="flex flex-wrap items-center gap-2">
                      {user.user.name}
                      {user.is_current_user ? (
                        <span className="rounded-full border border-[color:var(--color-border-accent)] bg-[color:var(--color-accent-soft-surface)] px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[color:var(--color-accent)]">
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
          <TableCell className="text-right">{user.membership.role === "administrator" ? <span className="text-sm text-[color:var(--color-muted)]">Somente leitura</span> : <RowActions label={user.user.name} onEdit={() => setEditingUser(user)} onDelete={() => { setDeleteError(null); setDeletingUser(user); }} />}</TableCell>
        </>}
      />
      <DeleteConfirmation open={deletingUser !== null} onOpenChange={(open) => { if (!open) setDeletingUser(null); }} description={`Deseja realmente excluir o acesso de ${deletingUser?.user.name ?? ""} desta igreja?`} onConfirm={() => void deleteUser()} pending={deletePending} error={deleteError} />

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
