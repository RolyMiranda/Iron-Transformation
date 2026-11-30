/** Contact seed data excluded from this GitHub export. */
export type ProspectGroup = "builders" | "contractors" | "architecture_design" | "other";

export type PartnerProspect = {
  email: string;
  name?: string;
  company: string;
  phone?: string;
  city: string;
  state: "FL";
  sourceUrl: string;
  notes: string;
  researchGroup?: ProspectGroup;
};

export const PARTNER_PROSPECTS: PartnerProspect[] = [];
