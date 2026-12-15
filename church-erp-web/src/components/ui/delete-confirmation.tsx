"use client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export function DeleteConfirmation({ open, onOpenChange, description, reason, onReasonChange, onConfirm, pending, error }: { open: boolean; onOpenChange: (open: boolean) => void; description: string; reason?: string; onReasonChange?: (reason: string) => void; onConfirm: () => void; pending: boolean; error: string | null }) {
  return <Dialog open={open} onOpenChange={(value) => { if (!pending) onOpenChange(value); }}><DialogContent showCloseButton closeDisabled={pending}><DialogHeader className="pr-12"><DialogTitle>Confirmar exclusão</DialogTitle><DialogDescription>{description}</DialogDescription></DialogHeader>
    {onReasonChange && <div className="mt-4"><Label htmlFor="deletion-reason">Motivo da exclusão</Label><Textarea id="deletion-reason" maxLength={255} value={reason ?? ""} onChange={(event) => onReasonChange(event.target.value)} /></div>}
    {error && <p role="alert" className="mt-3 text-sm text-[color:var(--color-error)]">{error}</p>}
    <DialogFooter className="mt-5"><Button variant="secondary" type="button" disabled={pending} onClick={() => onOpenChange(false)}>Cancelar</Button><Button type="button" disabled={pending || (!!onReasonChange && !reason?.trim())} onClick={onConfirm}>{pending ? "Excluindo..." : "Excluir"}</Button></DialogFooter>
  </DialogContent></Dialog>;
}
