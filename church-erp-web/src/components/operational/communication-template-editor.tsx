"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { CommunicationTemplate } from "@/features/communications/communication-template";

type Form = { name: string; short_description: string; category: string; body_template: string };
const empty: Form = { name: "", short_description: "", category: "other", body_template: "" };

export function CommunicationTemplateEditor({ template, onSaved, onCancel }: { template: CommunicationTemplate | null; onSaved: () => void; onCancel: () => void }) {
  const [form, setForm] = useState<Form>(empty);
  const [loading, setLoading] = useState(template !== null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!template) return;
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await fetch(`/api/communications/templates/${encodeURIComponent(template.template_key)}`, { signal: controller.signal, cache: "no-store" });
        const body = await response.json();
        if (!response.ok || typeof body.data?.body_template !== "string") throw new Error();
        setForm({ name: body.data.name, short_description: body.data.short_description, category: body.data.category, body_template: body.data.body_template });
        setLoading(false);
      } catch {
        if (!controller.signal.aborted) { setError("Nao foi possivel carregar o modelo. Feche e tente novamente."); setLoading(false); }
      }
    })();
    return () => controller.abort();
  }, [template]);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const response = await fetch(template ? `/api/communications/templates/${encodeURIComponent(template.template_key)}` : "/api/communications/templates", {
        method: template ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form),
      });
      const body = await response.json();
      if (!response.ok) { setError(typeof body.message === "string" ? body.message : "Nao foi possivel salvar o modelo."); return; }
      onSaved();
    } catch { setError("Nao foi possivel salvar o modelo. Tente novamente."); }
    finally { setSaving(false); }
  }

  if (loading) return <p className="mt-5 text-sm" role="status">Carregando modelo...</p>;
  if (template && error && !form.name) return <div className="mt-5 grid gap-4"><p className="text-sm text-[color:var(--color-error)]" role="alert">{error}</p><Button type="button" variant="secondary" onClick={onCancel}>Fechar</Button></div>;
  return (
    <form onSubmit={save} className="mt-5 grid gap-4">
      <label className="grid gap-2 text-sm font-semibold">Nome<Input required maxLength={120} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label>
      <label className="grid gap-2 text-sm font-semibold">Descricao curta<Input required maxLength={240} value={form.short_description} onChange={(event) => setForm({ ...form, short_description: event.target.value })} /></label>
      <label className="grid gap-2 text-sm font-semibold">Categoria<Select value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })}>
        <option value="other">Comunicacao</option><option value="visitor_follow_up">Acolhimento</option><option value="member_update">Atualizacao de dados</option><option value="weekly_notice">Aviso da semana</option><option value="event_reminder">Lembrete de programacao</option>
      </Select></label>
      <label className="grid gap-2 text-sm font-semibold">Mensagem<Textarea required maxLength={4000} className="min-h-40" value={form.body_template} onChange={(event) => setForm({ ...form, body_template: event.target.value })} /></label>
      <p className="text-sm text-[color:var(--color-muted)]">Use {"{{nome}}"}, {"{{contato}}"} ou {"{{status}}"} para inserir dados da pessoa.</p>
      {error ? <p role="alert" className="text-sm text-[color:var(--color-error)]">{error}</p> : null}
      <div className="flex flex-wrap justify-end gap-3"><Button type="button" variant="secondary" onClick={onCancel} disabled={saving}>Cancelar</Button><Button type="submit" disabled={saving}>{saving ? "Salvando..." : "Salvar modelo"}</Button></div>
    </form>
  );
}
