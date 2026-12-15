import { adminSupabase } from "../lib/supabase.js";

function requireAdminClient() {
  if (!adminSupabase) throw new Error("Supabase is not configured.");
  return adminSupabase;
}

export async function getInvoiceHeaderSettings() {
  const { data, error } = await requireAdminClient()
    .from("invoice_settings")
    .select("business_details")
    .eq("id", "default")
    .maybeSingle();
  if (error) throw error;
  return data?.business_details ?? null;
}

export async function saveInvoiceHeaderSettings(businessDetails) {
  const { data, error } = await requireAdminClient()
    .from("invoice_settings")
    .upsert({
      id: "default",
      business_details: businessDetails,
      updated_at: new Date().toISOString(),
    }, { onConflict: "id" })
    .select("business_details")
    .single();
  if (error) throw error;
  return data.business_details;
}

function mapCustomProduct(row) {
  return {
    id: row.id,
    name: row.name,
    unitPrice: Number(row.default_unit_price),
  };
}

function mapCustomCustomer(row) {
  return {
    id: row.id,
    name: row.name ?? "",
    phone: row.phone ?? "",
    address: row.address ?? "",
  };
}

function mapDeliveryPartner(row) {
  return {
    id: row.id,
    name: row.name,
    deliveryCharge: Number(row.delivery_charge ?? 0),
  };
}

export async function getInvoiceDeliveryPartners() {
  const { data, error } = await requireAdminClient()
    .from("invoice_delivery_partners")
    .select("id, name, delivery_charge")
    .order("name");
  if (error) throw error;
  return data.map(mapDeliveryPartner);
}

export async function saveInvoiceDeliveryPartner({ id, name, deliveryCharge }) {
  const normalizedName = name.trim().toLocaleLowerCase();
  const parsedCharge = Number(deliveryCharge);
  if (!normalizedName) throw new Error("Enter a delivery partner name.");
  if (!Number.isFinite(parsedCharge) || parsedCharge < 0) {
    throw new Error("Enter a valid delivery charge.");
  }
  const values = {
    normalized_name: normalizedName,
    name: name.trim(),
    delivery_charge: parsedCharge,
    updated_at: new Date().toISOString(),
  };
  const client = requireAdminClient();
  const query = id
    ? client.from("invoice_delivery_partners").update(values).eq("id", id)
    : client.from("invoice_delivery_partners").upsert(values, { onConflict: "normalized_name" });
  const { data, error } = await query.select("id, name, delivery_charge").single();
  if (error) throw error;
  return mapDeliveryPartner(data);
}

export async function deleteInvoiceDeliveryPartner(id) {
  const { error } = await requireAdminClient()
    .from("invoice_delivery_partners")
    .delete()
    .eq("id", id);
  if (error) throw error;
}

export async function getInvoiceCustomProducts() {
  const { data, error } = await requireAdminClient()
    .from("invoice_custom_products")
    .select("id, name, default_unit_price")
    .order("name");
  if (error) throw error;
  return data.map(mapCustomProduct);
}

export async function saveInvoiceCustomProduct({ id, name, unitPrice }) {
  const normalizedName = name.trim().toLocaleLowerCase();
  if (!normalizedName) throw new Error("Enter a product name.");
  const parsedUnitPrice = Number(unitPrice);
  if (!Number.isFinite(parsedUnitPrice) || parsedUnitPrice < 0) {
    throw new Error("Enter a valid product price.");
  }
  const client = requireAdminClient();
  const values = {
    normalized_name: normalizedName,
    name: name.trim(),
    default_unit_price: parsedUnitPrice,
    updated_at: new Date().toISOString(),
  };
  const query = id
    ? client.from("invoice_custom_products").update(values).eq("id", id)
    : client.from("invoice_custom_products").upsert(values, { onConflict: "normalized_name" });
  const { data, error } = await query.select("id, name, default_unit_price").single();
  if (error) throw error;
  return mapCustomProduct(data);
}

export async function deleteInvoiceCustomProduct(id) {
  const { error } = await requireAdminClient()
    .from("invoice_custom_products")
    .delete()
    .eq("id", id);
  if (error) throw error;
}

export async function getInvoiceCustomCustomers() {
  const { data, error } = await requireAdminClient()
    .from("invoice_custom_customers")
    .select("id, name, phone, address")
    .order("name");
  if (error) throw error;
  return data.map(mapCustomCustomer);
}

export async function saveInvoiceCustomCustomer({ id, name = "", phone = "", address = "" }) {
  const customer = {
    name: name.trim(),
    phone: phone.trim(),
    address: address.trim(),
  };
  const normalizedKey = JSON.stringify([
    customer.name.toLocaleLowerCase(),
    customer.phone.toLocaleLowerCase(),
    customer.name || customer.phone ? "" : customer.address.toLocaleLowerCase(),
  ]);
  if (!customer.name && !customer.phone && !customer.address) {
    throw new Error("Enter at least one customer detail.");
  }
  const client = requireAdminClient();
  const values = {
    normalized_key: normalizedKey,
    ...customer,
    updated_at: new Date().toISOString(),
  };
  const query = id
    ? client.from("invoice_custom_customers").update(values).eq("id", id)
    : client.from("invoice_custom_customers").upsert(values, { onConflict: "normalized_key" });
  const { data, error } = await query.select("id, name, phone, address").single();
  if (error) throw error;
  return mapCustomCustomer(data);
}

export async function deleteInvoiceCustomCustomer(id) {
  const { error } = await requireAdminClient()
    .from("invoice_custom_customers")
    .delete()
    .eq("id", id);
  if (error) throw error;
}

function mapInvoice(row) {
  return {
    id: row.id,
    invoiceNumber: row.invoice_number,
    businessDetails: row.business_details,
    customerDetails: row.customer_details,
    items: row.items,
    issueDate: row.issue_date,
    dueDate: row.due_date ?? "",
    status: row.status ?? "draft",
    notes: row.notes ?? "",
    subtotal: Number(row.subtotal),
    discountRate: Number(row.discount_rate ?? 0),
    discountAmount: Number(row.discount_amount ?? 0),
    deliveryChargeEnabled: row.delivery_charge_enabled === true,
    deliveryCharge: Number(row.delivery_charge ?? 0),
    freeDelivery: row.free_delivery === true,
    taxRate: Number(row.tax_rate),
    taxAmount: Number(row.tax_amount),
    total: Number(row.total),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

const INVOICE_FIELDS = [
  "id",
  "invoice_number",
  "business_details",
  "customer_details",
  "items",
  "issue_date",
  "due_date",
  "status",
  "notes",
  "subtotal",
  "discount_rate",
  "discount_amount",
  "delivery_charge_enabled",
  "delivery_charge",
  "free_delivery",
  "tax_rate",
  "tax_amount",
  "total",
  "created_at",
  "updated_at",
].join(", ");

export async function getInvoices() {
  const client = requireAdminClient();
  const pageSize = 500;
  const rows = [];
  let offset = 0;

  while (true) {
    const { data, count, error } = await client
      .from("invoices")
      .select(INVOICE_FIELDS, { count: "exact" })
      .order("issue_date", { ascending: false })
      .order("created_at", { ascending: false })
      .order("id", { ascending: true })
      .range(offset, offset + pageSize - 1);
    if (error) throw error;

    rows.push(...data);
    offset += data.length;
    if (data.length < pageSize || (count !== null && offset >= count)) break;
  }

  return rows.map(mapInvoice);
}

export async function getInvoiceDashboardStats() {
  const client = requireAdminClient();
  const pageSize = 1000;
  const stats = {
    totalInvoices: 0,
    draftInvoices: 0,
    savedInvoices: 0,
    invoiceTotal: 0,
    draftTotal: 0,
    savedTotal: 0,
  };
  let from = 0;

  while (true) {
    const { data, count, error } = await client
      .from("invoices")
      .select("total, status", { count: "exact" })
      .order("created_at", { ascending: false })
      .range(from, from + pageSize - 1);
    if (error) throw error;

    stats.totalInvoices = count ?? stats.totalInvoices;
    for (const invoice of data) {
      const total = Number(invoice.total);
      if (!Number.isFinite(total)) {
        throw new Error("Invoice dashboard returned an invalid invoice total.");
      }
      stats.invoiceTotal += total;
      if (invoice.status === "draft") {
        stats.draftInvoices += 1;
        stats.draftTotal += total;
      } else if (["saved", "sent", "paid"].includes(invoice.status)) {
        stats.savedInvoices += 1;
        stats.savedTotal += total;
      } else {
        throw new Error("Invoice dashboard returned an invalid invoice status.");
      }
    }

    if (data.length < pageSize || from + data.length >= stats.totalInvoices) break;
    from += pageSize;
  }

  return stats;
}

export async function saveInvoice(invoice) {
  const client = requireAdminClient();
  const values = {
    invoice_number: invoice.invoiceNumber.trim(),
    auto_number: invoice.autoNumber === true && !invoice.id,
    business_details: invoice.businessDetails,
    customer_details: invoice.customerDetails,
    items: invoice.items.map((item) => ({
      productId: item.productId || null,
      invoiceCustomProductId: item.invoiceCustomProductId || null,
      variantIndex: Number(item.variantIndex ?? 0),
      description: item.description.trim(),
      quantity: Number(item.quantity),
      unitPrice: Number(item.unitPrice),
    })),
    issue_date: invoice.issueDate,
    due_date: invoice.dueDate || null,
    status: invoice.status ?? "draft",
    notes: invoice.notes.trim(),
    subtotal: invoice.subtotal,
    discount_rate: invoice.discountRate ?? 0,
    discount_amount: invoice.discountAmount ?? 0,
    delivery_charge_enabled: invoice.deliveryChargeEnabled === true,
    delivery_charge: invoice.deliveryCharge ?? 0,
    free_delivery: invoice.freeDelivery === true,
    tax_rate: invoice.taxRate,
    tax_amount: invoice.taxAmount,
    total: invoice.total,
    updated_at: new Date().toISOString(),
  };
  const query = invoice.id
    ? client.from("invoices").update(values).eq("id", invoice.id)
    : client.from("invoices").insert(values);
  const { data, error } = await query.select("*").single();
  if (error) throw error;
  return mapInvoice(data);
}

export async function deleteInvoice(id) {
  const { error } = await requireAdminClient()
    .from("invoices")
    .delete()
    .eq("id", id);
  if (error) throw error;
}

export async function updateInvoiceStatus(id, status) {
  if (!["draft", "saved", "sent", "paid"].includes(status)) {
    throw new Error("Choose a valid invoice status.");
  }
  const { data, error } = await requireAdminClient()
    .from("invoices")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select("*")
    .single();
  if (error) throw error;
  return mapInvoice(data);
}
