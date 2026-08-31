import { createContext, useContext, type ReactNode } from "react";

type AdminAccessContextValue = {
  isMasterAdmin: boolean;
};

const AdminAccessContext = createContext<AdminAccessContextValue>({
  isMasterAdmin: false,
});

export function AdminAccessProvider({
  isMasterAdmin,
  children,
}: AdminAccessContextValue & { children: ReactNode }) {
  return (
    <AdminAccessContext.Provider value={{ isMasterAdmin }}>
      {children}
    </AdminAccessContext.Provider>
  );
}

export function useAdminAccess() {
  return useContext(AdminAccessContext);
}