import { useEffect } from "react";
import { usePartners } from "@/src/context/PartnerContext";
import { useSession } from "@/src/context/SessionContext";
import { useSettings } from "@/src/context/SettingsContext";
import { listUsersApi } from "@/src/services/authService";
import {
  listCustomersApi,
  listSupplierCompaniesApi,
  listSuppliersApi,
} from "@/src/services/partnerService";
import {
  fetchStoreApi,
  listBranchesApi,
  listDiscountPresetsApi,
  listReviewFlagsApi,
} from "@/src/services/settingsService";

/**
 * Komponen non-visual yang memicu hydrate data dari backend podomoro-be
 * segera setelah user terautentikasi (isAuthenticated === true) & Online,
 * dengan kepatuhan RBAC ketat agar role kasir/admin tidak memicu 403 FORBIDDEN.
 */
export function StoreHydrationBridge() {
  const { isAuthenticated, currentUser, isOnline } = useSession();
  const { hydrateSettingsFromApi } = useSettings();
  const { hydratePartnersFromApi } = usePartners();

  useEffect(() => {
    if (!isAuthenticated || !currentUser || !isOnline) return;

    let active = true;
    const role = currentUser.role;
    const storeId = currentUser.storeId;
    const isOwner = role === "owner";
    const isAdminOrOwner = role === "owner" || role === "admin";

    const hydrate = async () => {
      const [
        storeRes,
        branchesRes,
        usersRes,
        presetsRes,
        reviewFlagsRes,
        companiesRes,
        suppliersRes,
        customersRes,
      ] = await Promise.allSettled([
        isAdminOrOwner ? fetchStoreApi() : Promise.resolve(null),
        listBranchesApi(),
        isOwner ? listUsersApi() : Promise.resolve(null),
        listDiscountPresetsApi(),
        isAdminOrOwner ? listReviewFlagsApi() : Promise.resolve(null),
        isAdminOrOwner ? listSupplierCompaniesApi() : Promise.resolve(null),
        isAdminOrOwner ? listSuppliersApi() : Promise.resolve(null),
        listCustomersApi(),
      ]);

      if (!active) return;

      hydrateSettingsFromApi({
        storeId,
        storeProfile:
          storeRes.status === "fulfilled" && storeRes.value
            ? storeRes.value.store
            : undefined,
        branches:
          branchesRes.status === "fulfilled"
            ? branchesRes.value
            : storeRes.status === "fulfilled" && storeRes.value
              ? storeRes.value.branches
              : undefined,
        users:
          usersRes.status === "fulfilled" && usersRes.value
            ? usersRes.value
            : undefined,
        discountPresets:
          presetsRes.status === "fulfilled" ? presetsRes.value : undefined,
        reviewFlags:
          reviewFlagsRes.status === "fulfilled" && reviewFlagsRes.value
            ? reviewFlagsRes.value
            : undefined,
      });

      hydratePartnersFromApi({
        storeId,
        supplierCompanies:
          companiesRes.status === "fulfilled" && companiesRes.value
            ? companiesRes.value
            : undefined,
        suppliers:
          suppliersRes.status === "fulfilled" && suppliersRes.value
            ? suppliersRes.value
            : undefined,
        customers:
          customersRes.status === "fulfilled" ? customersRes.value : undefined,
      });
    };

    void hydrate();

    return () => {
      active = false;
    };
  }, [
    isAuthenticated,
    currentUser,
    isOnline,
    hydrateSettingsFromApi,
    hydratePartnersFromApi,
  ]);

  return null;
}
