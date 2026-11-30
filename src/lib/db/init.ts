type SqlExecutor = {
  execute: (sql: string) => Promise<unknown>;
  isSchemaReady?: () => Promise<boolean>;
};

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS store_settings (
    id TEXT PRIMARY KEY,
    trade_name TEXT NOT NULL DEFAULT 'ÓTICA MARRA',
    legal_name TEXT DEFAULT '',
    cnpj TEXT DEFAULT '',
    phone TEXT DEFAULT '',
    whatsapp TEXT DEFAULT '',
    address TEXT DEFAULT '',
    logo_file_id UUID,
    receipt_footer TEXT DEFAULT 'Agradecemos pela preferência! Conserve este recibo para garantia e retirada.',
    receipt_prefix TEXT NOT NULL DEFAULT 'REC',
    default_min_stock INTEGER NOT NULL DEFAULT 2,
    theme_accent TEXT NOT NULL DEFAULT 'wine',
    sidebar_subtitle TEXT NOT NULL DEFAULT 'Gestão Ótica',
    whatsapp_receipt_template TEXT DEFAULT 'Olá {cliente}! Segue o resumo do seu recibo {numero} na {otica}: Total {total}, Recebido {recebido}, Saldo restante {restante}.',
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );`,
  `CREATE TABLE IF NOT EXISTS sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    token_hash TEXT NOT NULL UNIQUE,
    user_agent TEXT DEFAULT '',
    ip_address TEXT DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL,
    revoked_at TIMESTAMPTZ
  );`,
  `CREATE INDEX IF NOT EXISTS idx_sessions_token_hash ON sessions(token_hash);`,
  `CREATE TABLE IF NOT EXISTS auth_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event TEXT NOT NULL,
    ip_address TEXT DEFAULT '',
    user_agent TEXT DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );`,
  `CREATE TABLE IF NOT EXISTS stored_files (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    category TEXT NOT NULL,
    original_name TEXT NOT NULL,
    mime_type TEXT NOT NULL,
    size_bytes INTEGER NOT NULL,
    storage_driver TEXT NOT NULL DEFAULT 'local',
    storage_key TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
  );`,
  `CREATE TABLE IF NOT EXISTS customers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    full_name TEXT NOT NULL,
    cpf TEXT DEFAULT '',
    phone TEXT DEFAULT '',
    birth_date TEXT DEFAULT '',
    address TEXT DEFAULT '',
    notes TEXT DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
  );`,
  `CREATE INDEX IF NOT EXISTS idx_customers_name ON customers(full_name);`,
  `CREATE TABLE IF NOT EXISTS prescriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id UUID NOT NULL REFERENCES customers(id),
    prescription_date TEXT DEFAULT '',
    doctor_name TEXT DEFAULT '',
    doctor_crm TEXT DEFAULT '',
    od_spherical TEXT DEFAULT '',
    od_cylindrical TEXT DEFAULT '',
    od_axis TEXT DEFAULT '',
    od_addition TEXT DEFAULT '',
    oe_spherical TEXT DEFAULT '',
    oe_cylindrical TEXT DEFAULT '',
    oe_axis TEXT DEFAULT '',
    oe_addition TEXT DEFAULT '',
    pd TEXT DEFAULT '',
    mounting_height TEXT DEFAULT '',
    notes TEXT DEFAULT '',
    image_file_id UUID REFERENCES stored_files(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
  );`,
  `CREATE INDEX IF NOT EXISTS idx_prescriptions_customer ON prescriptions(customer_id);`,
  `CREATE TABLE IF NOT EXISTS suppliers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    document TEXT DEFAULT '',
    phone TEXT DEFAULT '',
    whatsapp TEXT DEFAULT '',
    email TEXT DEFAULT '',
    address TEXT DEFAULT '',
    notes TEXT DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
  );`,
  `CREATE TABLE IF NOT EXISTS products (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    sku TEXT NOT NULL,
    barcode TEXT DEFAULT '',
    category TEXT NOT NULL,
    brand TEXT DEFAULT '',
    model TEXT DEFAULT '',
    color TEXT DEFAULT '',
    size TEXT DEFAULT '',
    cost_cents INTEGER NOT NULL DEFAULT 0,
    sale_price_cents INTEGER NOT NULL DEFAULT 0,
    stock_qty INTEGER NOT NULL DEFAULT 0,
    min_stock INTEGER NOT NULL DEFAULT 2,
    supplier_id UUID REFERENCES suppliers(id),
    description TEXT DEFAULT '',
    image_file_id UUID REFERENCES stored_files(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
  );`,
  `CREATE INDEX IF NOT EXISTS idx_products_sku ON products(sku);`,
  `CREATE INDEX IF NOT EXISTS idx_products_category ON products(category);`,
  `CREATE TABLE IF NOT EXISTS stock_movements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id UUID NOT NULL REFERENCES products(id),
    type TEXT NOT NULL,
    quantity INTEGER NOT NULL,
    previous_stock INTEGER NOT NULL,
    new_stock INTEGER NOT NULL,
    unit_cost_cents INTEGER DEFAULT 0,
    reason TEXT DEFAULT '',
    negative_authorized BOOLEAN NOT NULL DEFAULT FALSE,
    negative_auth_reason TEXT DEFAULT '',
    supplier_id UUID REFERENCES suppliers(id),
    sale_id UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );`,
  `CREATE INDEX IF NOT EXISTS idx_stock_movements_product ON stock_movements(product_id);`,
  `CREATE TABLE IF NOT EXISTS sales (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sale_number TEXT NOT NULL UNIQUE,
    customer_id UUID NOT NULL REFERENCES customers(id),
    sale_date TEXT NOT NULL,
    subtotal_cents INTEGER NOT NULL,
    discount_cents INTEGER NOT NULL DEFAULT 0,
    total_cents INTEGER NOT NULL,
    paid_cents INTEGER NOT NULL DEFAULT 0,
    payment_status TEXT NOT NULL DEFAULT 'PENDING',
    is_prescription_glasses BOOLEAN NOT NULL DEFAULT FALSE,
    prescription_id UUID REFERENCES prescriptions(id),
    frame_description TEXT DEFAULT '',
    lens_description TEXT DEFAULT '',
    additional_services TEXT DEFAULT '',
    delivery_deadline TEXT DEFAULT '',
    delivery_status TEXT DEFAULT 'EM_PRODUCAO',
    notes TEXT DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
  );`,
  `CREATE INDEX IF NOT EXISTS idx_sales_customer ON sales(customer_id);`,
  `CREATE INDEX IF NOT EXISTS idx_sales_date ON sales(sale_date);`,
  `CREATE TABLE IF NOT EXISTS sale_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sale_id UUID NOT NULL REFERENCES sales(id),
    product_id UUID REFERENCES products(id),
    description TEXT NOT NULL,
    item_type TEXT NOT NULL DEFAULT 'PRODUCT',
    quantity INTEGER NOT NULL DEFAULT 1,
    unit_price_cents INTEGER NOT NULL,
    unit_cost_cents INTEGER NOT NULL DEFAULT 0,
    total_cents INTEGER NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS sale_payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sale_id UUID NOT NULL REFERENCES sales(id),
    payment_method TEXT NOT NULL,
    amount_cents INTEGER NOT NULL,
    installments_count INTEGER NOT NULL DEFAULT 1,
    received_immediately BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );`,
  `CREATE TABLE IF NOT EXISTS installments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sale_id UUID NOT NULL REFERENCES sales(id),
    sale_payment_id UUID NOT NULL REFERENCES sale_payments(id),
    customer_id UUID NOT NULL REFERENCES customers(id),
    installment_number INTEGER NOT NULL,
    total_installments INTEGER NOT NULL,
    amount_cents INTEGER NOT NULL,
    due_date TEXT NOT NULL,
    paid_at TEXT,
    paid_method TEXT,
    status TEXT NOT NULL DEFAULT 'PENDING',
    notes TEXT DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );`,
  `CREATE INDEX IF NOT EXISTS idx_installments_due ON installments(due_date, status);`,
  `CREATE TABLE IF NOT EXISTS financial_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    type TEXT NOT NULL,
    category TEXT NOT NULL,
    description TEXT NOT NULL,
    amount_cents INTEGER NOT NULL,
    due_date TEXT NOT NULL,
    payment_date TEXT,
    payment_method TEXT NOT NULL DEFAULT 'DINHEIRO',
    status TEXT NOT NULL DEFAULT 'PAID',
    customer_id UUID REFERENCES customers(id),
    supplier_id UUID REFERENCES suppliers(id),
    sale_id UUID REFERENCES sales(id),
    installment_id UUID REFERENCES installments(id),
    notes TEXT DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
  );`,
  `CREATE INDEX IF NOT EXISTS idx_fin_type_status ON financial_transactions(type, status);`,
  `CREATE INDEX IF NOT EXISTS idx_fin_dates ON financial_transactions(due_date, payment_date);`,
  `CREATE TABLE IF NOT EXISTS receipts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    receipt_number TEXT NOT NULL UNIQUE,
    sale_id UUID NOT NULL REFERENCES sales(id),
    customer_id UUID NOT NULL REFERENCES customers(id),
    issue_date TEXT NOT NULL,
    description TEXT NOT NULL,
    total_cents INTEGER NOT NULL,
    received_cents INTEGER NOT NULL,
    remaining_cents INTEGER NOT NULL,
    payment_method_summary TEXT NOT NULL,
    notes TEXT DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );`,
  `INSERT INTO store_settings (id, trade_name, receipt_prefix, default_min_stock, theme_accent, sidebar_subtitle)
   VALUES ('default', 'ÓTICA MARRA', 'REC', 2, 'wine', 'Gestão Ótica')
   ON CONFLICT (id) DO NOTHING;`,
];

export async function runSchemaInit(executor: SqlExecutor): Promise<void> {
  if (executor.isSchemaReady) {
    try {
      const ready = await executor.isSchemaReady();
      if (ready) return;
    } catch {
      // Segue para criação normal caso falhe a checagem
    }
  }
  await executor.execute(SCHEMA_STATEMENTS.join("\n"));
}
