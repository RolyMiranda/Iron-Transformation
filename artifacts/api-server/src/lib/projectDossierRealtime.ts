import { pool } from "@workspace/db";
import { logger } from "./logger";
import {
  parseProjectDossierRealtimeEvent,
  type ProjectDossierRealtimeEvent,
} from "./projectDossierRealtimeRules";

const CHANNEL = "project_dossier_changed";

export type { ProjectDossierRealtimeEvent } from "./projectDossierRealtimeRules";

export async function publishProjectDossierChange(
  event: Omit<ProjectDossierRealtimeEvent, "emittedAt">,
): Promise<void> {
  try {
    await pool.query("SELECT pg_notify($1, $2)", [
      CHANNEL,
      JSON.stringify({ ...event, emittedAt: new Date().toISOString() }),
    ]);
  } catch (error) {
    logger.warn({ err: error, dossierId: event.dossierId, changeType: event.changeType }, "Could not publish a project dossier update");
  }
}

export async function subscribeProjectDossierChanges(
  onEvent: (event: ProjectDossierRealtimeEvent) => void,
  onError: (error: Error) => void,
): Promise<() => void> {
  const client = await pool.connect();
  let closed = false;
  let failed = false;

  const release = async (force = false) => {
    if (closed) return;
    closed = true;
    client.removeListener("notification", handleNotification);
    if (force || failed) {
      client.removeListener("error", handleClientError);
      client.release(true);
      return;
    }
    try {
      await client.query(`UNLISTEN ${CHANNEL}`);
      client.removeListener("error", handleClientError);
      client.release();
    } catch {
      client.removeListener("error", handleClientError);
      client.release(true);
    }
  };

  const handleNotification = (notification: { channel?: string; payload?: string }) => {
    if (notification.channel !== CHANNEL) return;
    const event = parseProjectDossierRealtimeEvent(notification.payload ?? undefined);
    if (event) onEvent(event);
  };
  const handleClientError = (error: Error) => {
    failed = true;
    onError(error);
    void release(true);
  };

  client.on("notification", handleNotification);
  client.on("error", handleClientError);
  try {
    await client.query(`LISTEN ${CHANNEL}`);
  } catch (error) {
    failed = true;
    await release(true);
    throw error;
  }

  return () => {
    void release();
  };
}
