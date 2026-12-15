"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import type {
  ChurchUserErrorResponse,
  ChurchUserListItem,
  ChurchUserRole,
  ChurchUserStatus,
  UpdateChurchUserPayload,
  UpdateChurchUserResponse,
} from "@/features/church-users/contracts";

type FieldErrors = NonNullable<ChurchUserErrorResponse["errors"]>;

type ChurchUserEditFormProps = {
  user: ChurchUserListItem;
  onUserUpdated: (user: UpdateChurchUserResponse["data"]) => void;
  onCancel: () => void;
  onPendingChange: (isPending: boolean) => void;
};

const roleOptions: Array<{ label: string; value: ChurchUserRole }> = [
  { label: "Tesouraria", value: "treasurer" },
  { label: "Secretaria", value: "secretary" },
  { label: "Lideranca", value: "leadership" },
];

const statusOptions: Array<{ label: string; value: ChurchUserStatus }> = [
  { label: "Ativo", value: "active" },
  { label: "Inativo", value: "inactive" },
];

export function ChurchUserEditForm({
  user,
  onUserUpdated,
  onCancel,
  onPendingChange,
}: ChurchUserEditFormProps) {
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [payload, setPayload] = useState<
    Required<Omit<UpdateChurchUserPayload, "password" | "password_confirmation">> & {
      password: string;
      password_confirmation: string;
    }
  >({
    name: user.user.name,
    email: user.user.email,
    role: user.membership.role as ChurchUserRole,
    status: user.membership.status,
    password: "",
    password_confirmation: "",
  });

  function updateField<K extends keyof typeof payload>(field: K, value: (typeof payload)[K]) {
    setPayload((current) => ({ ...current, [field]: value }));
    setFieldErrors((current) => ({ ...current, [field]: undefined, payload: undefined }));
    setFeedback(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSaving(true);
    setFeedback(null);
    setFieldErrors({});
    onPendingChange(true);

    const requestPayload: UpdateChurchUserPayload = {
      name: payload.name.trim(),
      email: payload.email.trim().toLowerCase(),
      role: payload.role,
      status: payload.status,
    };

    if (payload.password !== "") {
      requestPayload.password = payload.password;
      requestPayload.password_confirmation = payload.password_confirmation;
    }

    try {
      const response = await fetch("/api/admin/users/" + user.membership_id, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestPayload),
      });
      const body = (await response.json()) as
        | UpdateChurchUserResponse
        | ChurchUserErrorResponse;

      if (!response.ok) {
        const errorBody = body as ChurchUserErrorResponse;
        setFieldErrors(errorBody.errors ?? {});
        setFeedback(errorBody.message);
        return;
      }

      onUserUpdated((body as UpdateChurchUserResponse).data);
    } catch {
      setFeedback("Nao foi possivel atualizar o usuario agora. Tente novamente.");
    } finally {
      setIsSaving(false);
      onPendingChange(false);
    }
  }

  return (
    <form className="grid gap-6 md:grid-cols-2" onSubmit={handleSubmit}>
      {feedback ? (
        <div className="rounded-[1.5rem] border border-[color:var(--color-error-border)] bg-[color:var(--color-error-surface)] px-4 py-3 text-sm text-[color:var(--color-error)] md:col-span-2">
          {feedback}
        </div>
      ) : null}

      <div className="md:col-span-2">
        <Label htmlFor="edit-church-user-name">Nome</Label>
        <Input id="edit-church-user-name" value={payload.name} disabled={isSaving} onChange={(event) => updateField("name", event.target.value)} />
        {fieldErrors.name?.length ? <p className="mt-2 text-sm font-medium text-[color:var(--color-error)]">{fieldErrors.name[0]}</p> : null}
      </div>

      <div>
        <Label htmlFor="edit-church-user-email">Email</Label>
        <Input id="edit-church-user-email" type="email" value={payload.email} disabled={isSaving} onChange={(event) => updateField("email", event.target.value)} />
        {fieldErrors.email?.length ? <p className="mt-2 text-sm font-medium text-[color:var(--color-error)]">{fieldErrors.email[0]}</p> : null}
      </div>

      <div>
        <Label htmlFor="edit-church-user-role">Perfil</Label>
        <Select id="edit-church-user-role" value={payload.role} disabled={isSaving} onChange={(event) => updateField("role", event.target.value as ChurchUserRole)}>
          {roleOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </Select>
        {fieldErrors.role?.length ? <p className="mt-2 text-sm font-medium text-[color:var(--color-error)]">{fieldErrors.role[0]}</p> : null}
      </div>

      <div>
        <Label htmlFor="edit-church-user-status">Status</Label>
        <Select id="edit-church-user-status" value={payload.status} disabled={isSaving} onChange={(event) => updateField("status", event.target.value as ChurchUserStatus)}>
          {statusOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </Select>
        {fieldErrors.status?.length ? <p className="mt-2 text-sm font-medium text-[color:var(--color-error)]">{fieldErrors.status[0]}</p> : null}
      </div>

      <div>
        <Label htmlFor="edit-church-user-password">Nova senha</Label>
        <Input id="edit-church-user-password" type="password" value={payload.password} disabled={isSaving} onChange={(event) => updateField("password", event.target.value)} />
        {fieldErrors.password?.length ? <p className="mt-2 text-sm font-medium text-[color:var(--color-error)]">{fieldErrors.password[0]}</p> : null}
      </div>

      <div className="md:col-span-2">
        <Label htmlFor="edit-church-user-password-confirmation">Confirmar nova senha</Label>
        <Input id="edit-church-user-password-confirmation" type="password" value={payload.password_confirmation} disabled={isSaving} onChange={(event) => updateField("password_confirmation", event.target.value)} />
        {fieldErrors.password_confirmation?.length ? <p className="mt-2 text-sm font-medium text-[color:var(--color-error)]">{fieldErrors.password_confirmation[0]}</p> : null}
      </div>

      {fieldErrors.membership?.length || fieldErrors.payload?.length ? (
        <div className="md:col-span-2 rounded-[1.25rem] border border-[color:var(--color-error-border)] bg-[color:var(--color-error-surface)] px-4 py-3 text-sm text-[color:var(--color-error)]">
          {fieldErrors.membership?.[0] ?? fieldErrors.payload?.[0]}
        </div>
      ) : null}

      <div className="flex justify-end gap-3 md:col-span-2">
        <Button type="button" variant="secondary" disabled={isSaving} onClick={onCancel}>Cancelar</Button>
        <Button type="submit" disabled={isSaving}>{isSaving ? "Salvando..." : "Salvar alteracoes"}</Button>
      </div>
    </form>
  );
}
