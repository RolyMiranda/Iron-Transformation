import { sql } from "drizzle-orm";
import { projectDossiersTable } from "@workspace/db";

export function nextProjectDossierUpdatedAt() {
  return sql`GREATEST(clock_timestamp(), ${projectDossiersTable.updatedAt} + interval '1 millisecond')`;
}

export function projectDossierUpdatedAtMatches(expected: Date) {
  return sql`date_trunc('milliseconds', ${projectDossiersTable.updatedAt}) = ${expected}`;
}
