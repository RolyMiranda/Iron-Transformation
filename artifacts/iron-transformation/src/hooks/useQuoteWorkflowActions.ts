import { useQueryClient } from "@tanstack/react-query";
import {
  getGetQuoteWorkflowMigrationPreviewQueryKey,
  getListOrdersQueryKey,
  getListProjectDossiersQueryKey,
  getListQuoteWorkflowHistoryQueryKey,
  getListQuoteWorkflowQueryKey,
  getListQuotesQueryKey,
  useAdvanceQuoteWorkflow,
  useInitializeQuoteWorkflow,
  useMarkQuoteWorkflowLost,
  useReactivateQuoteWorkflow,
  useUpdateQuoteWorkflowData,
  useUpdateQuote,
} from "@workspace/api-client-react";

export function useQuoteWorkflowActions() {
  const queryClient = useQueryClient();
  const initialize = useInitializeQuoteWorkflow();
  const updateData = useUpdateQuoteWorkflowData();
  const updateQuote = useUpdateQuote();
  const advance = useAdvanceQuoteWorkflow();
  const markLost = useMarkQuoteWorkflowLost();
  const reactivate = useReactivateQuoteWorkflow();

  const refresh = async (quoteId?: number) => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: getListQuoteWorkflowQueryKey() }),
      queryClient.invalidateQueries({ queryKey: getListQuotesQueryKey() }),
      queryClient.invalidateQueries({ queryKey: getListOrdersQueryKey() }),
      queryClient.invalidateQueries({ queryKey: getListProjectDossiersQueryKey() }),
      queryClient.invalidateQueries({ queryKey: getGetQuoteWorkflowMigrationPreviewQueryKey() }),
      ...(quoteId === undefined
        ? []
        : [queryClient.invalidateQueries({ queryKey: getListQuoteWorkflowHistoryQueryKey(quoteId) })]),
    ]);
  };

  return { initialize, updateData, updateQuote, advance, markLost, reactivate, refresh };
}
