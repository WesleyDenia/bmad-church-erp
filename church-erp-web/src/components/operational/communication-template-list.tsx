"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Surface } from "@/components/design-system/surface";
import { Button } from "@/components/ui/button";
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

  return "server_error";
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
      <p className="text-sm leading-7 text-[#9f1239]" aria-live="polite">
        {message ?? "Sessao invalida ou perfil sem acesso."}
      </p>
    );
  }

  if (state === "server_error") {
    return (
      <p className="text-sm leading-7 text-[#9f1239]" aria-live="polite">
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

  return (
    <p className="text-sm leading-7 text-[color:var(--color-muted)]" aria-live="polite">
      Modelos disponiveis para a rotina de comunicacao.
    </p>
  );
}

function TemplateRows({
  templates,
  selectedTemplateKey,
  onSelectTemplate,
}: {
  templates: CommunicationTemplate[];
  selectedTemplateKey: string | null;
  onSelectTemplate: (template: CommunicationTemplate) => void;
}) {
  return (
    <ul className="mt-6 grid gap-4">
      {templates.map((template) => (
        <li
          key={template.template_key}
          className="grid gap-4 rounded-md border border-[color:var(--color-border)] bg-white p-4 xl:grid-cols-[minmax(0,1fr)_minmax(9rem,12rem)_minmax(9rem,12rem)_auto] xl:items-center"
        >
          <div className="min-w-0">
            <p className="text-base font-semibold text-[color:var(--color-foreground)]">
              {template.name}
            </p>
            <p className="mt-1 text-sm leading-6 text-[color:var(--color-muted)]">
              {template.short_description}
            </p>
          </div>
          <span className="w-fit rounded-md border border-[color:var(--color-border)] px-3 py-1 text-sm font-semibold text-[color:var(--color-foreground)]">
            {categoryLabel(template.category)}
          </span>
          <span className="text-sm font-medium text-[color:var(--color-foreground)]">
            {suggestedChannelLabel(template.suggested_channel)}
          </span>
          <Button
            type="button"
            variant={selectedTemplateKey === template.template_key ? "default" : "secondary"}
            size="sm"
            onClick={() => onSelectTemplate(template)}
            disabled={template.status !== "active"}
          >
            {selectedTemplateKey === template.template_key ? "Selecionado" : "Selecionar"}
          </Button>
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
                <p className="mt-2 text-sm leading-7 text-[#9f1239]" aria-live="polite">
                  O contexto informado nao pode ser usado. Escolha modelo e pessoa manualmente.
                </p>
              ) : null}
            </div>
          </div>

          <Button type="button" variant="secondary" onClick={loadTemplates} disabled={uiState.state === "loading_communication_templates"}>
            {canRetry ? "Tentar novamente" : "Atualizar"}
          </Button>
        </div>

        {hasTemplates ? (
          <TemplateRows
            templates={uiState.templates}
            selectedTemplateKey={selectedTemplate?.template_key ?? null}
            onSelectTemplate={setSelectedTemplate}
          />
        ) : uiState.state === "loading_communication_templates" ? (
          <div className="mt-6 grid gap-4" aria-hidden="true">
            {[0, 1, 2, 3].map((item) => (
              <div key={item} className="h-28 rounded-md border border-[color:var(--color-border)] bg-[#f8faf9]" />
            ))}
          </div>
        ) : null}
      </Surface>

      {hasTemplates ? (
        <CommunicationMessageComposer
          key={selectedTemplate?.template_key ?? "no-template"}
          selectedTemplate={selectedTemplate}
          secretaryHomeContext={secretaryHomeContext}
          contextState={effectiveContextState}
        />
      ) : null}
    </main>
  );
}
