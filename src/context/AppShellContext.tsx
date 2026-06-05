/**
 * Cross-cutting UI state that any page should be able to read or trigger:
 *  - the bucket form modal (open in "add" or "edit" mode from anywhere)
 *  - the mobile sidebar toggle
 *
 * Lives at the root-route level, above <Outlet />, so any page can call
 * `useAppShell()` to coordinate with the layout.
 */

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

interface AppShellApi {
  // Bucket modal
  openAddBucket: () => void;
  openEditBucket: (bucketId: string) => void;
  closeBucketModal: () => void;
  bucketModal:
    | { open: false }
    | { open: true; mode: "add" }
    | { open: true; mode: "edit"; bucketId: string };

  // Mobile sidebar
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  toggleSidebar: () => void;
}

const AppShellContext = createContext<AppShellApi | null>(null);

export function useAppShell(): AppShellApi {
  const ctx = useContext(AppShellContext);
  if (!ctx) {
    throw new Error("useAppShell must be used inside <AppShellProvider />");
  }
  return ctx;
}

export function AppShellProvider({ children }: { children: ReactNode }) {
  const [bucketModal, setBucketModal] = useState<AppShellApi["bucketModal"]>({
    open: false,
  });
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const openAddBucket = useCallback(
    () => setBucketModal({ open: true, mode: "add" }),
    [],
  );
  const openEditBucket = useCallback(
    (bucketId: string) =>
      setBucketModal({ open: true, mode: "edit", bucketId }),
    [],
  );
  const closeBucketModal = useCallback(
    () => setBucketModal({ open: false }),
    [],
  );
  const toggleSidebar = useCallback(
    () => setSidebarOpen((o) => !o),
    [],
  );

  const value = useMemo<AppShellApi>(
    () => ({
      bucketModal,
      openAddBucket,
      openEditBucket,
      closeBucketModal,
      sidebarOpen,
      setSidebarOpen,
      toggleSidebar,
    }),
    [
      bucketModal,
      openAddBucket,
      openEditBucket,
      closeBucketModal,
      sidebarOpen,
      toggleSidebar,
    ],
  );

  return (
    <AppShellContext.Provider value={value}>
      {children}
    </AppShellContext.Provider>
  );
}
