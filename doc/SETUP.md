# Café Aroma PDV - Documentação e Setup

Este documento descreve as dependências, os requisitos do ambiente e os passos necessários para rodar o projeto localmente.

## 🏗 Arquitetura do Projeto
- **Frontend**: Aplicação Web Estática (HTML, CSS Vanilla, JavaScript Vanilla).
- **Backend**: NestJS (Node.js) rodando na porta 3000.
- **Banco de Dados**: PostgreSQL, acessado via Prisma ORM.
- **Ambiente Recomendado para Windows**: WSL (Windows Subsystem for Linux) rodando Ubuntu. Isso é necessário para evitar conflitos com binários nativos do Prisma e garantir máxima compatibilidade do Node.js.

## 📦 Dependências Necessárias

Antes de rodar o projeto, certifique-se de ter as seguintes ferramentas instaladas:

1. **WSL (Ubuntu)** instalado no Windows (`wsl --install`).
2. **Node.js** (versão LTS recomendada, ex: v20) instalado no WSL.
3. **PostgreSQL** instalado no WSL (`sudo apt install postgresql`).
4. **Git** instalado.

---

## 🚀 Como Rodar o Projeto

Siga este passo a passo sempre que for iniciar o sistema no seu computador.

### 1. Iniciar o Banco de Dados (PostgreSQL)
O PostgreSQL deve estar rodando no WSL antes de iniciar o backend.
Abra o terminal do seu **Ubuntu (WSL)** e digite:
```bash
sudo service postgresql start
```

### 2. Navegar para a Pasta do Projeto no WSL
O projeto deve ser executado a partir do sistema de arquivos do Linux para melhor performance e compatibilidade com o Prisma.
```bash
cd ~/pdv-project
```
*(Certifique-se de que a pasta no WSL está atualizada e sincronizada com a versão do Windows, se aplicável)*.

### 3. Instalar Dependências NPM (Apenas na primeira vez ou se houver atualizações)
```bash
npm install
```

### 4. Rodar as Migrations e Popular o Banco (Apenas na primeira vez)
Isso irá recriar a estrutura do banco de dados e inserir as mesas, produtos e usuários padrão.
```bash
npx prisma migrate deploy
npx prisma db seed
```

### 5. Iniciar o Servidor NestJS
Execute o seguinte comando para rodar o backend em modo de desenvolvimento (com auto-reload):
```bash
npm run start:dev
```
Se tudo der certo, você verá a mensagem:
`🚀 Café Aroma PDV rodando em: http://localhost:3000`

### 6. Acessar o Frontend
Como o backend NestJS está configurado para servir a aplicação frontend estática automaticamente, você não precisa abrir o arquivo `.html` manualmente.

Basta abrir o seu navegador no Windows e acessar:
👉 **http://localhost:3000**

---

## 🛠 Comandos Úteis (No terminal WSL)

- **Parar o servidor**: Pressione `Ctrl + C`
- **Resetar o banco de dados completamente (Apaga tudo!)**:
  ```bash
  npx prisma migrate reset
  ```
- **Abrir o Prisma Studio (Ver e editar o banco no navegador)**:
  ```bash
  npx prisma studio
  ```

---

## 🎨 Funcionalidades do PDV
- **Visualização de Mesas**: O status das mesas (Livre, Ocupada) atualiza automaticamente.
- **Abrir Mesa / Adicionar Produto**: Ao clicar no botão de Produtos e adicionar itens, a mesa abre automaticamente. O modal agora permite escolher a quantidade exata (Ex: 3x Latte) antes de adicionar.
- **Remover Pedidos**: O ícone ✕ vermelho na lista cancela um pedido incorreto.
- **Pedir Conta**: O botão "PEDIR CONTA" marca a mesa para recebimento. É um toggle (clique novamente para desfazer).
- **Juntar Mesas**: Selecione a mesa que vai pagar, clique em JUNTAR, e selecione a mesa de origem. Todos os produtos serão transferidos e a mesa origem será liberada.
