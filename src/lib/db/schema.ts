import {
  pgTable,
  text,
  integer,
  boolean,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

export const storeSettings = pgTable("store_settings", {
  id: text("id").primaryKey(),
  tradeName: text("trade_name").notNull().default("ÓTICA MARRA"),
  legalName: text("legal_name").default(""),
  cnpj: text("cnpj").default(""),
  phone: text("phone").default(""),
  whatsapp: text("whatsapp").default(""),
  address: text("address").default(""),
  logoFileId: uuid("logo_file_id"),
  receiptFooter: text("receipt_footer").default(
    "Agradecemos pela preferência! Conserve este recibo para garantia e retirada."
  ),
  receiptPrefix: text("receipt_prefix").notNull().default("REC"),
  defaultMinStock: integer("default_min_stock").notNull().default(2),
  themeAccent: text("theme_accent").notNull().default("wine"),
  sidebarSubtitle: text("sidebar_subtitle").notNull().default("Gestão Ótica"),
  whatsappReceiptTemplate: text("whatsapp_receipt_template").default(
    "Olá {cliente}! Segue o resumo do seu recibo {numero} na {otica}: Total {total}, Recebido {recebido}, Saldo restante {restante}."
  ),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const sessions = pgTable("sessions", {
  id: uuid("id").primaryKey().defaultRandom(),
  tokenHash: text("token_hash").notNull().unique(),
  userAgent: text("user_agent").default(""),
  ipAddress: text("ip_address").default(""),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  lastSeenAt: timestamp("last_seen_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
});

export const authLogs = pgTable("auth_logs", {
  id: uuid("id").primaryKey().defaultRandom(),
  event: text("event").notNull(),
  ipAddress: text("ip_address").default(""),
  userAgent: text("user_agent").default(""),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const storedFiles = pgTable("stored_files", {
  id: uuid("id").primaryKey().defaultRandom(),
  category: text("category").notNull(), // 'prescription' | 'product' | 'logo' | 'other'
  originalName: text("original_name").notNull(),
  mimeType: text("mime_type").notNull(),
  sizeBytes: integer("size_bytes").notNull(),
  storageDriver: text("storage_driver").notNull().default("local"),
  storageKey: text("storage_key").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
});

export const customers = pgTable("customers", {
  id: uuid("id").primaryKey().defaultRandom(),
  fullName: text("full_name").notNull(),
  cpf: text("cpf").default(""),
  phone: text("phone").default(""),
  birthDate: text("birth_date").default(""),
  address: text("address").default(""),
  notes: text("notes").default(""),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
});

export const prescriptions = pgTable("prescriptions", {
  id: uuid("id").primaryKey().defaultRandom(),
  customerId: uuid("customer_id")
    .notNull()
    .references(() => customers.id),
  prescriptionDate: text("prescription_date").default(""),
  doctorName: text("doctor_name").default(""),
  doctorCrm: text("doctor_crm").default(""),
  odSpherical: text("od_spherical").default(""),
  odCylindrical: text("od_cylindrical").default(""),
  odAxis: text("od_axis").default(""),
  odAddition: text("od_addition").default(""),
  oeSpherical: text("oe_spherical").default(""),
  oeCylindrical: text("oe_cylindrical").default(""),
  oeAxis: text("oe_axis").default(""),
  oeAddition: text("oe_addition").default(""),
  pd: text("pd").default(""),
  mountingHeight: text("mounting_height").default(""),
  notes: text("notes").default(""),
  imageFileId: uuid("image_file_id").references(() => storedFiles.id),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
});

export const suppliers = pgTable("suppliers", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  document: text("document").default(""),
  phone: text("phone").default(""),
  whatsapp: text("whatsapp").default(""),
  email: text("email").default(""),
  address: text("address").default(""),
  notes: text("notes").default(""),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
});

export const products = pgTable("products", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  sku: text("sku").notNull(),
  barcode: text("barcode").default(""),
  category: text("category").notNull(), // ARMACOES | LENTES | OCULOS_SOL | ACESSORIOS | OUTROS
  brand: text("brand").default(""),
  model: text("model").default(""),
  color: text("color").default(""),
  size: text("size").default(""),
  costCents: integer("cost_cents").notNull().default(0),
  salePriceCents: integer("sale_price_cents").notNull().default(0),
  stockQty: integer("stock_qty").notNull().default(0),
  minStock: integer("min_stock").notNull().default(2),
  supplierId: uuid("supplier_id").references(() => suppliers.id),
  description: text("description").default(""),
  imageFileId: uuid("image_file_id").references(() => storedFiles.id),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
});

export const stockMovements = pgTable("stock_movements", {
  id: uuid("id").primaryKey().defaultRandom(),
  productId: uuid("product_id")
    .notNull()
    .references(() => products.id),
  type: text("type").notNull(), // IN | OUT | SALE | SALE_CANCEL | ADJUSTMENT
  quantity: integer("quantity").notNull(),
  previousStock: integer("previous_stock").notNull(),
  newStock: integer("new_stock").notNull(),
  unitCostCents: integer("unit_cost_cents").default(0),
  reason: text("reason").default(""),
  negativeAuthorized: boolean("negative_authorized").notNull().default(false),
  negativeAuthReason: text("negative_auth_reason").default(""),
  supplierId: uuid("supplier_id").references(() => suppliers.id),
  saleId: uuid("sale_id"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const sales = pgTable("sales", {
  id: uuid("id").primaryKey().defaultRandom(),
  saleNumber: text("sale_number").notNull().unique(),
  customerId: uuid("customer_id")
    .notNull()
    .references(() => customers.id),
  saleDate: text("sale_date").notNull(), // YYYY-MM-DD
  subtotalCents: integer("subtotal_cents").notNull(),
  discountCents: integer("discount_cents").notNull().default(0),
  totalCents: integer("total_cents").notNull(),
  paidCents: integer("paid_cents").notNull().default(0),
  paymentStatus: text("payment_status").notNull().default("PENDING"), // PAID | PARTIAL | PENDING | CANCELLED
  isPrescriptionGlasses: boolean("is_prescription_glasses")
    .notNull()
    .default(false),
  prescriptionId: uuid("prescription_id").references(() => prescriptions.id),
  frameDescription: text("frame_description").default(""),
  lensDescription: text("lens_description").default(""),
  additionalServices: text("additional_services").default(""),
  deliveryDeadline: text("delivery_deadline").default(""),
  deliveryStatus: text("delivery_status").default("EM_PRODUCAO"), // EM_PRODUCAO | PRONTO | ENTREGUE
  notes: text("notes").default(""),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
});

export const saleItems = pgTable("sale_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  saleId: uuid("sale_id")
    .notNull()
    .references(() => sales.id),
  productId: uuid("product_id").references(() => products.id),
  description: text("description").notNull(),
  itemType: text("item_type").notNull().default("PRODUCT"), // PRODUCT | SERVICE | CUSTOM
  quantity: integer("quantity").notNull().default(1),
  unitPriceCents: integer("unit_price_cents").notNull(),
  unitCostCents: integer("unit_cost_cents").notNull().default(0),
  totalCents: integer("total_cents").notNull(),
});

export const salePayments = pgTable("sale_payments", {
  id: uuid("id").primaryKey().defaultRandom(),
  saleId: uuid("sale_id")
    .notNull()
    .references(() => sales.id),
  paymentMethod: text("payment_method").notNull(), // DINHEIRO | PIX | DEBITO | CREDITO | TRANSFERENCIA | PARCELAMENTO | OUTROS
  amountCents: integer("amount_cents").notNull(),
  installmentsCount: integer("installments_count").notNull().default(1),
  receivedImmediately: boolean("received_immediately").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const installments = pgTable("installments", {
  id: uuid("id").primaryKey().defaultRandom(),
  saleId: uuid("sale_id")
    .notNull()
    .references(() => sales.id),
  salePaymentId: uuid("sale_payment_id")
    .notNull()
    .references(() => salePayments.id),
  customerId: uuid("customer_id")
    .notNull()
    .references(() => customers.id),
  installmentNumber: integer("installment_number").notNull(),
  totalInstallments: integer("total_installments").notNull(),
  amountCents: integer("amount_cents").notNull(),
  dueDate: text("due_date").notNull(), // YYYY-MM-DD
  paidAt: text("paid_at"),
  paidMethod: text("paid_method"),
  status: text("status").notNull().default("PENDING"), // PENDING | PAID | CANCELLED
  notes: text("notes").default(""),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const financialTransactions = pgTable("financial_transactions", {
  id: uuid("id").primaryKey().defaultRandom(),
  type: text("type").notNull(), // INCOME | EXPENSE
  category: text("category").notNull(),
  description: text("description").notNull(),
  amountCents: integer("amount_cents").notNull(),
  dueDate: text("due_date").notNull(), // YYYY-MM-DD
  paymentDate: text("payment_date"), // YYYY-MM-DD | null
  paymentMethod: text("payment_method").notNull().default("DINHEIRO"),
  status: text("status").notNull().default("PAID"), // PAID | PENDING
  customerId: uuid("customer_id").references(() => customers.id),
  supplierId: uuid("supplier_id").references(() => suppliers.id),
  saleId: uuid("sale_id").references(() => sales.id),
  installmentId: uuid("installment_id").references(() => installments.id),
  notes: text("notes").default(""),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
});

export const receipts = pgTable("receipts", {
  id: uuid("id").primaryKey().defaultRandom(),
  receiptNumber: text("receipt_number").notNull().unique(),
  saleId: uuid("sale_id")
    .notNull()
    .references(() => sales.id),
  customerId: uuid("customer_id")
    .notNull()
    .references(() => customers.id),
  issueDate: text("issue_date").notNull(), // YYYY-MM-DD
  description: text("description").notNull(),
  totalCents: integer("total_cents").notNull(),
  receivedCents: integer("received_cents").notNull(),
  remainingCents: integer("remaining_cents").notNull(),
  paymentMethodSummary: text("payment_method_summary").notNull(),
  notes: text("notes").default(""),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});
