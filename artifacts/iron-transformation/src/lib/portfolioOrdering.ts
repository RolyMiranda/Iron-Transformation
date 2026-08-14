import type { PortfolioProject } from "@workspace/api-client-react";

type DatedPortfolioProject = PortfolioProject & { createdAt?: string };

/**
 * Public portfolio responses include the persisted creation timestamp even
 * though older generated clients did not expose it. The id is the stable
 * tie-breaker for projects created in the same batch.
 */
export function newestPortfolioFirst(projects: PortfolioProject[]): PortfolioProject[] {
  return [...projects].sort((a, b) => {
    const aCreatedAt = (a as DatedPortfolioProject).createdAt;
    const bCreatedAt = (b as DatedPortfolioProject).createdAt;
    const dateDifference = (bCreatedAt ? Date.parse(bCreatedAt) : 0) - (aCreatedAt ? Date.parse(aCreatedAt) : 0);
    return dateDifference || b.id - a.id;
  });
}