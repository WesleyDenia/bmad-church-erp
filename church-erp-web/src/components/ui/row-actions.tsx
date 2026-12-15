"use client";

import * as Dropdown from "@radix-ui/react-dropdown-menu";
import { MoreVertical } from "lucide-react";
import { Button } from "@/components/ui/button";

export function RowActions({ label, onEdit, onDelete, onHistory }: { label: string; onEdit: () => void; onDelete: () => void; onHistory?: () => void }) {
  const itemClass = "cursor-pointer rounded-md px-3 py-2 text-sm text-[color:var(--color-foreground)] outline-none focus:bg-[color:var(--color-surface-muted)] data-[highlighted]:bg-[color:var(--color-surface-muted)]";
  return <Dropdown.Root modal={false}><Dropdown.Trigger asChild><Button type="button" variant="ghost" size="sm" className="size-9 px-0" aria-label={`Ações para ${label}`}><MoreVertical aria-hidden="true" className="size-5" /></Button></Dropdown.Trigger>
    <Dropdown.Portal><Dropdown.Content align="end" sideOffset={4} className="z-50 min-w-36 rounded-[var(--radius-control)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-1 shadow-[0_8px_24px_var(--color-shadow)]">
      <Dropdown.Item className={itemClass} onSelect={onEdit}>Editar</Dropdown.Item>
      {onHistory && <Dropdown.Item className={itemClass} onSelect={onHistory}>Ver histórico</Dropdown.Item>}
      <Dropdown.Item className={itemClass} onSelect={onDelete}>Excluir</Dropdown.Item>
    </Dropdown.Content></Dropdown.Portal>
  </Dropdown.Root>;
}
