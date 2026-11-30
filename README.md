# Sistema de Gestão — ÓTICA MARRA

Sistema web completo de gestão financeira e operacional desenvolvido para a **ÓTICA MARRA**, com arquitetura em **Next.js + TypeScript + Tailwind CSS v3 + PostgreSQL (Drizzle ORM)**.

## Principais Módulos

- **Autenticação segura:** acesso somente por senha configurada via variável de ambiente no servidor (`APP_PASSWORD` ou `APP_PASSWORD_HASH`), sessões persistidas no banco com cookie `HttpOnly` e proteção em todas as páginas e APIs.
- **Dashboard financeiro e operacional:** filtros de período (`Hoje`, `Este mês`, `Últimos 30 dias`, `Últimos 90 dias`, `Este ano`, `Personalizar período`), indicadores calculados em tempo real (separando faturamento de lucro/fluxo de caixa realizado), gráficos interativos e atividades recentes.
- **Clientes e Receitas Oftalmológicas (LGPD):** ficha completa com histórico de compras, óculos adquiridos, pagamentos, pendências, recibos e receitas com upload/câmera em diretório privado (`./storage/private`, nunca em `public/`) + graus OD/OE, DP e altura de montagem.
- **Produtos e Estoque:** catálogo completo com foto, SKU/código de barras, categorias, alertas de estoque baixo, baixa automática nas vendas e trava contra estoque negativo (liberado somente com autorização explícita).
- **Vendas e Pedidos:** cadastro rápido de cliente, venda de óculos de grau vinculada à receita, desconto, **pagamentos combinados**, parcelamento com acompanhamento de atrasos e cancelamento com estorno automático.
- **Recibos Profissionais:** pré-visualização elegante com os dados da ÓTICA MARRA, download em **PDF**, impressão e compartilhamento pelo **WhatsApp**.
- **Financeiro e Relatórios:** fluxo de caixa real (entradas, saídas pagas/pendentes, contas a receber e a pagar) e 10 relatórios exportáveis em **PDF** e **Excel (.xlsx)**.

---

## Como Executar Localmente

1. **Instale as dependências:**
   ```bash
   npm install
   ```

2. **Configure as variáveis de ambiente:**
   Copie `.env.example` para `.env.local` e defina sua senha em `APP_PASSWORD` e um `SESSION_SECRET` aleatório:
   ```env
   DATABASE_URL=""
   APP_PASSWORD="SuaSenhaSeguraAqui"
   SESSION_SECRET="uma-chave-aleatoria-com-pelo-menos-32-caracteres"
   STORAGE_DRIVER="local"
   STORAGE_LOCAL_DIR="./storage/private"
   ```

3. **Banco de Dados (Neon PostgreSQL ou Local):**
   - **Com Neon PostgreSQL (recomendado para produção):** preencha `DATABASE_URL` com a string de conexão do seu projeto Neon (`postgresql://...?sslmode=require`). As tabelas são criadas automaticamente na primeira inicialização.
   - **Sem servidor externo (desenvolvimento local):** deixe `DATABASE_URL=""`. O sistema utiliza automaticamente **PGlite** (motor PostgreSQL real embarcado salvo em `./data/pglite`).

4. **Inicie o servidor:**
   ```bash
   npm run dev
   ```
   Acesse `http://localhost:3000`.

## Variáveis de Ambiente

| Variável | Descrição |
| --- | --- |
| `DATABASE_URL` | Connection string PostgreSQL/Neon. Se vazia, usa PGlite local. |
| `APP_PASSWORD` | Senha de acesso ao sistema (nunca exposta ao frontend). |
| `APP_PASSWORD_HASH` | Alternativa em hash `scrypt:<salt>:<hex>` para maior segurança. |
| `SESSION_SECRET` | Chave HMAC usada para assinar tokens de sessão. |
| `SESSION_TTL_DAYS` | Validade da sessão em dias (padrão `7`). |
| `STORAGE_DRIVER` | `local` (padrão) ou `s3`. |
| `STORAGE_LOCAL_DIR` | Pasta privada fora de `public/` para receitas e imagens. |
