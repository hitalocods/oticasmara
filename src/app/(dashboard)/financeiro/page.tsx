import { FinancialManager } from "@/components/financial/FinancialManager";

export default function FinancialOverviewPage() {
  return (
    <FinancialManager
      mode="ALL"
      title="Visão Financeira"
      description="Saldo atual em caixa, entradas, saídas realizadas e contas pendentes."
    />
  );
}
