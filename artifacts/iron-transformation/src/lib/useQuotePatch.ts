import { useMutation, useQueryClient } from "@tanstack/react-query";
import { updateQuote, type Quote, type QuoteUpdate } from "@workspace/api-client-react";
import { notifyFailed, notifySaved, redirectToQuoteWorkflowOnConflict } from "@/lib/adminFeedback";
import { ADMIN_INBOX_QUERY_KEY } from "@/lib/adminOperations";

type Vars = { id: number; data: QuoteUpdate; previous?: QuoteUpdate; label?: string; silent?: boolean };

/** Optimistic PATCH /api/quotes/:id with rollback + Reintentar and optional Deshacer. */
export function useQuotePatch() {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    networkMode: "always",
    mutationFn: ({ id, data }: Vars) => updateQuote(id, data),
    onMutate: async ({ id, data }: Vars) => {
      await queryClient.cancelQueries({ queryKey: ["/api/quotes"] });
      const snapshots = queryClient.getQueriesData<Quote[]>({ queryKey: ["/api/quotes"] });
      queryClient.setQueriesData<Quote[]>({ queryKey: ["/api/quotes"] }, (old) =>
        Array.isArray(old) ? old.map((quote) => (quote.id === id ? ({ ...quote, ...data } as Quote) : quote)) : old,
      );
      return { snapshots };
    },
    onError: (error, vars, context) => {
      for (const [key, value] of context?.snapshots ?? []) queryClient.setQueryData(key, value);
      if (redirectToQuoteWorkflowOnConflict(error, vars.id)) return;
      notifyFailed(error, () => mutation.mutate(vars));
    },
    onSuccess: (_quote, vars) => {
      if (vars.silent) return;
      notifySaved(vars.label ?? "Cambios guardados.", vars.previous
        ? () => mutation.mutate({ id: vars.id, data: vars.previous as QuoteUpdate, label: "Cambio deshecho." })
        : undefined);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["/api/quotes"] });
      void queryClient.invalidateQueries({ queryKey: ADMIN_INBOX_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: ["/api/admin/stats"] });
    },
  });
  return mutation;
}
