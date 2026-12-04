export const USER_ROLES = ['Адміністратор', 'Майстер', 'Приймальник'];
const roleKey = 'pandah4ck-user-role';

export function getUserRole() {
  const role = localStorage.getItem(roleKey);
  return USER_ROLES.includes(role) ? role : USER_ROLES[0];
}

export function setUserRole(role) {
  if (!USER_ROLES.includes(role)) throw new Error('Оберіть дійсну роль користувача.');
  localStorage.setItem(roleKey, role);
}

async function request(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: {
      'X-User-Role': encodeURIComponent(getUserRole()),
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.error || `Помилка запиту (${response.status}).`);
  }
  if (response.status === 204) return null;
  const contentType = response.headers.get('content-type') || '';
  return contentType.includes('application/json') ? response.json() : null;
}

const json = (method, body) => ({ method, body: JSON.stringify(body) });

export const api = {
  initialize: () => request('/api/init'),
  analytics: () => request('/api/analytics'),
  createOrder: (body) => request('/api/orders', json('POST', body)),
  updateOrder: (body) => request('/api/orders', json('PUT', body)),
  deleteOrder: (id) => request('/api/orders', json('DELETE', { id })),
  addOrderPart: ({ order_id, ...body }) =>
    request(`/api/orders/${order_id}/parts`, json('POST', body)),
  removeOrderPart: (orderId, id) => request(`/api/orders/${orderId}/parts`, json('DELETE', { id })),
  orderParts: (id) => request(`/api/orders/${id}/parts`),
  orderHistory: (id) => request(`/api/orders/${id}/history`),
  completeOrder: (id) => request(`/api/orders/${id}/complete`, json('POST', {})),
  createClient: (body) => request('/api/clients', json('POST', body)),
  updateClient: (id, body) => request(`/api/clients/${id}`, json('PUT', body)),
  deleteClient: (id) => request(`/api/clients/${id}`, json('DELETE', {})),
  createDevice: (body) => request('/api/devices', json('POST', body)),
  updateDevice: (id, body) => request(`/api/devices/${id}`, json('PUT', body)),
  deleteDevice: (id) => request(`/api/devices/${id}`, json('DELETE', {})),
  createPart: (body) => request('/api/parts', json('POST', body)),
  updatePart: (id, body) => request(`/api/parts/${id}`, json('PUT', body)),
  deletePart: (id) => request(`/api/parts/${id}`, json('DELETE', {})),
  restockPart: (id, quantity) => request('/api/parts', json('PATCH', { id, quantity })),
  createMaster: (body) => request('/api/masters', json('POST', body)),
  updateMaster: (id, body) => request(`/api/masters/${id}`, json('PUT', body)),
  deleteMaster: (id) => request(`/api/masters/${id}`, json('DELETE', {})),
  settings: () => request('/api/settings'),
  updateConnection: (database_path) =>
    request('/api/settings/connection', json('POST', { database_path })),
  createBackup: () => request('/api/settings/backup', json('POST', {})),
  restoreBackup: (file_name) => request('/api/settings/restore', json('POST', { file_name })),
};
