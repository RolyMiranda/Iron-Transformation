export type ProjectDossierRealtimeEvent = {
  dossierId: number;
  changeType: string;
  emittedAt: string;
};

export function parseProjectDossierRealtimeEvent(
  payload: string | undefined,
): ProjectDossierRealtimeEvent | null {
  if (!payload) return null;
  try {
    const value = JSON.parse(payload) as Partial<ProjectDossierRealtimeEvent>;
    if (
      !Number.isInteger(value.dossierId) ||
      (value.dossierId ?? 0) <= 0 ||
      typeof value.changeType !== "string" ||
      !value.changeType.trim() ||
      typeof value.emittedAt !== "string"
    ) {
      return null;
    }
    return value as ProjectDossierRealtimeEvent;
  } catch {
    return null;
  }
}
