export function dateCell(value: Date | null): string {
  if (!value) return "";
  return new Intl.DateTimeFormat("en-US", {
    month: "2-digit",
    day: "2-digit",
    year: "numeric",
    timeZone: "UTC",
  }).format(value);
}

export function isCompletedInstallation(input: {
  status: string | null | undefined;
  finalDate: Date | null | undefined;
}): boolean {
  return input.status === "complete" && input.finalDate instanceof Date && !Number.isNaN(input.finalDate.getTime());
}

export function buildSafeProductionRow(input: {
  nom: string | null;
  receivedDate: Date | null;
  workOrder: string | null;
  finalDate: Date | null;
  planNumber: string | null;
  itemName: string | null;
  welder: string | null;
  price: number | null;
  quantity: number | null;
  total: number | null;
  process: string;
  extraData: Record<string, string | null>;
  singleLine: boolean;
  dossierPrice: number | null;
  dossierQuantity: number | null;
  dossierTotal: number | null;
}): Array<string | number> {
  return [
    input.nom ?? "",
    dateCell(input.receivedDate),
    input.extraData["Columna 1"] ?? "",
    input.workOrder ?? "",
    dateCell(input.finalDate),
    "",
    input.planNumber ?? "",
    input.itemName ?? "",
    input.welder ?? "",
    input.singleLine ? input.dossierPrice ?? "" : input.price ?? "",
    input.singleLine ? input.dossierQuantity ?? "" : input.quantity ?? "",
    input.singleLine ? input.dossierTotal ?? "" : input.total ?? "",
    input.process,
    input.extraData["Columna 2"] ?? "",
  ];
}