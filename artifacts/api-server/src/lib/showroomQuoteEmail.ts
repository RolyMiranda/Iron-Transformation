export interface ShowroomQuoteEmailModel {
  name: string;
  quantity: number;
  imageUrl: string | null;
}

export interface ShowroomQuoteEmailDetails {
  category: string | null;
  models: ShowroomQuoteEmailModel[];
  customerNotes: string | null;
}

export interface QuoteNotificationRowInput {
  quoteId?: number | null;
  orderNumber?: string | null;
  customerName: string;
  customerEmail?: string | null;
  customerPhone?: string | null;
  location?: string | null;
  isShowroom: boolean;
  showroomCategory?: string | null;
  showroomModelCount: number;
  projectType: string;
  style?: string | null;
  material?: string | null;
  finish?: string | null;
  dimensions?: string | null;
  submittedAt: string;
}

const isAssetUrl = (value: string) => /^(?:https?:\/\/|\/(?!\/))/i.test(value.trim());

export function buildQuoteNotificationRows(input: QuoteNotificationRowInput): Array<[string, string | number]> {
  const rows: Array<[string, string | number]> = [];
  const addRow = (label: string, value: unknown) => {
    if (typeof value === "string" && value.trim() && !/^(?:not provided|not assigned|to confirm|unspecified|not specified)$/i.test(value.trim())) {
      rows.push([label, value.trim()]);
    } else if (typeof value === "number" && Number.isFinite(value)) {
      rows.push([label, value]);
    }
  };

  addRow("Quote", input.quoteId ? `#${input.quoteId}` : "");
  addRow("Order", input.orderNumber);
  addRow("Name", input.customerName);
  addRow("Email", input.customerEmail);
  addRow("Phone", input.customerPhone);
  addRow("Location", input.location);

  if (input.isShowroom) {
    if (!input.showroomModelCount) addRow("Product or category", input.showroomCategory);
  } else if (!/^(?:virtual showroom selection|virtual showroom category inquiry)$/i.test(input.projectType.trim())) {
    addRow("Project type", input.projectType);
  }
  addRow("Style", input.style);
  addRow("Material", input.material);
  addRow("Finish", input.finish);
  addRow("Dimensions", input.dimensions);
  addRow("Submitted", input.submittedAt);
  return rows;
}

export function parseShowroomQuoteEmailDetails(notes?: string | null): ShowroomQuoteEmailDetails {
  const lines = (notes ?? "").split(/\r?\n/);
  const models: ShowroomQuoteEmailModel[] = [];
  const legacyImages: string[] = [];
  let category: string | null = null;
  let customerNotes: string[] = [];
  let section: "models" | "legacy-images" | "customer-notes" | null = null;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      if (section === "customer-notes") customerNotes.push("");
      continue;
    }

    const categoryMatch = line.match(/^Product or category of interest:\s*(.+)$/i);
    if (categoryMatch) {
      category = categoryMatch[1].trim() || category;
      section = null;
      continue;
    }
    if (/^Virtual showroom selection:\s*$/i.test(line)) {
      section = "models";
      continue;
    }
    if (/^Image URLs:\s*$/i.test(line)) {
      section = "legacy-images";
      continue;
    }
    if (/^Customer notes:\s*/i.test(line)) {
      customerNotes.push(line.replace(/^Customer notes:\s*/i, ""));
      section = "customer-notes";
      continue;
    }
    if (/^Customer photos:\s*$/i.test(line)) {
      section = null;
      continue;
    }
    if (/^Model images:\s*$/i.test(line)) {
      section = "models";
      continue;
    }

    if (section === "legacy-images") {
      if (isAssetUrl(line)) legacyImages.push(line);
      else section = null;
      continue;
    }
    if (section === "customer-notes") {
      customerNotes.push(line);
      continue;
    }
    if (section === "models") {
      const numbered = line.match(/^\d+\.\s*(.+)$/);
      if (!numbered) continue;
      const segments = numbered[1].split(/\s+\|\s+/);
      const identity = segments[0].trim();
      const name = identity
        .replace(/^Model:\s*/i, "")
        .replace(/\s+\([^)]*\bID\s+\d+\)\s*$/i, "")
        .trim();
      if (!name) continue;

      const quantitySegment = segments.find((segment) => /^(?:Qty|Quantity):/i.test(segment));
      const quantityValue = quantitySegment?.match(/(\d+)/)?.[1];
      const imageSegment = segments.find((segment) => /^(?:Model )?Image(?: URL)?:/i.test(segment));
      const imageValue = imageSegment?.replace(/^(?:Model )?Image(?: URL)?:\s*/i, "").trim() ?? "";
      models.push({
        name,
        quantity: Math.max(1, Number(quantityValue) || 1),
        imageUrl: isAssetUrl(imageValue) ? imageValue : null,
      });
      continue;
    }

    if (/^Virtual showroom selection:/i.test(line)) {
      section = "models";
      const inline = line.replace(/^Virtual showroom selection:\s*/i, "").trim();
      if (inline) section = null;
    }
  }

  let legacyImageIndex = 0;
  const hasPerModelImages = models.some((model) => model.imageUrl);
  const normalizedModels = models.map((model) => {
    if (model.imageUrl || hasPerModelImages) return model;
    const imageUrl = legacyImages[legacyImageIndex++] ?? null;
    return { ...model, imageUrl };
  });

  return {
    category,
    models: normalizedModels,
    customerNotes: customerNotes.join("\n").trim() || null,
  };
}
