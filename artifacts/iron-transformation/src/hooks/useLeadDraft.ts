import { useEffect, useState } from "react";
import { useQuoteDraftAutosave } from "./useQuoteDraftAutosave";

// Shared by the compact quote forms, which otherwise only submit final quotes.
export function useLeadDraft(contact: {
  name: string; phone: string; email: string; city?: string; zipCode?: string;
  project: string; source: string; notes?: string; customerType?: string;
  contactPreference?: "call" | "email";
  step?: number;
  uploadedPhotos?: { name: string; url: string }[];
}, submitted: boolean) {
  const [flowId] = useState(() => crypto.randomUUID());
  const family = `${contact.source} ${contact.project}`;
  const projectId = /door|puerta/i.test(family) ? "door"
    : /fenc|cerca|reja/i.test(family) ? "fence"
    : /rail|stair|barandal|baranda|escalera/i.test(family) ? "rail"
    : /ornament|light|lumin|ilumin/i.test(family) ? "ornament"
    : /gate|port[oó]n/i.test(family) ? "gate" : "custom";
  const draft = useQuoteDraftAutosave({
    flowId, projectId, contextId: "home", step: contact.step ?? 1,
    formData: {
      customerName: contact.name, customerPhone: contact.phone,
      customerEmail: contact.email, city: contact.city || "",
      zipCode: contact.zipCode || "",
      projectType: contact.project, pageSource: contact.source,
      ...(contact.customerType ? { customerType: contact.customerType } : {}),
      notes: contact.notes || "",
      contactPreference: contact.contactPreference ?? (contact.phone.trim() ? "call" : "email"),
    },
    uploadedPhotos: contact.uploadedPhotos ?? [],
  }, !submitted && Boolean(contact.phone.trim() || contact.email.trim()));
  useEffect(() => { if (submitted) draft.complete(); }, [submitted]);
  return draft;
}
