import { z } from "zod";

export const campaignGroupInput = z.object({ name: z.string().trim().min(1).max(160) });
export const campaignOrganizationInput = z.object({
  name: z.string().trim().min(1).max(160).optional(),
  subject: z.string().trim().max(240).optional(),
  htmlBody: z.string().max(500000).optional(),
  textBody: z.string().max(500000).optional(),
  addContactIds: z.array(z.number().int().positive()).max(5000).optional(),
  removeContactIds: z.array(z.number().int().positive()).max(5000).optional(),
  contacts: z.array(z.object({
    email: z.string().trim().toLowerCase().email().max(320),
    name: z.string().trim().max(160).optional(),
    company: z.string().trim().max(160).optional(),
    city: z.string().trim().max(160).optional(),
  })).min(1).max(1000).optional(),
  newContactsSubscribed: z.boolean().optional(),
}).refine((value) => Object.keys(value).some((key) => key !== "newContactsSubscribed"), {
  message: "Indica los cambios que deseas guardar.",
}).refine((value) => !(value.addContactIds ?? []).some((id) => value.removeContactIds?.includes(id)), {
  message: "No puedes añadir y retirar el mismo contacto a la vez.",
});

export function dedupeCampaignImport<T extends { email: string }>(contacts: T[]): T[] {
  return [...new Map(contacts.map((contact) => [
    contact.email.trim().toLowerCase(), { ...contact, email: contact.email.trim().toLowerCase() },
  ])).values()];
}
