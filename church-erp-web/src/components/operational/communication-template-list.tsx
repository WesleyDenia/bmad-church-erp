"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Surface } from "@/components/design-system/surface";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CommunicationTemplateEditor } from "@/components/operational/communication-template-editor";
import { CommunicationMessageComposer } from "@/components/operational/communication-message-composer";
import { parseSecretaryHomeCommunicationContext } from "@/features/communications/message-draft";
import {
  categoryLabel,
  isBaseTemplatesOnly,
  normalizeCommunicationTemplateResponse,
  suggestedChannelLabel,
  type CommunicationTemplate,
  type CommunicationTemplateErrorResponse,
  type CommunicationTemplateResponse,
  type CommunicationTemplateState,
} from "@/features/communications/communication-template";

type CommunicationTemplateUiState = {
  state: CommunicationTemplateState;
  templates: CommunicationTemplate[];
  message: string | null;
};

function extractMessage(body: CommunicationTemplateResponse | CommunicationTemplateErrorResponse | unknown): string {
  return body && typeof body === "object" && !Array.isArray(body) && typeof (body as Record<string, unknown>).message === "string"
    ? (body as Record<string, string>).message
    : "Nao foi possivel carregar os modelos de comunicacao agora.";
}

function normalizeState(status: number, templates: CommunicationTemplate[]): CommunicationTemplateState {
  if (status === 401 || status === 403) {
    return "denied_or_session_invalid";
  }

  if (templates.length > 0 && isBaseTemplatesOnly(templates)) {
    return "base_templates_only";
  }

  if (templates.length > 0) {
    return "templates_loaded";
  }

  return "empty_communication_templates";
}

function StatusMessage({ state, message }: { state: CommunicationTemplateState; message: string | null }) {
  if (state === "loading_communication_templates") {
    return (
      <p className="text-sm leading-7 text-[color:var(--color-muted)]" aria-live="polite">
        Carregando modelos pelo BFF da aplicacao.
      </p>
    );
  }

  if (state === "denied_or_session_invalid") {
    return (
      <p className="text-sm leading-7 text-[color:var(--color-error)]" aria-live="polite">
        {message ?? "Sessao invalida ou perfil sem acesso."}
      </p>
    );
  }

  if (state === "server_error") {
    return (
      <p className="text-sm leading-7 text-[color:var(--color-error)]" aria-live="polite">
        {message ?? "Nao foi possivel carregar os modelos de comunicacao agora."}
      </p>
    );
  }

  if (state === "base_templates_only") {
    return (
      <p className="text-sm leading-7 text-[color:var(--color-muted)]" aria-live="polite">
        Modelos base disponiveis para reduzir retrabalho nas mensagens recorrentes.
      </p>
    );
  }

  if (state === "empty_communication_templates") {
    return (
      <p className="text-sm leading-7 text-[color:var(--color-muted)]" aria-live="polite">
        Ainda nao ha modelos de comunicacao disponiveis.
      </p>
    );
  }

  return (
    <p className="text-sm leading-7 text-[color:var(--color-muted)]" aria-live="polite">
      Modelos disponiveis para a rotina de comunicacao.
    </p>
  );
}

function TemplateRows({
  templates,
  onSelectTemplate,
  onEditTemplate,
}: {
  templates: CommunicationTemplate[];
  onSelectTemplate: (template: CommunicationTemplate) => void;
  onEditTemplate: (template: CommunicationTemplate) => void;
}) {
  return (
    <ul className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {templates.map((template) => (
        <li key={template.template_key}>
          <Card className="flex h-full flex-col border-[color:var(--color-border-accent)] bg-[color:var(--color-surface-subtle)] p-5 sm:p-6">
            <div className="min-w-0">
              <h2 className="text-lg font-semibold leading-7 text-[color:var(--color-foreground)]">{template.name}</h2>
              <p className="mt-2 text-sm leading-6 text-[color:var(--color-muted)]">{template.short_description}</p>
            </div>
            <div className="mt-5 flex flex-1 flex-wrap content-start items-center gap-x-3 gap-y-2 text-sm leading-5">
              <span className="rounded-md bg-[color:var(--color-accent-soft)] px-2.5 py-1 font-semibold text-[color:var(--color-accent)]">{categoryLabel(template.category)}</span>
              <span className="text-[color:var(--color-muted)]">{suggestedChannelLabel(template.suggested_channel)}</span>
            </div>
            <div className="mt-6 grid gap-2 border-t border-[color:var(--color-border)] pt-4">
              <Button type="button" onClick={() => onSelectTemplate(template)} disabled={template.status !== "active"}>
                Criar mensagem
              </Button>
              {template.can_edit ? <Button type="button" variant="secondary" onClick={() => onEditTemplate(template)}>Editar modelo</Button> : null}
            </div>
          </Card>
        </li>
      ))}
    </ul>
  );
}

export function CommunicationTemplateList() {
  const searchParams = useSearchParams();
  const contextQuery = searchParams.toString();
  const contextResult = useMemo(
    () => parseSecretaryHomeCommunicationContext(new URLSearchParams(contextQuery)),
    [contextQuery],
  );
  const [uiState, setUiState] = useState<CommunicationTemplateUiState>({
    state: "loading_communication_templates",
    templates: [],
    message: null,
  });
  const [selectedTemplate, setSelectedTemplate] = useState<CommunicationTemplate | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<CommunicationTemplate | null>(null);
  const contextOpenedRef = useRef(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const [contextTemplateUnavailable, setContextTemplateUnavailable] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const loadTemplates = useCallback(async (): Promise<void> => {
    abortRef.current?.abort();

    const controller = new AbortController();
    abortRef.current = controller;

    setUiState({
      state: "loading_communication_templates",
      templates: [],
      message: null,
    });

    try {
      const response = await fetch("/api/communications/templates", {
        method: "GET",
        cache: "no-store",
        signal: controller.signal,
      });
      const body = await response.json();

      if (!response.ok) {
        setUiState({
          state: response.status === 401 || response.status === 403 ? "denied_or_session_invalid" : "server_error",
          templates: [],
          message: extractMessage(body),
        });

        return;
      }

      const normalized = normalizeCommunicationTemplateResponse(body);

      if (!normalized) {
        setUiState({
          state: "server_error",
          templates: [],
          message: "Nao foi possivel carregar os modelos de comunicacao agora.",
        });

        return;
      }

      setUiState({
        state: normalizeState(response.status, normalized.data),
        templates: normalized.data,
        message: null,
      });
      const contextTemplate = contextResult.context
        ? normalized.data.find((template) => (
          template.template_key === contextResult.context?.template_key && template.status === "active"
        )) ?? null
        : null;

      if (contextTemplate && !contextOpenedRef.current) { setComposerOpen(true); contextOpenedRef.current = true; }
      setContextTemplateUnavailable(contextResult.state === "communication_context_loaded" && contextTemplate === null);
      setSelectedTemplate((current) => {
        if (contextResult.state === "communication_context_invalid") {
          return null;
        }

        if (contextResult.context) {
          return contextTemplate;
        }

        return current && normalized.data.some((template) => template.template_key === current.template_key)
          ? current
          : normalized.data[0] ?? null;
      });
    } catch {
      if (controller.signal.aborted) {
        return;
      }

      setUiState({
        state: "server_error",
        templates: [],
        message: "Nao foi possivel carregar os modelos de comunicacao agora.",
      });
    }
  }, [contextResult.context, contextResult.state]);

  useEffect(() => {
    queueMicrotask(() => {
      void loadTemplates();
    });

    return () => {
      abortRef.current?.abort();
    };
  }, [loadTemplates]);

  const hasTemplates = uiState.templates.length > 0;
  const canRetry = uiState.state === "server_error";
  const effectiveContextState = contextTemplateUnavailable ? "communication_context_invalid" : contextResult.state;
  const secretaryHomeContext = effectiveContextState === "communication_context_loaded" ? contextResult.context : null;

  return (
    <main className="flex min-h-0 w-full flex-col py-4 sm:py-6 lg:py-8">
      <Surface className="p-6 sm:p-8">
        <div className="flex flex-col gap-5 md:flex-row md:items-start md:justify-between">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[color:var(--color-accent)]">
              Comunicacao
            </p>
            <h1 className="mt-3 text-3xl font-semibold text-[color:var(--color-foreground)] sm:text-4xl">
              Modelos pre-definidos
            </h1>
            <div className="mt-4 max-w-2xl">
              <StatusMessage state={uiState.state} message={uiState.message} />
              {effectiveContextState === "communication_context_loaded" ? (
                <p className="mt-2 text-sm leading-7 text-[color:var(--color-accent)]" aria-live="polite">
                  Pendencia da secretaria carregada para preparacao.
                </p>
              ) : effectiveContextState === "communication_context_invalid" ? (
                <p className="mt-2 text-sm leading-7 text-[color:var(--color-error)]" aria-live="polite">
                  O contexto informado nao pode ser usado. Escolha modelo e pessoa manualmente.
                </p>
              ) : null}
            </div>
          </div>

          <Button type="button" onClick={() => { setEditingTemplate(null); setEditorOpen(true); }}>+ Novo Modelo</Button>
        </div>

        {canRetry ? <Button type="button" variant="secondary" className="mt-4" onClick={loadTemplates}>Tentar novamente</Button> : null}
        {hasTemplates ? (
          <TemplateRows
            templates={uiState.templates}
            onEditTemplate={(template) => { setEditingTemplate(template); setEditorOpen(true); }}
            onSelectTemplate={(template) => { setSelectedTemplate(template); setComposerOpen(true); }}
          />
        ) : uiState.state === "loading_communication_templates" ? (
          <div className="mt-6 grid gap-4" aria-hidden="true">
            {[0, 1, 2, 3].map((item) => (
              <div key={item} className="h-28 rounded-md border border-[color:var(--color-border)] bg-[color:var(--color-surface-subtle)]" />
            ))}
          </div>
        ) : null}
      </Surface>

      <Dialog open={editorOpen} onOpenChange={setEditorOpen}>
        <DialogContent className="max-h-[calc(100dvh-2rem)] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingTemplate ? "Editar modelo" : "Novo modelo"}</DialogTitle>
            <DialogDescription>{editingTemplate ? "Altere os dados do modelo da sua igreja." : "Crie um modelo para as mensagens da sua igreja."}</DialogDescription>
          </DialogHeader>
          {editorOpen ? <CommunicationTemplateEditor template={editingTemplate} onCancel={() => setEditorOpen(false)} onSaved={() => { setEditorOpen(false); void loadTemplates(); }} /> : null}
        </DialogContent>
      </Dialog>
      <Dialog open={composerOpen} onOpenChange={setComposerOpen}>
        <DialogContent className="max-h-[calc(100dvh-2rem)] max-w-5xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Preparar mensagem</DialogTitle>
            <DialogDescription>Escolha uma pessoa e revise a mensagem antes de enviar.</DialogDescription>
          </DialogHeader>
          <DialogClose asChild><Button type="button" variant="secondary" className="absolute right-6 top-6" aria-label="Fechar preparacao">Fechar</Button></DialogClose>
          {composerOpen && selectedTemplate ? (
            <CommunicationMessageComposer
              key={selectedTemplate.template_key}
              selectedTemplate={selectedTemplate}
              secretaryHomeContext={selectedTemplate.template_key === secretaryHomeContext?.template_key ? secretaryHomeContext : null}
              contextState={effectiveContextState}
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </main>
  );
}
