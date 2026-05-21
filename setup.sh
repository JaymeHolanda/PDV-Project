#!/bin/bash
# ══════════════════════════════════════════════
# Café Aroma PDV — Script de Setup Completo
# Execute no WSL: bash ~/pdv-project/setup.sh
# ══════════════════════════════════════════════

set -e  # Para em caso de erro

echo ""
echo "╔══════════════════════════════════╗"
echo "║   Café Aroma PDV — Setup WSL     ║"
echo "╚══════════════════════════════════╝"
echo ""

# ── 1. Verificar Node.js ──────────────────────
echo "→ Verificando Node.js..."
NODE_VER=$(node --version 2>/dev/null || echo "não encontrado")
echo "  Node: $NODE_VER"

# ── 2. Iniciar PostgreSQL ─────────────────────
echo ""
echo "→ Iniciando PostgreSQL..."
sudo service postgresql start 2>&1 || true
sleep 2

if pg_isready -q; then
  echo "  ✓ PostgreSQL rodando em localhost:5432"
else
  echo "  ✗ PostgreSQL não respondeu. Verifique a instalação."
  exit 1
fi

# ── 3. Criar banco e usuário ──────────────────
echo ""
echo "→ Configurando banco de dados..."
sudo -u postgres psql -c "CREATE DATABASE cafearoma;" 2>/dev/null || echo "  (banco já existe)"
sudo -u postgres psql -c "ALTER USER postgres PASSWORD 'postgres';" 2>/dev/null || true
echo "  ✓ Banco 'cafearoma' pronto"

# ── 4. Navegar ao projeto ─────────────────────
cd ~/pdv-project
echo ""
echo "→ Diretório: $(pwd)"

# ── 5. Instalar dependências ──────────────────
echo ""
echo "→ Instalando dependências npm..."
npm install --silent 2>&1 | tail -3

# ── 6. Gerar Prisma Client ────────────────────
echo ""
echo "→ Gerando Prisma Client..."
npx prisma generate 2>&1 | grep -E "(Generated|Error|✔)" || true

# ── 7. Rodar Migrations ───────────────────────
echo ""
echo "→ Rodando migrations..."
npx prisma migrate deploy 2>&1 | tail -5

# ── 8. Seed ───────────────────────────────────
echo ""
echo "→ Populando banco (seed)..."
npx ts-node prisma/seed.ts 2>&1

# ── 9. Build ──────────────────────────────────
echo ""
echo "→ Compilando TypeScript..."
npx nest build 2>&1 | tail -3
echo "  ✓ Build concluído"

# ── 10. Iniciar servidor ─────────────────────
echo ""
echo "╔══════════════════════════════════╗"
echo "║  ✓ Setup concluído!              ║"
echo "║  Iniciando servidor na porta 3000 ║"
echo "╚══════════════════════════════════╝"
echo ""
echo "  Frontend: abra no browser:"
echo "  C:\\Users\\jayme.aguiar\\Desktop\\PDV-Project\\Cafearoma-main\\café\\index.html"
echo ""
echo "  API:      http://localhost:3000/api/v1"
echo ""

npm run start:dev
