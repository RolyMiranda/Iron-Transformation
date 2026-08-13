import { useQuery } from "@tanstack/react-query";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";

export interface PublicShopSettings {
  shopEnabled?: boolean;
  showShopOnHome?: boolean;
}

export function useShopStatus() {
  return useQuery<PublicShopSettings>({
    queryKey: ["/api/seo/public-settings"],
    queryFn: async () => {
      const response = await fetch(`${BASE}/api/seo/public-settings`);
      if (!response.ok) throw new Error("Failed to load public settings");
      return response.json();
    },
    staleTime: 60_000,
  });
}