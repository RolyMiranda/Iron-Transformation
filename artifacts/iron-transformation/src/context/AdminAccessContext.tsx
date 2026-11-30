import { createContext, useContext, type ReactNode } from "react";

type AdminAccessContextValue = {
  isMasterAdmin: boolean;
  isFullAdmin: boolean;
};

const AdminAccessContext = createContext<AdminAccessContextValue>({
  isMasterAdmin: false,
  isFullAdmin: false,
});

export function AdminAccessProvider({
  isMasterAdmin,
  isFullAdmin,
  children,
}: AdminAccessContextValue & { children: ReactNode }) {
  return (
    <AdminAccessContext.Provider value={{ isMasterAdmin, isFullAdmin }}>
      {children}
    </AdminAccessContext.Provider>
  );
}

export function useAdminAccess() {
  return useContext(AdminAccessContext);
}