// Keep provider constraints small. Pin membership, count and confidence are
// checked against the live catalog on the server, not encoded as a large enum.
export const showroomPortfolioAnalysisSchema = {
  type: "object" as const,
  properties: {
    titleEn: { type: "string" },
    titleEs: { type: "string" },
    descriptionEn: { type: "string" },
    descriptionEs: { type: "string" },
    type: { type: "string" },
    style: { type: "string" },
    material: { type: "string" },
    imageViews: {
      type: "array",
      items: { type: "string", enum: ["product", "installed", "details", "assembly", "pattern", "unknown"] },
    },
    pinAssignments: {
      type: "array",
      items: {
        type: "object",
        properties: {
          targetId: { type: "string" },
          pinStyle: { type: "string", enum: ["modern", "ornamental", "ranch", "unknown"] },
          pinFormat: { type: "string", enum: ["simple", "double-leaf", "panel", "luminaire", "staircase", "unknown"] },
          confidence: { type: "number" },
        },
        required: ["targetId", "pinStyle", "pinFormat", "confidence"],
        additionalProperties: false,
      },
    },
    pinReason: { type: "string" },
  },
  required: ["titleEn", "titleEs", "descriptionEn", "descriptionEs", "type", "style", "material", "imageViews", "pinAssignments", "pinReason"],
  additionalProperties: false,
};
