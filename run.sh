#!/bin/bash
# Setup do banco PostgreSQL para Café Aroma PDV

echo "→ Configurando PostgreSQL..."

# Criar banco de dados
sudo -u postgres createdb cafearoma 2>/dev/null && echo "  ✓ Banco 'cafearoma' criado" || echo "  (banco já existe)"

# Definir senha do postgres
sudo -u postgres psql << 'EOF'
ALTER USER postgres PASSWORD 'postgres';
\q
EOF

echo "  ✓ Senha do postgres definida como 'postgres'"
echo ""
echo "→ Rodando migrations Prisma..."
cd ~/pdv-project
npx prisma migrate deploy 2>&1

echo ""
echo "→ Rodando seed..."
npx ts-node prisma/seed.ts 2>&1

echo ""
echo "╔═══════════════════════════════════════╗"
echo "║  ✓ Banco pronto! Iniciando servidor... ║"
echo "╚═══════════════════════════════════════╝"
echo ""
npm run start:dev
