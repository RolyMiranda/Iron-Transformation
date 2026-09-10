export function generateStoreSku(internalCode: string | null | undefined): string {
  if (!internalCode) return "IT-UNKNOWN";
  return `IT-${internalCode}`;
}

export function mapSheetToProductSpecs(sheet: any) {
  return {
    units: sheet.units as "in" | "cm" | "mm",
    pieceType: sheet.pieceType,
    dimensions: sheet.dimensions,
    additionalMeasurements: sheet.additionalMeasurements,
    weight: sheet.weight,
    tolerances: sheet.tolerances,
    technicalDescription: sheet.technicalDescription,
    materials: sheet.materials,
    finishes: sheet.finishes,
    processes: sheet.processes,
    hardware: sheet.hardware,
    fabricationNotes: sheet.fabricationNotes,
    installationNotes: sheet.installationNotes,
    internalNotes: sheet.internalNotes,
  };
}
