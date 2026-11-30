import fs from "node:fs";
import path from "node:path";
import { desc, eq, isNull, like } from "drizzle-orm";

// Carregar .env.local quando executado via CLI
const envPath = path.resolve(process.cwd(), ".env.local");
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const idx = trimmed.indexOf("=");
    if (idx === -1) continue;
    const key = trimmed.slice(0, idx).trim();
    let val = trimmed.slice(idx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

import { getDb } from "../src/lib/db";
import {
  customers,
  financialTransactions,
  installments,
  prescriptions,
  products,
  receipts,
  saleItems,
  salePayments,
  sales,
  stockMovements,
  storeSettings,
  storedFiles,
  suppliers,
} from "../src/lib/db/schema";
import { savePrivateFile } from "../src/lib/storage";
import { addDaysIsoDate, todayIsoDate } from "../src/lib/format";
import { invalidateStoreSettingsCache } from "../src/lib/settings-cache";

// PNG 1x1 válido em tom vinho suave para demonstração de arquivo privado de receita
const DEMO_RX_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAIAAAACUFjqAAAAFElEQVR42mP8z4ADMJKRGogBFQIAm4QCAeN202sAAAAASUVORK5CYII=",
  "base64"
);

async function main() {
  const db = await getDb();
  const today = todayIsoDate();
  const year = today.slice(0, 4);

  // 1. Verificar se o seed demo já foi aplicado anteriormente
  const existingDemoSupplier = await db
    .select({ id: suppliers.id })
    .from(suppliers)
    .where(eq(suppliers.name, "Essilor Distribuidora de Lentes"))
    .limit(1);

  if (existingDemoSupplier.length > 0) {
    console.log("ℹ️ Dados demonstrativos já estão presentes no banco.");
    process.exit(0);
  }

  // 2. Atualizar store_settings preservando logo atual (ou vinculando logo enviada se existir)
  const [currentSettings] = await db
    .select()
    .from(storeSettings)
    .where(eq(storeSettings.id, "default"))
    .limit(1);

  let logoId = currentSettings?.logoFileId ?? null;
  if (!logoId) {
    const existingLogos = await db
      .select({ id: storedFiles.id })
      .from(storedFiles)
      .where(eq(storedFiles.category, "logo"))
      .limit(1);
    if (existingLogos[0]) {
      logoId = existingLogos[0].id;
    }
  }

  await db
    .update(storeSettings)
    .set({
      tradeName: currentSettings?.tradeName || "ÓTICA MARRA",
      legalName: currentSettings?.legalName || "Ótica Marra Comércio e Serviços Ópticos Ltda",
      cnpj: currentSettings?.cnpj || "45.812.390/0001-14",
      phone: currentSettings?.phone || "(11) 3482-9100",
      whatsapp: currentSettings?.whatsapp || "(11) 99420-8811",
      address: currentSettings?.address || "Av. Paulista, 1420 - Loja 04, Bela Vista, São Paulo - SP",
      logoFileId: logoId,
      updatedAt: new Date(),
    })
    .where(eq(storeSettings.id, "default"));
  invalidateStoreSettingsCache();

  // 3. Fornecedores
  const [supEssilor, supLuxottica, supHoya] = await db
    .insert(suppliers)
    .values([
      {
        name: "Essilor Distribuidora de Lentes",
        document: "12.345.678/0001-90",
        phone: "(11) 4002-1818",
        whatsapp: "(11) 98111-2200",
        email: "pedidos@essilor-demo.com.br",
        address: "Rua do Paraíso, 320 - São Paulo/SP",
        notes: "Lentes multifocais Varilux e antirreflexo Crizal.",
      },
      {
        name: "Luxottica Brasil Armações",
        document: "23.456.789/0001-12",
        phone: "(11) 3090-4500",
        whatsapp: "(11) 98222-3300",
        email: "comercial@luxottica-demo.com.br",
        address: "Av. das Nações Unidas, 12901 - São Paulo/SP",
        notes: "Armações de acetato, metal e óculos solares.",
      },
      {
        name: "Hoya Laboratório Óptico",
        document: "34.567.890/0001-44",
        phone: "(11) 3214-7788",
        whatsapp: "(11) 98333-4400",
        email: "lab@hoya-demo.com.br",
        address: "Av. Rebouças, 890 - São Paulo/SP",
        notes: "Surfaçagem digital e colorações especiais.",
      },
    ])
    .returning();

  // 4. Produtos (8 itens em todas as categorias, sendo 2 com estoque baixo)
  const insertedProducts = await db
    .insert(products)
    .values([
      {
        name: "Armação Acetato Marra Classic Tartaruga",
        sku: "ARM-001",
        barcode: "7891000001011",
        category: "ARMACOES",
        brand: "Marra Signature",
        model: "MC-402",
        color: "Tartaruga Vinho",
        size: "52-18-140",
        costCents: 16500,
        salePriceCents: 49000,
        stockQty: 8,
        minStock: 2,
        supplierId: supLuxottica.id,
        description: "Armação leve em acetato italiano com dobradiças reforçadas.",
      },
      {
        name: "Armação Titânio Slim Dourada",
        sku: "ARM-002",
        barcode: "7891000001028",
        category: "ARMACOES",
        brand: "Ray-Ban",
        model: "RB-6448",
        color: "Dourado Fosco",
        size: "54-17-145",
        costCents: 24000,
        salePriceCents: 68000,
        stockQty: 2, // Estoque baixo (<= 2)
        minStock: 2,
        supplierId: supLuxottica.id,
        description: "Armação ultraleve em titânio hipoalergênico.",
      },
      {
        name: "Armação Gatinho Rosé Femme",
        sku: "ARM-003",
        barcode: "7891000001035",
        category: "ARMACOES",
        brand: "Vogue",
        model: "VO-5312",
        color: "Rosé Translúcido",
        size: "51-16-140",
        costCents: 18000,
        salePriceCents: 52000,
        stockQty: 5,
        minStock: 2,
        supplierId: supLuxottica.id,
        description: "Design feminino elegante em acetato translúcido.",
      },
      {
        name: "Lente Visão Simples Antirreflexo 1.56",
        sku: "LEN-001",
        barcode: "7892000002018",
        category: "LENTES",
        brand: "Essilor",
        model: "Crizal Easy",
        color: "Incolor",
        size: "Par",
        costCents: 11000,
        salePriceCents: 34000,
        stockQty: 14,
        minStock: 4,
        supplierId: supEssilor.id,
        description: "Par de lentes orgânicas com tratamento antirreflexo e proteção UV.",
      },
      {
        name: "Lente Multifocal Digital 1.67 Filtro Azul",
        sku: "LEN-002",
        barcode: "7892000002025",
        category: "LENTES",
        brand: "Hoya",
        model: "Daynamic BlueControl",
        color: "Incolor",
        size: "Par",
        costCents: 42000,
        salePriceCents: 118000,
        stockQty: 1, // Estoque baixo (<= 3)
        minStock: 3,
        supplierId: supHoya.id,
        description: "Lente progressiva digital de alto índice com proteção contra luz azul.",
      },
      {
        name: "Óculos de Sol Polarizado Marra Soleil",
        sku: "SOL-001",
        barcode: "7893000003015",
        category: "OCULOS_SOL",
        brand: "Marra Signature",
        model: "MS-901",
        color: "Preto / Lente Fumê",
        size: "55-18-142",
        costCents: 19500,
        salePriceCents: 56000,
        stockQty: 6,
        minStock: 2,
        supplierId: supLuxottica.id,
        description: "Lentes polarizadas com proteção UV400 total.",
      },
      {
        name: "Kit Limpeza + Flanela Microfibra Premium",
        sku: "ACE-001",
        barcode: "7894000004012",
        category: "ACESSORIOS",
        brand: "Ótica Marra",
        model: "Clean 60ml",
        color: "Vinho",
        size: "60ml",
        costCents: 1200,
        salePriceCents: 4500,
        stockQty: 22,
        minStock: 5,
        supplierId: supEssilor.id,
        description: "Spray limpa-lentes sem álcool com flanela de microfibra.",
      },
      {
        name: "Estojo Rígido Revestido Premium",
        sku: "OUT-001",
        barcode: "7895000005019",
        category: "OUTROS",
        brand: "Ótica Marra",
        model: "Case Luxo",
        color: "Bordô",
        size: "Padrão",
        costCents: 2200,
        salePriceCents: 7500,
        stockQty: 12,
        minStock: 3,
        supplierId: supLuxottica.id,
        description: "Estojo estruturado em couro sintético vinho com forro aveludado.",
      },
    ])
    .returning();

  const [pArm1, pArm2, pArm3, pLen1, pLen2, pSol1, pAce1, pOut1] = insertedProducts;

  // Entradas iniciais de estoque coerentes (saldo antes das vendas)
  const initialStockAdds = [
    { prod: pArm1, finalQty: 8, soldQty: 2, sup: supLuxottica.id },
    { prod: pArm2, finalQty: 2, soldQty: 1, sup: supLuxottica.id },
    { prod: pArm3, finalQty: 5, soldQty: 1, sup: supLuxottica.id },
    { prod: pLen1, finalQty: 14, soldQty: 2, sup: supEssilor.id },
    { prod: pLen2, finalQty: 1, soldQty: 2, sup: supHoya.id },
    { prod: pSol1, finalQty: 6, soldQty: 2, sup: supLuxottica.id },
    { prod: pAce1, finalQty: 22, soldQty: 3, sup: supEssilor.id },
    { prod: pOut1, finalQty: 12, soldQty: 1, sup: supLuxottica.id },
  ];

  for (const row of initialStockAdds) {
    const startStock = row.finalQty + row.soldQty;
    await db.insert(stockMovements).values({
      productId: row.prod.id,
      type: "IN",
      quantity: startStock,
      previousStock: 0,
      newStock: startStock,
      unitCostCents: row.prod.costCents,
      reason: "Compra inicial de estoque - Nota Fiscal",
      supplierId: row.sup,
    });
  }

  // 5. Clientes
  const [cAna, cCarlos, cBeatriz, cRoberto, cJuliana, cMarcos] = await db
    .insert(customers)
    .values([
      {
        fullName: "Ana Paula Mendonça",
        cpf: "312.458.910-22",
        phone: "(11) 99123-4567",
        birthDate: "1988-05-14",
        address: "Rua Augusta, 1890, Ap 42 - São Paulo/SP",
        notes: "Prefere armações em acetato vinho ou tartaruga.",
      },
      {
        fullName: "Carlos Eduardo Ferreira",
        cpf: "428.910.334-15",
        phone: "(11) 98765-1122",
        birthDate: "1974-11-02",
        address: "Alameda Santos, 540 - São Paulo/SP",
        notes: "Usa lente multifocal para leitura e direção.",
      },
      {
        fullName: "Beatriz Almeida Costa",
        cpf: "195.620.841-09",
        phone: "(11) 99654-3321",
        birthDate: "1995-03-21",
        address: "Rua Oscar Freire, 412 - São Paulo/SP",
        notes: "Sensibilidade à luz, interessada em filtro azul.",
      },
      {
        fullName: "Roberto Henrique Nogueira",
        cpf: "509.112.743-88",
        phone: "(11) 98345-6677",
        birthDate: "1968-09-09",
        address: "Av. Brigadeiro Luís Antônio, 2210 - São Paulo/SP",
        notes: "Cliente antigo, realiza revisão anual.",
      },
      {
        fullName: "Juliana Ribeiro Tavares",
        cpf: "614.229.005-41",
        phone: "(11) 99210-7788",
        birthDate: "1991-07-30",
        address: "Rua Pamplona, 980 - São Paulo/SP",
        notes: "",
      },
      {
        fullName: "Marcos Vinícius Duarte",
        cpf: "720.884.119-53",
        phone: "(11) 99881-0099",
        birthDate: "1983-12-18",
        address: "Rua Haddock Lobo, 710 - São Paulo/SP",
        notes: "Pratica corrida ao ar livre, busca solares polarizados.",
      },
    ])
    .returning();

  // 6. Fotos privadas de exemplo + Receitas Oftalmológicas
  const rxImg1 = await savePrivateFile({
    buffer: DEMO_RX_PNG,
    originalName: "receita-ana-paula.png",
    mimeType: "image/png",
    category: "prescription",
  });
  const rxImg2 = await savePrivateFile({
    buffer: DEMO_RX_PNG,
    originalName: "receita-carlos-eduardo.png",
    mimeType: "image/png",
    category: "prescription",
  });

  const [rxAna, rxCarlos, rxBeatriz] = await db
    .insert(prescriptions)
    .values([
      {
        customerId: cAna.id,
        prescriptionDate: addDaysIsoDate(today, -15),
        doctorName: "Dra. Camila Vasconcelos",
        doctorCrm: "CRM-SP 148920",
        odSpherical: "-1,50",
        odCylindrical: "-0,50",
        odAxis: "90°",
        odAddition: "",
        oeSpherical: "-1,75",
        oeCylindrical: "-0,25",
        oeAxis: "85°",
        oeAddition: "",
        pd: "62mm",
        mountingHeight: "18mm",
        notes: "Recomendado antirreflexo.",
        imageFileId: rxImg1.id,
      },
      {
        customerId: cCarlos.id,
        prescriptionDate: addDaysIsoDate(today, -10),
        doctorName: "Dr. Renato Albuquerque",
        doctorCrm: "CRM-SP 112450",
        odSpherical: "+1,25",
        odCylindrical: "-0,75",
        odAxis: "180°",
        odAddition: "+2,25",
        oeSpherical: "+1,50",
        oeCylindrical: "-0,50",
        oeAxis: "175°",
        oeAddition: "+2,25",
        pd: "64mm",
        mountingHeight: "20mm",
        notes: "Lente multifocal digital com filtro azul.",
        imageFileId: rxImg2.id,
      },
      {
        customerId: cBeatriz.id,
        prescriptionDate: addDaysIsoDate(today, -3),
        doctorName: "Dra. Camila Vasconcelos",
        doctorCrm: "CRM-SP 148920",
        odSpherical: "-0,75",
        odCylindrical: "-0,25",
        odAxis: "10°",
        odAddition: "",
        oeSpherical: "-0,75",
        oeCylindrical: "",
        oeAxis: "",
        oeAddition: "",
        pd: "60mm",
        mountingHeight: "17mm",
        notes: "Uso contínuo para computador.",
      },
      {
        customerId: cRoberto.id,
        prescriptionDate: addDaysIsoDate(today, -38),
        doctorName: "Dr. Marcelo Queiroz",
        doctorCrm: "CRM-SP 98321",
        odSpherical: "+2,00",
        odCylindrical: "-1,00",
        odAxis: "95°",
        odAddition: "+2,50",
        oeSpherical: "+2,25",
        oeCylindrical: "-0,75",
        oeAxis: "85°",
        oeAddition: "+2,50",
        pd: "65mm",
        mountingHeight: "21mm",
        notes: "Multifocal alto índice.",
      },
      {
        customerId: cAna.id,
        prescriptionDate: addDaysIsoDate(today, -400),
        doctorName: "Dr. Renato Albuquerque",
        doctorCrm: "CRM-SP 112450",
        odSpherical: "-1,00",
        odCylindrical: "-0,50",
        odAxis: "90°",
        oeSpherical: "-1,25",
        oeCylindrical: "-0,25",
        oeAxis: "85°",
        pd: "62mm",
        notes: "Receita anterior para histórico comparativo.",
      },
    ])
    .returning();

  // Helper para registrar venda demo completa e coerente (continuando sequência existente)
  const latestSale = await db
    .select({ saleNumber: sales.saleNumber })
    .from(sales)
    .where(like(sales.saleNumber, `VND-${year}-%`))
    .orderBy(desc(sales.saleNumber))
    .limit(1);
  let saleSeq = 1;
  if (latestSale[0]) {
    const num = Number.parseInt(latestSale[0].saleNumber.split("-").pop() || "0", 10);
    if (!Number.isNaN(num)) saleSeq = num + 1;
  }

  const latestRec = await db
    .select({ receiptNumber: receipts.receiptNumber })
    .from(receipts)
    .where(like(receipts.receiptNumber, `REC-${year}-%`))
    .orderBy(desc(receipts.receiptNumber))
    .limit(1);
  let recSeq = 1;
  if (latestRec[0]) {
    const num = Number.parseInt(latestRec[0].receiptNumber.split("-").pop() || "0", 10);
    if (!Number.isNaN(num)) recSeq = num + 1;
  }
  const stockCursor = new Map<string, number>();
  for (const row of initialStockAdds) {
    stockCursor.set(row.prod.id, row.finalQty + row.soldQty);
  }

  async function createDemoSale(opts: {
    customer: typeof cAna;
    saleDate: string;
    discountCents?: number;
    isGlasses?: boolean;
    prescriptionId?: string | null;
    frameDescription?: string;
    lensDescription?: string;
    additionalServices?: string;
    deliveryDeadline?: string;
    deliveryStatus?: string;
    notes?: string;
    items: Array<{
      product?: typeof pArm1;
      description: string;
      itemType: "PRODUCT" | "SERVICE";
      quantity: number;
      unitPriceCents: number;
    }>;
    payments: Array<{
      method: "DINHEIRO" | "PIX" | "DEBITO" | "CREDITO" | "TRANSFERENCIA" | "PARCELAMENTO";
      amountCents: number;
      receivedImmediately: boolean;
      installments?: Array<{
        dueDate: string;
        paidAt?: string | null;
        paidMethod?: string | null;
      }>;
    }>;
  }) {
    const saleNumber = `VND-${year}-${String(saleSeq++).padStart(4, "0")}`;
    const subtotalCents = opts.items.reduce(
      (acc, it) => acc + it.unitPriceCents * it.quantity,
      0
    );
    const discountCents = opts.discountCents ?? 0;
    const totalCents = subtotalCents - discountCents;

    let paidCents = 0;
    for (const p of opts.payments) {
      if (p.receivedImmediately) {
        paidCents += p.amountCents;
      } else if (p.installments) {
        const count = p.installments.length;
        const base = Math.floor(p.amountCents / count);
        const rem = p.amountCents - base * count;
        p.installments.forEach((inst, idx) => {
          if (inst.paidAt) {
            paidCents += idx === 0 ? base + rem : base;
          }
        });
      }
    }

    const paymentStatus =
      paidCents === 0 ? "PENDING" : paidCents < totalCents ? "PARTIAL" : "PAID";

    const [createdSale] = await db
      .insert(sales)
      .values({
        saleNumber,
        customerId: opts.customer.id,
        saleDate: opts.saleDate,
        subtotalCents,
        discountCents,
        totalCents,
        paidCents,
        paymentStatus,
        isPrescriptionGlasses: Boolean(opts.isGlasses),
        prescriptionId: opts.prescriptionId ?? null,
        frameDescription: opts.frameDescription ?? "",
        lensDescription: opts.lensDescription ?? "",
        additionalServices: opts.additionalServices ?? "",
        deliveryDeadline: opts.deliveryDeadline ?? "",
        deliveryStatus: opts.deliveryStatus ?? "ENTREGUE",
        notes: opts.notes ?? "",
      })
      .returning();

    for (const it of opts.items) {
      await db.insert(saleItems).values({
        saleId: createdSale.id,
        productId: it.product?.id ?? null,
        description: it.description,
        itemType: it.itemType,
        quantity: it.quantity,
        unitPriceCents: it.unitPriceCents,
        unitCostCents: it.product?.costCents ?? 0,
        totalCents: it.unitPriceCents * it.quantity,
      });

      if (it.product) {
        const prev = stockCursor.get(it.product.id) ?? 0;
        const next = prev - it.quantity;
        stockCursor.set(it.product.id, next);
        await db
          .update(products)
          .set({ stockQty: next })
          .where(eq(products.id, it.product.id));
        await db.insert(stockMovements).values({
          productId: it.product.id,
          type: "SALE",
          quantity: it.quantity,
          previousStock: prev,
          newStock: next,
          unitCostCents: it.product.costCents,
          reason: `Venda ${saleNumber} - ${opts.customer.fullName}`,
          saleId: createdSale.id,
        });
      }
    }

    const summaryParts: string[] = [];
    for (const p of opts.payments) {
      const label =
        p.method === "PIX"
          ? "PIX"
          : p.method === "CREDITO"
            ? "Cartão de crédito"
            : p.method === "DEBITO"
              ? "Cartão de débito"
              : p.method === "DINHEIRO"
                ? "Dinheiro"
                : p.method === "TRANSFERENCIA"
                  ? "Transferência"
                  : "Parcelamento";

      summaryParts.push(
        !p.receivedImmediately && p.installments
          ? `${label} (${p.installments.length}x)`
          : label
      );

      const [createdPayment] = await db
        .insert(salePayments)
        .values({
          saleId: createdSale.id,
          paymentMethod: p.method,
          amountCents: p.amountCents,
          installmentsCount: p.installments?.length ?? 1,
          receivedImmediately: p.receivedImmediately,
        })
        .returning();

      if (p.receivedImmediately) {
        await db.insert(financialTransactions).values({
          type: "INCOME",
          category: opts.isGlasses ? "Venda de óculos" : "Venda de óculos",
          description: `Venda ${saleNumber} - ${opts.customer.fullName} (${label})`,
          amountCents: p.amountCents,
          dueDate: opts.saleDate,
          paymentDate: opts.saleDate,
          paymentMethod: p.method,
          status: "PAID",
          customerId: opts.customer.id,
          saleId: createdSale.id,
          notes: opts.notes ?? "",
        });
      } else if (p.installments) {
        const count = p.installments.length;
        const base = Math.floor(p.amountCents / count);
        const rem = p.amountCents - base * count;

        for (let idx = 0; idx < count; idx++) {
          const instData = p.installments[idx];
          const amount = idx === 0 ? base + rem : base;
          const isPaid = Boolean(instData.paidAt);

          const [createdInst] = await db
            .insert(installments)
            .values({
              saleId: createdSale.id,
              salePaymentId: createdPayment.id,
              customerId: opts.customer.id,
              installmentNumber: idx + 1,
              totalInstallments: count,
              amountCents: amount,
              dueDate: instData.dueDate,
              paidAt: instData.paidAt ?? null,
              paidMethod: instData.paidMethod ?? null,
              status: isPaid ? "PAID" : "PENDING",
            })
            .returning();

          if (isPaid && instData.paidAt) {
            await db.insert(financialTransactions).values({
              type: "INCOME",
              category: "Recebimentos de parcelas",
              description: `Parcela ${idx + 1}/${count} - ${saleNumber} (${opts.customer.fullName})`,
              amountCents: amount,
              dueDate: instData.dueDate,
              paymentDate: instData.paidAt,
              paymentMethod: instData.paidMethod || "PIX",
              status: "PAID",
              customerId: opts.customer.id,
              saleId: createdSale.id,
              installmentId: createdInst.id,
            });
          }
        }
      }
    }

    const receiptNumber = `REC-${year}-${String(recSeq++).padStart(4, "0")}`;
    await db.insert(receipts).values({
      receiptNumber,
      saleId: createdSale.id,
      customerId: opts.customer.id,
      issueDate: opts.saleDate,
      description: opts.items.map((i) => `${i.quantity}x ${i.description}`).join(", "),
      totalCents,
      receivedCents: paidCents,
      remainingCents: Math.max(0, totalCents - paidCents),
      paymentMethodSummary: summaryParts.join(" + "),
      notes: opts.notes ?? "",
    });
  }

  // 7. Criar 7 vendas realistas ao longo do período
  await createDemoSale({
    customer: cRoberto,
    saleDate: addDaysIsoDate(today, -36),
    isGlasses: true,
    prescriptionId: rxBeatriz.id,
    frameDescription: pArm2.name,
    lensDescription: pLen2.name,
    deliveryDeadline: addDaysIsoDate(today, -28),
    deliveryStatus: "ENTREGUE",
    items: [
      { product: pArm2, description: pArm2.name, itemType: "PRODUCT", quantity: 1, unitPriceCents: 68000 },
      { product: pLen2, description: pLen2.name, itemType: "PRODUCT", quantity: 1, unitPriceCents: 118000 },
    ],
    discountCents: 6000, // 180000 líquido
    payments: [
      { method: "PIX", amountCents: 80000, receivedImmediately: true },
      {
        method: "PARCELAMENTO",
        amountCents: 100000,
        receivedImmediately: false,
        installments: [
          { dueDate: addDaysIsoDate(today, -6), paidAt: addDaysIsoDate(today, -6), paidMethod: "PIX" },
          { dueDate: addDaysIsoDate(today, 24) },
        ],
      },
    ],
  });

  await createDemoSale({
    customer: cMarcos,
    saleDate: addDaysIsoDate(today, -22),
    items: [
      { product: pSol1, description: pSol1.name, itemType: "PRODUCT", quantity: 1, unitPriceCents: 56000 },
      { product: pAce1, description: pAce1.name, itemType: "PRODUCT", quantity: 1, unitPriceCents: 4500 },
    ],
    payments: [{ method: "CREDITO", amountCents: 60500, receivedImmediately: true }],
  });

  await createDemoSale({
    customer: cAna,
    saleDate: addDaysIsoDate(today, -14),
    isGlasses: true,
    prescriptionId: rxAna.id,
    frameDescription: pArm1.name,
    lensDescription: pLen1.name,
    additionalServices: "Montagem e ajuste personalizado",
    deliveryDeadline: addDaysIsoDate(today, -7),
    deliveryStatus: "ENTREGUE",
    items: [
      { product: pArm1, description: pArm1.name, itemType: "PRODUCT", quantity: 1, unitPriceCents: 49000 },
      { product: pLen1, description: pLen1.name, itemType: "PRODUCT", quantity: 1, unitPriceCents: 34000 },
      { description: "Serviço de montagem óptica", itemType: "SERVICE", quantity: 1, unitPriceCents: 5000 },
    ],
    discountCents: 3000, // 85000
    payments: [{ method: "PIX", amountCents: 85000, receivedImmediately: true }],
  });

  await createDemoSale({
    customer: cCarlos,
    saleDate: addDaysIsoDate(today, -9),
    isGlasses: true,
    prescriptionId: rxCarlos.id,
    frameDescription: pArm1.name,
    lensDescription: pLen2.name,
    deliveryDeadline: addDaysIsoDate(today, 1),
    deliveryStatus: "PRONTO",
    notes: "Cliente pediu aviso pelo WhatsApp quando estiver pronto.",
    items: [
      { product: pArm1, description: pArm1.name, itemType: "PRODUCT", quantity: 1, unitPriceCents: 49000 },
      { product: pLen2, description: pLen2.name, itemType: "PRODUCT", quantity: 1, unitPriceCents: 118000 },
    ],
    discountCents: 7000, // 160000
    payments: [
      { method: "DEBITO", amountCents: 60000, receivedImmediately: true },
      {
        method: "PARCELAMENTO",
        amountCents: 100000,
        receivedImmediately: false,
        installments: [
          { dueDate: addDaysIsoDate(today, -2) }, // 1 parcela vencida em atraso!
          { dueDate: addDaysIsoDate(today, 28) },
        ],
      },
    ],
  });

  await createDemoSale({
    customer: cJuliana,
    saleDate: addDaysIsoDate(today, -4),
    items: [
      { product: pSol1, description: pSol1.name, itemType: "PRODUCT", quantity: 1, unitPriceCents: 56000 },
      { product: pOut1, description: pOut1.name, itemType: "PRODUCT", quantity: 1, unitPriceCents: 7500 },
      { product: pAce1, description: pAce1.name, itemType: "PRODUCT", quantity: 1, unitPriceCents: 4500 },
    ],
    payments: [{ method: "DINHEIRO", amountCents: 68000, receivedImmediately: true }],
  });

  await createDemoSale({
    customer: cBeatriz,
    saleDate: addDaysIsoDate(today, -1),
    isGlasses: true,
    prescriptionId: rxBeatriz.id,
    frameDescription: pArm3.name,
    lensDescription: pLen1.name,
    additionalServices: "Tratamento Filtro Azul",
    deliveryDeadline: addDaysIsoDate(today, 5),
    deliveryStatus: "EM_PRODUCAO",
    items: [
      { product: pArm3, description: pArm3.name, itemType: "PRODUCT", quantity: 1, unitPriceCents: 52000 },
      { product: pLen1, description: pLen1.name, itemType: "PRODUCT", quantity: 1, unitPriceCents: 34000 },
      { description: "Tratamento adicional Filtro Azul", itemType: "SERVICE", quantity: 1, unitPriceCents: 12000 },
    ],
    payments: [
      { method: "PIX", amountCents: 48000, receivedImmediately: true },
      {
        method: "PARCELAMENTO",
        amountCents: 50000,
        receivedImmediately: false,
        installments: [
          { dueDate: addDaysIsoDate(today, 29) },
          { dueDate: addDaysIsoDate(today, 59) },
        ],
      },
    ],
  });

  await createDemoSale({
    customer: cMarcos,
    saleDate: today,
    items: [
      { product: pAce1, description: pAce1.name, itemType: "PRODUCT", quantity: 1, unitPriceCents: 4500 },
    ],
    payments: [{ method: "PIX", amountCents: 4500, receivedImmediately: true }],
  });

  // 8. Lançar uma receita extra de serviço + saídas financeiras pagas e pendentes
  await db.insert(financialTransactions).values([
    {
      type: "INCOME",
      category: "Serviços",
      description: "Troca de plaquetas e alinhamento de armação",
      amountCents: 4000,
      dueDate: addDaysIsoDate(today, -3),
      paymentDate: addDaysIsoDate(today, -3),
      paymentMethod: "DINHEIRO",
      status: "PAID",
    },
    {
      type: "EXPENSE",
      category: "Aluguel",
      description: "Aluguel da loja - Referência mensal",
      amountCents: 185000,
      dueDate: addDaysIsoDate(today, -20),
      paymentDate: addDaysIsoDate(today, -20),
      paymentMethod: "TRANSFERENCIA",
      status: "PAID",
    },
    {
      type: "EXPENSE",
      category: "Compra de mercadorias",
      description: "Reposição de lentes multifocais e antirreflexo",
      amountCents: 124000,
      dueDate: addDaysIsoDate(today, -12),
      paymentDate: addDaysIsoDate(today, -12),
      paymentMethod: "PIX",
      status: "PAID",
      supplierId: supEssilor.id,
    },
    {
      type: "EXPENSE",
      category: "Pagamento de fornecedores",
      description: "Pedido de armações de acetato e titânio",
      amountCents: 98000,
      dueDate: addDaysIsoDate(today, -8),
      paymentDate: addDaysIsoDate(today, -8),
      paymentMethod: "TRANSFERENCIA",
      status: "PAID",
      supplierId: supLuxottica.id,
    },
    {
      type: "EXPENSE",
      category: "Energia",
      description: "Conta de energia elétrica da loja",
      amountCents: 32500,
      dueDate: addDaysIsoDate(today, -5),
      paymentDate: addDaysIsoDate(today, -5),
      paymentMethod: "PIX",
      status: "PAID",
    },
    {
      type: "EXPENSE",
      category: "Funcionários",
      description: "Adiantamento salarial consultora óptica",
      amountCents: 95000,
      dueDate: addDaysIsoDate(today, -4),
      paymentDate: addDaysIsoDate(today, -4),
      paymentMethod: "PIX",
      status: "PAID",
    },
    // Contas a pagar pendentes (1 vencida, 1 próxima, 1 futura)
    {
      type: "EXPENSE",
      category: "Água",
      description: "Conta de água e saneamento",
      amountCents: 11800,
      dueDate: addDaysIsoDate(today, -1),
      paymentDate: null,
      paymentMethod: "PIX",
      status: "PENDING",
    },
    {
      type: "EXPENSE",
      category: "Pagamento de fornecedores",
      description: "Fatura surfaçagem Hoya - Lote semanal",
      amountCents: 46000,
      dueDate: addDaysIsoDate(today, 3),
      paymentDate: null,
      paymentMethod: "TRANSFERENCIA",
      status: "PENDING",
      supplierId: supHoya.id,
    },
    {
      type: "EXPENSE",
      category: "Manutenção",
      description: "Calibração preventiva do pupilômetro",
      amountCents: 22000,
      dueDate: addDaysIsoDate(today, 12),
      paymentDate: null,
      paymentMethod: "PIX",
      status: "PENDING",
    },
  ]);

  console.log("✅ Dados demonstrativos interligados criados com sucesso no Neon!");
  process.exit(0);
}

main().catch((err) => {
  console.error("❌ Erro ao executar seed demo:", err);
  process.exit(1);
});
