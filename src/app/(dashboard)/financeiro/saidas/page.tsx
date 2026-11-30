import { FinancialManager } from "@/components/financial/FinancialManager";

export default function ExpensesPage() {
  return (
    <FinancialManager
      mode="EXPENSE"
      title="Saídas e Despesas"
      description="Compra de mercadorias, fornecedores, aluguel, energia, água, funcionários e manutenção."
    />
  );
}
