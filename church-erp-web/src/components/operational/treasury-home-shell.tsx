"use client";

import { useCallback, useEffect, useState } from "react";
import { ClosingStatusBlock } from "@/components/operational/closing-status-block";
import { OperationalPendingBlock } from "@/components/operational/operational-pending-block";
import { PayablesReceivablesBlock } from "@/components/operational/payables-receivables-block";
import { WeeklyPriorityBlock } from "@/components/operational/weekly-priority-block";
import { QuickActionRail } from "@/components/operational/quick-action-rail";
import { FinanceDashboard } from "@/components/operational/finance-dashboard";
import { FinancePendingCard } from "@/components/operational/finance-pending-card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TreasuryEntryForm } from "@/components/operational/treasury-entry-form";
import type {
  ClosingDetailsUiState,
  ClosingSummaryUiState,
  FinancialClosingSummary,
  FinancialClosingSummaryErrorResponse,
  FinancialClosingSummaryResponse,
} from "@/features/finance/closing-summary";
import {
  buildClosingSummaryStateFromDetailsConsistencyError,
  buildClosingSummaryPresentation,
  buildInitialClosingDetailsState,
  buildInitialClosingSummaryState,
  shouldPromoteDetailsErrorToClosingSummary,
  shouldReloadClosingDetailsAfterEntryMutation,
} from "@/features/finance/closing-summary";
import type {
  FinancialPendingItemRecord,
  FinancialPendingItemsErrorResponse,
  FinancialPendingItemsResponse,
} from "@/features/finance/financial-pending-item";
import {
  activatePendingItemSelection,
  buildPendingItemsPresentation,
  clearPendingItemSelection,
  initialFinancialPendingSelectionState,
  resolvePendingItemSelection,
} from "@/features/finance/financial-pending-item";
import { treasury_home_view_model } from "@/features/treasury/home-view-model";

export function TreasuryHomeShell() {
  const quickActionRail = treasury_home_view_model.quick_action_rail;
  const operationalPendingBlock = treasury_home_view_model.operational_pending_block;
  const [tab, setTab] = useState("general");
  const [dashboardRevision, setDashboardRevision] = useState(0);
  const [pendingItems, setPendingItems] = useState<FinancialPendingItemRecord[]>([]);
  const [closingSummary, setClosingSummary] = useState<ClosingSummaryUiState>(
    buildInitialClosingSummaryState,
  );
  const [closingDetails, setClosingDetails] = useState<ClosingDetailsUiState>(
    buildInitialClosingDetailsState,
  );
  const [pendingState, setPendingState] = useState<
    | "loading_pending_items"
    | "empty_pending_items"
    | "pending_items_loaded"
    | "denied_or_session_invalid"
    | "server_error"
  >("loading_pending_items");
  const [pendingError, setPendingError] = useState<string | null>(null);
  const [pendingSelectionState, setPendingSelectionState] = useState(
    initialFinancialPendingSelectionState,
  );

  const loadPendingItems = useCallback(async (
    signal?: AbortSignal,
    options?: { preserveLoadingState?: boolean },
  ): Promise<void> => {
    if (!options?.preserveLoadingState) {
      setPendingState("loading_pending_items");
      setPendingError(null);
    }

    try {
      const response = await fetch("/api/finance/pending-items", {
        method: "GET",
        cache: "no-store",
        signal,
      });

      const body = (await response.json()) as
        | FinancialPendingItemsResponse
        | FinancialPendingItemsErrorResponse;

      if (!response.ok) {
        const message =
          "message" in body && typeof body.message === "string"
            ? body.message
            : "Server error";

        setPendingItems([]);
        setPendingError(message);
        setPendingState(
          response.status === 401 || response.status === 403
            ? "denied_or_session_invalid"
            : "server_error",
        );
        return;
      }

      const nextItems = (body as FinancialPendingItemsResponse).data.financial_pending_items;

      setPendingItems(nextItems);
      setPendingState(
        nextItems.length === 0 ? "empty_pending_items" : "pending_items_loaded",
      );
      setPendingSelectionState((current) => (
        current.selectedItemId !== null
          && !nextItems.some((item) => item.id === current.selectedItemId)
          ? clearPendingItemSelection(current)
          : current
      ));
    } catch (error) {
      if (signal?.aborted) {
        return;
      }

      setPendingItems([]);
      setPendingError(
        error instanceof Error ? error.message : "Nao foi possivel carregar as pendencias agora.",
      );
      setPendingState("server_error");
    }
  }, []);

  const loadClosingSummary = useCallback(async (
    signal?: AbortSignal,
    options?: { preserveLoadingState?: boolean },
  ): Promise<FinancialClosingSummary | null> => {
    if (!options?.preserveLoadingState) {
      setClosingSummary(buildInitialClosingSummaryState());
    }

    try {
      const response = await fetch("/api/finance/closing-summary", {
        method: "GET",
        cache: "no-store",
        signal,
      });

      const body = (await response.json()) as
        | FinancialClosingSummaryResponse
        | FinancialClosingSummaryErrorResponse;

      if (!response.ok) {
        const message =
          "message" in body && typeof body.message === "string"
            ? body.message
            : "Server error";

        setClosingSummary((current) => ({
          state:
            response.status === 401 || response.status === 403
              ? "denied_or_session_invalid"
              : current.summary !== null
                ? "stale_home_state_recovered"
                : "server_error",
          summary: current.summary,
          message,
        }));
        return null;
      }

      const nextSummary = (body as FinancialClosingSummaryResponse).data.closing_summary;

      setClosingSummary({
        state: nextSummary.state,
        summary: nextSummary,
        message: null,
      });
      setClosingDetails((current) => (
        current.state === "details_collapsed"
          ? current
          : buildInitialClosingDetailsState()
      ));

      return nextSummary;
    } catch (error) {
      if (signal?.aborted) {
        return null;
      }

      setClosingSummary((current) => ({
        state: current.summary !== null ? "stale_home_state_recovered" : "server_error",
        summary: current.summary,
        message:
          error instanceof Error
            ? error.message
            : "Nao foi possivel carregar o fechamento agora.",
      }));

      return null;
    }
  }, []);

  const loadClosingDetails = useCallback(async (
    signal?: AbortSignal,
    summaryOverride?: FinancialClosingSummary,
  ): Promise<FinancialClosingSummary | null> => {
    const baseSummary = summaryOverride ?? closingSummary.summary;

    if (!baseSummary || baseSummary.state === "empty_closing_summary") {
      setClosingDetails(buildInitialClosingDetailsState());
      return null;
    }

    const params = new URLSearchParams({
      include_details: "true",
      period_start: baseSummary.period_start,
      period_end: baseSummary.period_end,
    });

    setClosingDetails((current) => ({
      state: "loading_closing_details",
      summary: current.summary,
      message: null,
    }));

    try {
      const response = await fetch(`/api/finance/closing-summary?${params.toString()}`, {
        method: "GET",
        cache: "no-store",
        signal,
      });

      const body = (await response.json()) as
        | FinancialClosingSummaryResponse
        | FinancialClosingSummaryErrorResponse;

      if (!response.ok) {
        const message =
          "message" in body && typeof body.message === "string"
            ? body.message
            : "Server error";
        const errorSummary = "data" in body
          ? body.data?.closing_summary ?? null
          : null;
        const isConsistencyError = shouldPromoteDetailsErrorToClosingSummary(
          response.status,
          errorSummary,
        );

        if (isConsistencyError) {
          setClosingSummary(
            buildClosingSummaryStateFromDetailsConsistencyError(errorSummary, message),
          );
        }

        setClosingDetails({
          state:
            isConsistencyError
              ? "consistency_error"
              : response.status === 401 || response.status === 403
                ? "denied_or_session_invalid"
                : "server_error",
          summary: errorSummary,
          message,
        });
        return null;
      }

      const nextSummary = (body as FinancialClosingSummaryResponse).data.closing_summary;
      if (nextSummary.state === "consistency_error") {
        setClosingSummary(
          buildClosingSummaryStateFromDetailsConsistencyError(
            nextSummary,
            "Nao foi possivel confirmar a consistencia do fechamento.",
          ),
        );
      }

      setClosingDetails({
        state: nextSummary.state === "consistency_error"
          ? "consistency_error"
          : "closing_details_loaded",
        summary: nextSummary,
        message: null,
      });
      return nextSummary;
    } catch (error) {
      if (signal?.aborted) {
        return null;
      }

      setClosingDetails({
        state: "server_error",
        summary: null,
        message:
          error instanceof Error
            ? error.message
            : "Nao foi possivel carregar o detalhamento agora.",
      });
      return null;
    }
  }, [closingSummary.summary]);

  const refreshClosingAfterEntryMutation = useCallback(async (): Promise<void> => {
    setDashboardRevision((value) => value + 1);
    const shouldReloadDetails = shouldReloadClosingDetailsAfterEntryMutation(
      closingDetails.state,
    );

    if (shouldReloadDetails) {
      setClosingDetails({
        state: "details_stale_after_mutation",
        summary: null,
        message: null,
      });
    }

    const nextSummary = await loadClosingSummary(undefined, { preserveLoadingState: true });

    if (shouldReloadDetails && nextSummary) {
      await loadClosingDetails(undefined, nextSummary);
    }
  }, [closingDetails.state, loadClosingDetails, loadClosingSummary]);

  useEffect(() => {
    const navigateToAnchor = () => {
      const hash = window.location.hash;
      if (hash === "#lancamento-rapido") setTab("income");
      else if (["#pendencias", "#fechamento", "#fluxo-financeiro"].includes(hash)) setTab("reports");
    };
    navigateToAnchor();
    window.addEventListener("hashchange", navigateToAnchor);
    return () => window.removeEventListener("hashchange", navigateToAnchor);
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    queueMicrotask(() => {
      void loadPendingItems(controller.signal, { preserveLoadingState: true });
      void loadClosingSummary(controller.signal, { preserveLoadingState: true });
    });

    return () => {
      controller.abort();
    };
  }, [loadClosingSummary, loadPendingItems]);

  const pendingPresentation = buildPendingItemsPresentation(pendingItems);
  const selectedPendingItem = pendingItems.find(
    (item) => item.id === pendingSelectionState.selectedItemId,
  ) ?? null;
  const closingPendingItemsCount =
    pendingState === "pending_items_loaded" || pendingState === "empty_pending_items"
      ? pendingPresentation.pending_items_count
      : null;
  const closingPresentation = closingSummary.summary
    ? buildClosingSummaryPresentation(
      closingSummary.summary,
      closingPendingItemsCount,
    )
    : null;
  const closingOperationalStatus = closingPresentation?.operational_status
    ?? (
      closingSummary.state === "closing_summary_loaded"
        ? "status_em_andamento"
        : closingSummary.state
    );

  function handleSelectPendingItem(itemId: string) {
    const item = pendingItems.find((candidate) => candidate.id === itemId);
    if (item) setTab(item.financial_entry.entry_type === "income" ? "income" : "expense");
    setPendingSelectionState((current) => activatePendingItemSelection(current, itemId));
  }

  return (
    <main className="flex min-h-0 w-full flex-col py-1">
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList aria-label="Áreas do financeiro">
          <TabsTrigger value="general">Geral</TabsTrigger>
          <TabsTrigger value="income">Receitas</TabsTrigger>
          <TabsTrigger value="expense">Despesas</TabsTrigger>
          <TabsTrigger value="reports">Relatórios</TabsTrigger>
        </TabsList>
        <TabsContent value="general" className="mt-3"><FinanceDashboard revision={dashboardRevision} pending={<FinancePendingCard state={pendingState} items={pendingPresentation.items} onRetry={() => void loadPendingItems()} onSelectItem={handleSelectPendingItem} onViewReports={() => setTab("reports")} />} /></TabsContent>
        <TabsContent value="income">          <div id="lancamento-rapido">
            <TreasuryEntryForm
              key={tab}
              entryType={tab === "income" ? "income" : "expense"}
              pendingSelection={resolvePendingItemSelection(selectedPendingItem, pendingSelectionState.activationKey)}
              onEntryMutation={refreshClosingAfterEntryMutation}
              onPendingResolution={() => { setPendingSelectionState(clearPendingItemSelection); return loadPendingItems(); }}
              onPendingSelectionCleared={() => setPendingSelectionState(clearPendingItemSelection)}
            />
          </div></TabsContent>
        <TabsContent value="expense">          <div id="lancamento-rapido">
            <TreasuryEntryForm
              key={tab}
              entryType={tab === "income" ? "income" : "expense"}
              pendingSelection={resolvePendingItemSelection(selectedPendingItem, pendingSelectionState.activationKey)}
              onEntryMutation={refreshClosingAfterEntryMutation}
              onPendingResolution={() => { setPendingSelectionState(clearPendingItemSelection); return loadPendingItems(); }}
              onPendingSelectionCleared={() => setPendingSelectionState(clearPendingItemSelection)}
            />
          </div></TabsContent>
        <TabsContent value="reports">
          <div className="grid gap-6 xl:grid-cols-2">
            <WeeklyPriorityBlock {...treasury_home_view_model.weekly_priority_block} />
            <QuickActionRail actions={quickActionRail?.actions ?? []} empty_state={quickActionRail?.empty_state ?? {
              summary: "Ainda nao ha acoes rapidas configuradas para este periodo.",
              cta_label: "Abrir lancamento", href: "/treasury#lancamento-rapido"
            }} />
          </div>
      <section className="mt-6 grid gap-6 xl:grid-cols-2 2xl:grid-cols-3">
        <div id="pendencias">
          <OperationalPendingBlock
            state={pendingState}
            items={pendingPresentation.items}
            error_message={pendingError ?? undefined}
            empty_state={operationalPendingBlock?.empty_state ?? {
              summary: "Nao ha pendencias de revisao no momento. O fluxo operacional segue em dia.",
              cta_label: "Conferir registros",
              href: "/treasury#fluxo-financeiro"
            }}
            onRetry={() => void loadPendingItems()}
            onSelectItem={handleSelectPendingItem}
          />
        </div>

        <div id="fechamento">
          <ClosingStatusBlock
            state={closingSummary.state}
            closing_summary={closingPresentation?.closing_summary ?? null}
            status_label={closingPresentation?.status_label ?? "carregando"}
            summary={closingPresentation?.summary ?? "Carregando o fechamento real do periodo atual."}
            pending_items_count={closingPendingItemsCount ?? 0}
            operational_status={closingOperationalStatus}
            cta_label={closingPresentation?.cta_label ?? "Ver fechamento"}
            href={closingPresentation?.href ?? "/treasury#fechamento"}
            error_message={closingSummary.message ?? undefined}
            onRetry={() => void loadClosingSummary()}
            onRequestDetails={
              closingPresentation?.operational_status === "status_pronto_para_revisar"
              || closingPresentation?.operational_status === "consistency_error"
                ? () => loadClosingDetails()
                : undefined
            }
            details_state={closingDetails.state}
            details_summary={closingDetails.summary}
            details_error_message={closingDetails.message ?? undefined}
            onRetryDetails={() => void loadClosingDetails()}
          />
        </div>

        <div id="fluxo-financeiro">
          <PayablesReceivablesBlock
            cta_label={treasury_home_view_model.payables_receivables_block?.cta_label ?? "Ver fluxo financeiro"}
            href={treasury_home_view_model.payables_receivables_block?.href ?? "/treasury#fluxo-financeiro"}
            empty_state={
              treasury_home_view_model.payables_receivables_block?.empty_state
            }
          />
        </div>
      </section>
        </TabsContent>
      </Tabs>
    </main>
  );
}
