/* ═══════════════════════════════════════════
   app.js  –  Lógica de UI e Eventos (Premium UI)
   ═══════════════════════════════════════════ */

let tables = [];
let products = [];
let selectedTable = null;
let selectedSession = null;
let currentOrders = [];
let mergeMode = false;  // Modo de juntar mesas

function mapStatus(table) {
  // O status CHECKOUT_REQUESTED é da SESSÃO (TableSessionStatus), não da mesa (TableStatus)
  // Por isso verificamos sessions[0].status primeiro
  const sessionStatus = table.sessions?.[0]?.status;
  if (sessionStatus === 'CHECKOUT_REQUESTED') return 'status-partial';
  
  const map = {
    'FREE':     'status-free',
    'OCCUPIED': 'status-occupied',
    'RESERVED': 'status-free',
  };
  return map[table.status] || 'status-free';
}

function centsToReal(cents) {
  return cents / 100;
}

function fmt(n) {
  return 'R$ ' + n.toFixed(2).replace('.', ',');
}

// Renderização das Mesas
function renderTables() {
  const grid = document.getElementById('tableGrid');
  const fMesas = document.getElementById('filterMesas').value;
  grid.innerHTML = '';

  // Banner do modo merge
  const existingBanner = document.getElementById('mergeBanner');
  if (existingBanner) existingBanner.remove();

  if (mergeMode) {
    const banner = document.createElement('div');
    banner.id = 'mergeBanner';
    banner.className = 'merge-banner';
    banner.innerHTML = `
      <span>🔗 Mesa <strong>${selectedTable.number}</strong> selecionada como destino. Clique na mesa que deseja JUNTAR.</span>
      <button onclick="cancelMergeMode()" class="merge-cancel-btn">✕ Cancelar</button>
    `;
    const leftPanel = document.querySelector('.left-panel');
    leftPanel.insertBefore(banner, leftPanel.querySelector('.table-grid'));
  }

  tables.forEach(t => {
    const cssStatus = mapStatus(t);
    const sessionStatus = t.sessions?.[0]?.status;
    
    // Filtros
    if (fMesas === 'Ocupadas' && cssStatus === 'status-free') return;
    if (fMesas === 'Livres' && cssStatus !== 'status-free') return;

    const el = document.createElement('div');
    
    // Estilo no modo merge
    let extraClass = '';
    if (mergeMode) {
      if (t.id === selectedTable?.id) extraClass = ' merge-target';       // Mesa destino
      else if (t.status === 'OCCUPIED') extraClass = ' merge-source';     // Pode ser origem
      else extraClass = ' merge-disabled';                                 // Não pode ser juntada
    } else {
      extraClass = selectedTable?.id === t.id ? ' selected' : '';
    }
    el.className = 'table-item' + extraClass;
    
    let indicator = '';
    if (sessionStatus === 'CHECKOUT_REQUESTED') indicator = '<div class="status-indicator">🧾</div>';
    if (mergeMode && t.id === selectedTable?.id) indicator += '<div class="status-indicator" style="left:4px;right:auto;">🎯</div>';
    
    el.innerHTML = `
      <div class="table-icon ${cssStatus}">
        <div class="chair-left"></div>
        <div class="chair-right"></div>
        ${t.number}
        ${indicator}
      </div>
    `;

    if (mergeMode) {
      el.onclick = () => {
        if (t.id === selectedTable?.id) { showToast('Mesa já selecionada como destino', true); return; }
        if (t.status !== 'OCCUPIED') { showToast('Só é possível juntar mesas ocupadas', true); return; }
        performMerge(t);
      };
    } else {
      el.onclick = () => selectTable(t);
    }

    grid.appendChild(el);
  });
}

// Atualiza o painel direito
function updateHeader() {
  if (!selectedTable) return;

  document.getElementById('metaMesa').value = String(selectedTable.number).padStart(2, '0');
  
  const sessionStatus = selectedSession?.status ?? null;
  const isActive = selectedTable.status !== 'FREE';
  
  document.getElementById('metaCliente').value = isActive ? 'Cliente Mesa ' + selectedTable.number : '';
  document.getElementById('metaPessoas').value = isActive ? '2' : '';
  
  if (!isActive) {
    document.getElementById('obsInput').value = '';
  }
}

// Renderiza o Carrinho
function renderOrder() {
  const list = document.getElementById('orderList');
  list.innerHTML = '';
  let subtotal = 0;

  const allItems = [];
  currentOrders.forEach(o => {
    if (o.status === 'CANCELLED') return; // Não exibe pedidos cancelados

    if (o.items && o.items.length > 0) {
      o.items.forEach(item => allItems.push({ orderId: o.id, ...item }));
    } else if (o.product) {
      allItems.push({ orderId: o.id, ...o }); // mock legado
    }
  });

  if (allItems.length === 0) {
    list.innerHTML = '<div style="padding:24px;text-align:center;color:var(--text-secondary);font-size:14px;">Lista vazia</div>';
  } else {
    allItems.forEach(item => {
      const price = centsToReal(item.unitCents);
      subtotal += price * item.quantity;

      const row = document.createElement('div');
      row.className = 'order-row';
      row.style.alignItems = 'center';
      
      // Se não tem item.id (ex: mock legado), não mostramos controles
      const hasId = !!item.id;
      
      row.innerHTML = `
        <div class="col-qty">${item.quantity}</div>
        <div class="col-name" style="flex: 1; padding: 0 8px;">${item.product?.name || 'Produto'}</div>
        <div class="col-price" style="display:flex; align-items:center; gap: 12px; min-width: 90px; justify-content: flex-end;">
          <span>${fmt(price * item.quantity)}</span>
          <button class="cancel-btn" title="Remover" onclick="cancelItem('${item.orderId}')">✕</button>
        </div>
      `;
      list.appendChild(row);
    });
  }

  document.getElementById('subtotal').textContent = fmt(subtotal);
  document.getElementById('total').textContent = fmt(subtotal);
}

// ── CONTROLE DE ITENS (QTD / REMOVER) ──────────────────────
async function updateItemQty(itemId, newQty) {
  if (newQty <= 0) return; // Use o X para remover
  try {
    await apiUpdateItemQuantity(itemId, newQty);
    currentOrders = await apiGetOrders(selectedSession.id);
    renderOrder();
  } catch (e) {
    showToast(e.message || 'Erro ao atualizar quantidade', true);
  }
}

async function cancelItem(orderId) {
  if (!confirm('Deseja realmente remover este item?')) return;
  try {
    await apiCancelOrder(orderId);
    currentOrders = currentOrders.filter(o => o.id !== orderId);
    renderOrder();
    showToast('Item removido ✓');
  } catch (e) {
    showToast(e.message || 'Erro ao remover item', true);
  }
}

// Selecionar Mesa
async function selectTable(t) {
  if (mergeMode) return; // Em modo merge, o onclick das mesas é tratado no renderTables
  selectedTable = t;
  selectedSession = t.sessions?.[0] ?? null;
  currentOrders = [];

  if (selectedSession) {
    try {
      currentOrders = await apiGetOrders(selectedSession.id);
    } catch (e) {
      currentOrders = [];
    }
  }

  renderTables();
  renderOrder();
  updateHeader();
}

// ── JUNTAR MESAS ──────────────────────────────
function startMergeMode() {
  if (mergeMode) {
    cancelMergeMode();
    return;
  }
  if (!selectedTable) { showToast('Selecione uma mesa primeiro', true); return; }
  if (!selectedSession || selectedTable.status === 'FREE') {
    showToast('A mesa destino deve estar ocupada', true); return;
  }
  mergeMode = true;
  renderTables();
  showToast(`Mesa ${selectedTable.number} pronta. Clique na mesa a juntar.`);
}

function cancelMergeMode() {
  mergeMode = false;
  renderTables();
  showToast('Junção cancelada');
}

async function performMerge(sourceTable) {
  const sourceSession = sourceTable.sessions?.[0];
  if (!sourceSession) { showToast('Mesa origem sem sessão ativa', true); return; }

  const targetNum = selectedTable.number;
  const sourceNum = sourceTable.number;

  try {
    showToast(`Juntando Mesa ${sourceNum} → Mesa ${targetNum}...`);
    const result = await apiMergeSessions(selectedSession.id, sourceSession.id);

    mergeMode = false;

    // Recarregar tudo
    tables = await apiGetTables();
    currentOrders = await apiGetOrders(selectedSession.id);

    renderTables();
    renderOrder();
    updateHeader();

    showToast(result.message || `Mesa ${sourceNum} juntada à Mesa ${targetNum} ✓`);
  } catch (e) {
    showToast(e.message || 'Erro ao juntar mesas', true);
  }
}

// Modal Produtos
let modalQtys = {}; // Guarda a quantidade selecionada por produto no modal

function changeModalQty(productId, delta) {
  if (!modalQtys[productId]) modalQtys[productId] = 1;
  modalQtys[productId] += delta;
  if (modalQtys[productId] < 1) modalQtys[productId] = 1;
  const span = document.getElementById(`modal-qty-${productId}`);
  if (span) span.textContent = modalQtys[productId];
}

async function openProductsModal() {
  if (!selectedTable) { showToast('Selecione uma mesa primeiro', true); return; }

  const list = document.getElementById('productsList');
  list.innerHTML = '<div style="padding:16px;text-align:center;">Carregando...</div>';
  document.getElementById('productsModal').classList.add('open');
  modalQtys = {}; // Reseta as quantidades ao abrir

  try {
    products = await apiGetProducts();
    list.innerHTML = '';

    products.forEach(p => {
      modalQtys[p.id] = 1; // Quantidade inicial padrão
      const price = centsToReal(p.priceCents);
      const row = document.createElement('div');
      row.style.cssText = 'display:flex;justify-content:space-between;align-items:center;padding:12px;background:var(--bg-surface);border-radius:8px;border:1px solid var(--border-color); margin-bottom: 8px;';
      
      row.innerHTML = `
        <span style="font-size:14px;font-weight:500;color:var(--text-main)">${p.name}</span>
        <div style="display:flex;align-items:center;gap:12px">
          <span style="font-size:14px;color:var(--text-main);font-weight:600">${fmt(price)}</span>
          
          <div style="display:flex;align-items:center;background:var(--primary);border-radius:4px;overflow:hidden;">
            <button style="background:none;border:none;color:white;padding:6px 10px;cursor:pointer;font-weight:bold;" onclick="changeModalQty('${p.id}', -1)">-</button>
            <span id="modal-qty-${p.id}" style="color:white;font-weight:bold;min-width:18px;text-align:center;font-size:13px;">1</span>
            <button style="background:none;border:none;color:white;padding:6px 10px;cursor:pointer;font-weight:bold;" onclick="changeModalQty('${p.id}', 1)">+</button>
          </div>
          
          <button class="btn btn-primary" style="padding: 8px 12px; font-size: 12px;" onclick="addItem('${p.id}','${p.name}',${p.priceCents})">+ Add</button>
        </div>
      `;
      list.appendChild(row);
    });
  } catch(e) {
    list.innerHTML = '<div style="padding:16px;text-align:center;">Erro ao carregar produtos.</div>';
  }
}

// Adicionar Item
async function addItem(productId, name, priceCents) {
  if (!selectedTable) return;
  const qty = modalQtys[productId] || 1; // Pega a quantidade selecionada do modal

  try {
    if (selectedTable.status === 'FREE') {
      showToast('Abrindo mesa...');
      selectedSession = await apiOpenSession(selectedTable.id);
      selectedTable.status = 'OCCUPIED';
    }

    if (!selectedSession) throw new Error('Sessão não encontrada');

    const order = await apiCreateOrder(selectedSession.id, [{ productId, quantity: qty }]);
    currentOrders.push(order);

    renderOrder();
    updateHeader();
    showToast(`${qty}x ${name} adicionado ✓`);
    
    closeModal('productsModal');

    tables = await apiGetTables();
    renderTables();

  } catch(e) {
    showToast(e.message || 'Erro ao adicionar item', true);
  }
}

// Pedir Conta
async function handleCheckout() {
  closeModal('funcoesModal');
  if (!selectedSession) { showToast('Mesa não possui sessão ativa', true); return; }
  
  const isRequested = selectedSession.status === 'CHECKOUT_REQUESTED';

  try {
    await apiRequestCheckout(selectedSession.id);
    // Toggle the status locally
    if (selectedSession) {
      selectedSession.status = isRequested ? 'OPEN' : 'CHECKOUT_REQUESTED';
    }
    showToast(isRequested ? 'Pedido de conta cancelado' : 'Conta solicitada! ✓');
    tables = await apiGetTables();
    renderTables();
    updateHeader();
  } catch(e) {
    showToast(e.message || 'Erro ao solicitar conta', true);
  }
}

// Cancelar Pedido (Funções)
async function handleCancelOrder() {
  closeModal('funcoesModal');
  if (currentOrders.length === 0) { showToast('Nenhum pedido para cancelar', true); return; }

  const openOrder = currentOrders.find(o => o.status === 'OPEN');
  if (!openOrder) { showToast('Nenhum pedido aberto', true); return; }

  try {
    await apiCancelOrder(openOrder.id);
    currentOrders = currentOrders.filter(o => o.id !== openOrder.id);
    renderOrder();
    showToast('Pedido cancelado');
  } catch(e) {
    showToast(e.message || 'Erro ao cancelar pedido', true);
  }
}

// Utilitários UI
function openFuncoesModal() {
  document.getElementById('funcoesModal').classList.add('open');
}
function closeModal(id) {
  document.getElementById(id).classList.remove('open');
}

let toastTimer;
function showToast(msg, isError = false) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = 'toast show' + (isError ? ' error' : '');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2500);
}

// Event Listeners Extras
document.querySelectorAll('.modal-overlay').forEach(m => {
  m.addEventListener('click', e => {
    if (e.target === m) {
      m.classList.remove('open');
      if (mergeMode) cancelMergeMode();
    }
  });
});
document.getElementById('filterMesas')?.addEventListener('change', renderTables);

// Sair do merge mode com ESC
document.addEventListener('keydown', e => { if (e.key === 'Escape' && mergeMode) cancelMergeMode(); });

// Inicialização
async function init() {
  try {
    await apiLogin();
    tables = await apiGetTables();

    const defaultTable = tables.find(t => t.status !== 'FREE') || tables[0];
    if (defaultTable) await selectTable(defaultTable);

    renderTables();
  } catch(e) {
    showToast('Erro crítico na inicialização', true);
  }

  const loading = document.getElementById('loadingScreen');
  loading.classList.add('hidden');
  setTimeout(() => loading.style.display = 'none', 400);

  setInterval(async () => {
    try {
      tables = await apiGetTables();
      renderTables();
    } catch(e) {}
  }, 30000);
}

init();