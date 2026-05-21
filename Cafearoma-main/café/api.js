/* ═══════════════════════════════════════════
   api.js  –  Camada de API com Graceful Degradation
   ═══════════════════════════════════════════ */

const BASE_URL = 'http://localhost:3000/api/v1';
let token = null;
let useMockData = false;

/* ── MOCK DATA FALLBACK ── */
let mockTables = Array.from({length: 20}, (_, i) => ({
  id: `t${i+1}`, number: i+1, status: 'FREE',
  sessions: []
}));

// Preencher algumas mesas para exemplo visual
mockTables[3] = { ...mockTables[3], status: 'OCCUPIED', sessions: [{ id: 's4', status: 'OPEN' }] };
mockTables[7] = { ...mockTables[7], status: 'OCCUPIED', sessions: [{ id: 's8', status: 'OPEN' }] };
mockTables[9] = { ...mockTables[9], status: 'OCCUPIED', sessions: [{ id: 's10', status: 'CHECKOUT_REQUESTED' }] };

const mockProducts = [
  { id: 'p1', name: 'Espresso G', priceCents: 1000 },
  { id: 'p2', name: 'Cappuccino G', priceCents: 1400 },
  { id: 'p3', name: 'Latte Aveia G', priceCents: 1500 },
  { id: 'p4', name: 'Croissant Chocolate', priceCents: 1100 },
  { id: 'p5', name: 'Muffin Mirtilo', priceCents: 900 },
];

// Mock orders usa a mesma estrutura da API real: order.items[].product
let mockOrders = {
  's8': [
    {
      id: 'o1', status: 'OPEN', totalCents: 2900,
      items: [
        { id: 'oi1', product: { name: 'Latte Aveia G' }, quantity: 1, unitCents: 1500 },
        { id: 'oi2', product: { name: 'Cappuccino G' }, quantity: 1, unitCents: 1400 },
      ]
    },
  ]
};

function authHeaders() {
  return { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };
}

async function apiLogin() {
  try {
    const res = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@cafearoma.com', password: 'admin123' }),
    });
    if (!res.ok) throw new Error('Falha no login');
    const data = await res.json();
    token = data.accessToken;
    useMockData = false;
  } catch (e) {
    console.warn('Backend indisponível. Usando Mock Data.');
    useMockData = true;
  }
}

async function apiGetTables() {
  if (useMockData) return [...mockTables];
  const res = await fetch(`${BASE_URL}/tables`, { headers: authHeaders() });
  if (!res.ok) throw new Error('Falha ao buscar mesas');
  return res.json();
}

async function apiGetProducts() {
  if (useMockData) return [...mockProducts];
  const res = await fetch(`${BASE_URL}/products?available=true`, { headers: authHeaders() });
  if (!res.ok) throw new Error('Falha ao buscar produtos');
  return res.json();
}

async function apiGetOrders(sessionId) {
  if (useMockData) return mockOrders[sessionId] || [];
  const res = await fetch(`${BASE_URL}/orders/session/${sessionId}`, { headers: authHeaders() });
  if (!res.ok) return [];
  return res.json();
}

async function apiOpenSession(tableId) {
  if (useMockData) {
    const t = mockTables.find(t => t.id === tableId);
    if (t) {
      t.status = 'OCCUPIED';
      const newSession = { id: 's_' + Date.now() };
      t.sessions = [newSession];
      return newSession;
    }
    throw new Error('Mesa não encontrada');
  }
  
  const res = await fetch(`${BASE_URL}/tables/${tableId}/session`, {
    method: 'POST',
    headers: authHeaders(),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.message || 'Erro ao abrir mesa');
  }
  return res.json();
}

async function apiCreateOrder(tableSessionId, items) {
  if (useMockData) {
    if (!mockOrders[tableSessionId]) mockOrders[tableSessionId] = [];
    const newOrder = {
      id: 'o_' + Date.now(),
      status: 'OPEN',
      totalCents: 0,
      items: items.map(i => {
        const p = mockProducts.find(p => p.id === i.productId);
        return { id: 'oi_' + Date.now(), product: p, quantity: i.quantity, unitCents: p.priceCents };
      })
    };
    newOrder.totalCents = newOrder.items.reduce((s, i) => s + i.unitCents * i.quantity, 0);
    mockOrders[tableSessionId].push(newOrder);
    return newOrder;
  }

  const res = await fetch(`${BASE_URL}/orders`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ tableSessionId, items }),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.message || 'Erro ao criar pedido');
  }
  return res.json();
}

async function apiRequestCheckout(sessionId) {
  if (useMockData) {
    for (let t of mockTables) {
      if (t.sessions && t.sessions[0] && t.sessions[0].id === sessionId) {
        // CHECKOUT_REQUESTED é status da SESSÃO, não da mesa
        t.sessions[0].status = 'CHECKOUT_REQUESTED';
        return { success: true };
      }
    }
    throw new Error('Sessão não encontrada');
  }

  const res = await fetch(`${BASE_URL}/tables/session/${sessionId}/checkout`, {
    method: 'PATCH',
    headers: authHeaders(),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.message || 'Erro ao solicitar conta');
  }
  return res.json();
}

async function apiCancelOrder(orderId) {
  if (useMockData) {
    for (const sId in mockOrders) {
      mockOrders[sId] = mockOrders[sId].filter(o => o.id !== orderId);
    }
    return { success: true };
  }

  const res = await fetch(`${BASE_URL}/orders/${orderId}/cancel`, {
    method: 'PATCH',
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error('Erro ao cancelar');
  return res.json();
}

async function apiMergeSessions(targetSessionId, sourceSessionId) {
  if (useMockData) {
    // Move os orders da mesa origem para a destino
    const sourceOrders = mockOrders[sourceSessionId] || [];
    if (!mockOrders[targetSessionId]) mockOrders[targetSessionId] = [];
    mockOrders[targetSessionId].push(...sourceOrders);
    delete mockOrders[sourceSessionId];

    // Libera a mesa origem
    for (let t of mockTables) {
      if (t.sessions?.[0]?.id === sourceSessionId) {
        t.status = 'FREE';
        t.sessions = [];
        return { success: true, message: `Mesa juntada com sucesso` };
      }
    }
    throw new Error('Mesa origem não encontrada');
  }

  const res = await fetch(`${BASE_URL}/tables/session/${targetSessionId}/merge/${sourceSessionId}`, {
    method: 'PATCH',
    headers: authHeaders(),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.message || 'Erro ao juntar mesas');
  }
  return res.json();
}

async function apiUpdateItemQuantity(itemId, quantity) {
  if (useMockData) {
    for (const sId in mockOrders) {
      for (const o of mockOrders[sId]) {
        if (o.items) {
          const item = o.items.find(i => i.id === itemId);
          if (item) {
            item.quantity = quantity;
            return { success: true };
          }
        }
      }
    }
    return { success: true };
  }

  const res = await fetch(`${BASE_URL}/orders/item/${itemId}`, {
    method: 'PATCH',
    headers: authHeaders(),
    body: JSON.stringify({ quantity })
  });
  
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.message || 'Erro ao atualizar quantidade');
  }
  return res.json();
}