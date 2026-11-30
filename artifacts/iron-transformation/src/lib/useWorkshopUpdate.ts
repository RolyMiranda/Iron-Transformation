import { useMutation, useQueryClient } from "@tanstack/react-query";
import { getGetProjectDossierQueryKey, updateProjectDossier, type ProjectDossierUpdate } from "@workspace/api-client-react";
import { ADMIN_INBOX_QUERY_KEY, type AdminInboxPayload } from "@/lib/adminOperations";
import { notifyFailed, notifySaved } from "@/lib/adminFeedback";

type Vars = { id: number; data: ProjectDossierUpdate; previous?: ProjectDossierUpdate; label?: string };

/**
 * Optimistic dossier update used by the Taller board and the project drawer.
 * Rolls back on failure (with Reintentar) and offers Deshacer when `previous` is given.
 */
export function useWorkshopUpdate() {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    networkMode: "always",
    mutationFn: ({ id, data }: Vars) => {
      const detail = queryClient.getQueryData<{updatedAt?:string}>(getGetProjectDossierQueryKey(id));
      const row = queryClient.getQueryData<AdminInboxPayload>(ADMIN_INBOX_QUERY_KEY)?.workshop.find(row => row.id === id);
      const updatedAt = data.updatedAt ?? detail?.updatedAt ?? (typeof row?.updatedAt === "string" ? row.updatedAt : undefined);
      return updateProjectDossier(id, {...data,...(updatedAt ? {updatedAt} : {})});
    },
    onMutate: async ({ id, data }: Vars) => {
      await queryClient.cancelQueries({ queryKey: ADMIN_INBOX_QUERY_KEY });
      const previousInbox = queryClient.getQueryData<AdminInboxPayload>(ADMIN_INBOX_QUERY_KEY);
      const detailKey = getGetProjectDossierQueryKey(id);
      const previousDetail = queryClient.getQueryData(detailKey);
      queryClient.setQueryData<AdminInboxPayload>(ADMIN_INBOX_QUERY_KEY, (old) => old ? {
        ...old,
        workshop: old.workshop.map((row) => Number((row as { id?: unknown }).id) === id ? { ...row, ...data } : row),
      } : old);
      queryClient.setQueryData(detailKey, (old: unknown) => old && typeof old === "object" ? { ...old, ...data } : old);
      return { previousInbox, previousDetail, detailKey };
    },
    onError: (error, vars, context) => {
      if (context?.previousInbox) queryClient.setQueryData(ADMIN_INBOX_QUERY_KEY, context.previousInbox);
      if (context) queryClient.setQueryData(context.detailKey, context.previousDetail);
      notifyFailed(error, () => mutation.mutate(vars));
    },
    onSuccess: (_result, vars) => {
      queryClient.setQueryData(getGetProjectDossierQueryKey(vars.id),_result);
      queryClient.setQueryData<AdminInboxPayload>(ADMIN_INBOX_QUERY_KEY,old => old ? {...old,workshop:old.workshop.map(row => row.id === vars.id ? {...row,..._result} : row)} : old);
      notifySaved(vars.label ?? "Trabajo actualizado.", vars.previous ? () => mutation.mutate({ id: vars.id, data: vars.previous as ProjectDossierUpdate, label: "Cambio deshecho." }) : undefined);
    },
    onSettled: (_r, _e, vars) => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_INBOX_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: ["/api/project-dossiers"] });
      void queryClient.invalidateQueries({ queryKey: getGetProjectDossierQueryKey(vars.id) });
    },
  });
  return mutation;
}
