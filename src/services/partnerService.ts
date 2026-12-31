import { apiRequest } from "@/src/services/apiClient";
import { API_ENDPOINTS } from "@/src/services/endpoints";
import type { Customer, Supplier, SupplierCompany } from "@/src/types/pos";

export type CreateCustomerInput = Omit<
  Customer,
  "id" | "frequentProductIds" | "segment" | "initialMonthlySpend"
>;

// ============================================================================
// Endpoint Supplier Companies, Suppliers & Customers (podomoro-be)
// ============================================================================

export async function listSupplierCompaniesApi(
  signal?: AbortSignal,
): Promise<SupplierCompany[]> {
  const res = await apiRequest<{ companies: SupplierCompany[] }>(
    API_ENDPOINTS.partners.supplierCompanies,
    { method: "GET", authMode: "app", signal },
  );
  return res.companies;
}

export async function createSupplierCompanyApi(
  name: string,
): Promise<SupplierCompany> {
  const res = await apiRequest<{ company: SupplierCompany }>(
    API_ENDPOINTS.partners.supplierCompanies,
    { method: "POST", authMode: "app", body: { name } },
  );
  return res.company;
}

export async function updateSupplierCompanyApi(
  id: string,
  name: string,
): Promise<SupplierCompany> {
  const res = await apiRequest<{ company: SupplierCompany }>(
    API_ENDPOINTS.partners.supplierCompanyById(id),
    { method: "PATCH", authMode: "app", body: { name } },
  );
  return res.company;
}

export async function deleteSupplierCompanyApi(id: string): Promise<void> {
  await apiRequest<{ deleted: boolean }>(
    API_ENDPOINTS.partners.supplierCompanyById(id),
    { method: "DELETE", authMode: "app" },
  );
}

export async function listSuppliersApi(
  signal?: AbortSignal,
): Promise<Supplier[]> {
  const res = await apiRequest<{ suppliers: Supplier[] }>(
    API_ENDPOINTS.partners.suppliers,
    { method: "GET", authMode: "app", signal },
  );
  return res.suppliers.map((s) => ({
    ...s,
    whatsapp: s.whatsapp ?? "",
    visitDays: s.visitDays ?? "",
    categories: s.categories ?? [],
  }));
}

export async function createSupplierApi(
  input: Omit<Supplier, "id">,
): Promise<Supplier> {
  const res = await apiRequest<{ supplier: Supplier }>(
    API_ENDPOINTS.partners.suppliers,
    { method: "POST", authMode: "app", body: input },
  );
  return res.supplier;
}

export async function updateSupplierApi(
  supplierId: string,
  input: Partial<Omit<Supplier, "id">>,
): Promise<Supplier> {
  const res = await apiRequest<{ supplier: Supplier }>(
    API_ENDPOINTS.partners.supplierById(supplierId),
    { method: "PATCH", authMode: "app", body: input },
  );
  return res.supplier;
}

export async function deleteSupplierApi(supplierId: string): Promise<void> {
  await apiRequest<{ deleted: boolean }>(
    API_ENDPOINTS.partners.supplierById(supplierId),
    { method: "DELETE", authMode: "app" },
  );
}

export async function listCustomersApi(
  signal?: AbortSignal,
): Promise<Customer[]> {
  const res = await apiRequest<{ customers: Customer[] }>(
    API_ENDPOINTS.partners.customers,
    { method: "GET", authMode: "app", signal },
  );
  return res.customers.map(normalizeCustomer);
}

export async function createCustomerApi(
  input: CreateCustomerInput & {
    segment?: Customer["segment"];
    initialMonthlySpend?: number;
  },
): Promise<Customer> {
  const res = await apiRequest<{ customer: Customer }>(
    API_ENDPOINTS.partners.customers,
    {
      method: "POST",
      authMode: "app",
      body: {
        name: input.name,
        phone: input.phone || undefined,
        type: input.type,
        segment:
          input.segment ?? (input.type === "Grosir" ? "Langganan" : "Reguler"),
        originBranchId: input.originBranchId,
        initialMonthlySpend: input.initialMonthlySpend ?? 0,
      },
    },
  );
  return normalizeCustomer(res.customer);
}

export async function updateCustomerApi(
  customerId: string,
  patch: Partial<
    Pick<
      Customer,
      "name" | "phone" | "type" | "segment" | "originBranchId" | "isActive"
    >
  >,
): Promise<Customer> {
  const res = await apiRequest<{ customer: Customer }>(
    API_ENDPOINTS.partners.customerById(customerId),
    { method: "PATCH", authMode: "app", body: patch },
  );
  return normalizeCustomer(res.customer);
}

function normalizeCustomer(c: Customer): Customer {
  return {
    ...c,
    phone: c.phone ?? "",
    initialMonthlySpend: Number(c.initialMonthlySpend),
    frequentProductIds: c.frequentProductIds ?? [],
  };
}
