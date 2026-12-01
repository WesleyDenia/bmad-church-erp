import type {
  ChurchUserListItem,
  ChurchUserRole,
  ChurchUserStatus,
} from "@/features/church-users/contracts";

export type ChurchUserGridColumn = "name" | "email" | "role" | "status";
export type ChurchUserGridSortDirection = "asc" | "desc";
export type ChurchUserGridFilters = Record<ChurchUserGridColumn, string>;
export type ChurchUserGridDrafts = Record<
  number,
  { role: ChurchUserRole; status: ChurchUserStatus }
>;

export const emptyChurchUserGridFilters: ChurchUserGridFilters = {
  name: "",
  email: "",
  role: "",
  status: "",
};

export const churchUserGridPageSize = 10;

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

function normalizeSearchValue(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR");
}

function columnValue(
  user: ChurchUserListItem,
  drafts: ChurchUserGridDrafts,
  column: ChurchUserGridColumn,
): string {
  const draft = drafts[user.membership_id];

  switch (column) {
    case "name":
      return user.user.name;
    case "email":
      return user.user.email;
    case "role":
      return roleLabel(draft?.role ?? user.membership.role);
    case "status":
      return statusLabel(draft?.status ?? user.membership.status);
  }
}

function filterValue(
  user: ChurchUserListItem,
  drafts: ChurchUserGridDrafts,
  column: ChurchUserGridColumn,
): string[] {
  const draft = drafts[user.membership_id];

  if (column === "role") {
    const role = draft?.role ?? user.membership.role;

    return [role, roleLabel(role)];
  }

  if (column === "status") {
    const status = draft?.status ?? user.membership.status;

    return [status, statusLabel(status)];
  }

  return [columnValue(user, drafts, column)];
}

export function filterAndSortChurchUsers(
  users: ChurchUserListItem[],
  drafts: ChurchUserGridDrafts,
  filters: ChurchUserGridFilters,
  sortColumn: ChurchUserGridColumn,
  sortDirection: ChurchUserGridSortDirection,
): ChurchUserListItem[] {
  return users
    .filter((user) =>
      (Object.keys(filters) as ChurchUserGridColumn[]).every((column) =>
        filterValue(user, drafts, column).some((value) =>
          normalizeSearchValue(value).includes(
            normalizeSearchValue(filters[column].trim()),
          ),
        ),
      ),
    )
    .sort((firstUser, secondUser) => {
      const comparison = columnValue(firstUser, drafts, sortColumn).localeCompare(
        columnValue(secondUser, drafts, sortColumn),
        "pt-BR",
        { sensitivity: "base" },
      );

      return sortDirection === "asc" ? comparison : -comparison;
    });
}

export function paginateChurchUsers(
  users: ChurchUserListItem[],
  page: number,
  pageSize = churchUserGridPageSize,
): ChurchUserListItem[] {
  return users.slice((page - 1) * pageSize, page * pageSize);
}
