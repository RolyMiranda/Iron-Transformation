import type { PartnerProspect, ProspectGroup } from "./partnerProspects";

type ResearchedProspect = PartnerProspect & { researchGroup: ProspectGroup };

/** Contact seed data excluded from this GitHub export. */
export const RESEARCHED_PARTNER_PROSPECTS: ResearchedProspect[] = [];
