import { FinancialManager } from "@/components/financial/FinancialManager";

export default function IncomesPage() {
  return (
    <FinancialManager
      mode="INCOME"
      title="Entradas Financeiras"
      description="Vendas de óculos, lentes, armações, serviços, recebimentos de parcelas e outras receitas."
    />
  );
}
