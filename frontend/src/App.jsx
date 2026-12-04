import { useEffect, useMemo, useState } from 'react';
import styles from './App.module.css';
import { api, getUserRole, setUserRole, USER_ROLES } from './api.js';
import { formatMoney, EMPTY_DATA, normalizeData, STATUSES, STATUS_STYLE } from './data.js';

const NAV_ITEMS = [
  {
    id: 'orders',
    label: 'Реєстр замовлень',
    icon: 'orders',
    group: 'Робочий простір',
  },
  {
    id: 'clients',
    label: 'Клієнти та техніка',
    icon: 'clients',
    group: 'Робочий простір',
  },
  {
    id: 'parts',
    label: 'Склад запчастин',
    icon: 'parts',
    group: 'Робочий простір',
  },
  {
    id: 'masters',
    label: 'Звіти та майстри',
    icon: 'masters',
    group: 'Звіти',
  },
  {
    id: 'settings',
    label: 'Налаштування та БД',
    icon: 'settings',
    group: 'Керування',
  },
];

const money = (value) => `${formatMoney(value)} ₴`;
const getErrorMessage = (error) =>
  error instanceof Error ? error.message : 'Сталася невідома помилка.';
const visitLabel = (count) => {
  const lastTwoDigits = count % 100;
  if (lastTwoDigits >= 11 && lastTwoDigits <= 14) return 'звернень';
  const lastDigit = count % 10;
  if (lastDigit === 1) return 'звернення';
  return lastDigit >= 2 && lastDigit <= 4 ? 'звернення' : 'звернень';
};

function Icon({ name, size = 18 }) {
  const paths = {
    orders: (
      <>
        <rect x="3" y="4" width="18" height="17" rx="2" />
        <path d="M7 2v4M17 2v4M3 9h18M7 13h4M7 17h7" />
      </>
    ),
    clients: (
      <>
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
      </>
    ),
    parts: (
      <>
        <path d="m12 3 9 5-9 5-9-5 9-5Z" />
        <path d="m3 12 9 5 9-5M3 16l9 5 9-5M12 13v8" />
      </>
    ),
    masters: (
      <>
        <circle cx="12" cy="8" r="4" />
        <path d="M5 21a7 7 0 0 1 14 0M19 8l1.5 1.5L23 7" />
      </>
    ),
    search: (
      <>
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-4-4" />
      </>
    ),
    plus: (
      <>
        <path d="M12 5v14M5 12h14" />
      </>
    ),
    menu: (
      <>
        <path d="M4 6h16M4 12h16M4 18h16" />
      </>
    ),
    close: (
      <>
        <path d="m18 6-12 12M6 6l12 12" />
      </>
    ),
    chevron: <path d="m9 18 6-6-6-6" />,
    printer: (
      <>
        <path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
        <path d="M6 14h12v8H6z" />
      </>
    ),
    trash: (
      <>
        <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" />
        <path d="M10 11v5M14 11v5" />
      </>
    ),
    board: (
      <>
        <rect x="3" y="3" width="8" height="18" rx="1" />
        <rect x="13" y="3" width="8" height="11" rx="1" />
        <path d="M13 18h8" />
      </>
    ),
    table: (
      <>
        <rect x="3" y="3" width="18" height="18" rx="2" />
        <path d="M3 9h18M3 15h18M9 3v18M15 3v18" />
      </>
    ),
    package: (
      <>
        <path d="m12 3 9 5v8l-9 5-9-5V8l9-5Z" />
        <path d="m3 8 9 5 9-5M12 13v8" />
      </>
    ),
    settings: (
      <>
        <circle cx="12" cy="12" r="3" />
        <path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.7a7.7 7.7 0 0 1-1.5.9l-.3 1.8h-2.8l-.3-1.8a7.7 7.7 0 0 1-1.5-.9l-1.7.7-1.4-2.4 1.4-1.1a7 7 0 0 1 0-1.8l-1.4-1.1 1.4-2.4 1.7.7a7.7 7.7 0 0 1 1.5-.9l.3-1.8h2.8l.3 1.8a7.7 7.7 0 0 1 1.5.9l1.7-.7 1.4 2.4-1.4 1.1a7 7 0 0 1-.1 1.7Z" />
      </>
    ),
  };
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round">
      {paths[name] || paths.orders}
    </svg>
  );
}

function Button({ children, variant = 'secondary', className = '', ...props }) {
  return (
    <button
      type="button"
      className={`${styles.button} ${styles[`button${variant[0].toUpperCase()}${variant.slice(1)}`]} ${className}`}
      {...props}>
      {children}
    </button>
  );
}

function StatusBadge({ status }) {
  return (
    <span className={`${styles.statusBadge} ${styles[STATUS_STYLE[status] || 'neutral']}`}>
      <i />
      {status}
    </span>
  );
}

function Field({ label, children, className = '' }) {
  return (
    <label className={`${styles.field} ${className}`}>
      <span>{label}</span>
      {children}
    </label>
  );
}

function Modal({ title, onClose, children, wide = false }) {
  useEffect(() => {
    const handleKey = (event) => event.key === 'Escape' && onClose();
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  return (
    <div
      className={styles.modalBackdrop}
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section
        className={`${styles.modal} ${wide ? styles.modalWide : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}>
        <header className={styles.modalHeader}>
          <h2>{title}</h2>
          <button
            type="button"
            className={styles.iconButton}
            aria-label="Закрити"
            onClick={onClose}>
            <Icon name="close" />
          </button>
        </header>
        {children}
      </section>
    </div>
  );
}

function App() {
  const [data, setData] = useState(EMPTY_DATA);
  const [masterAnalytics, setMasterAnalytics] = useState([]);
  const [apiMode, setApiMode] = useState('loading');
  const [apiError, setApiError] = useState('');
  const [role, setRole] = useState(getUserRole);
  const [activePage, setActivePage] = useState('orders');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toast, setToast] = useState('');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('Усі статуси');
  const [masterFilter, setMasterFilter] = useState('Усі майстри');
  const [ordersView, setOrdersView] = useState('table');
  const [selectedOrderId, setSelectedOrderId] = useState(8);
  const [modal, setModal] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [printOrderId, setPrintOrderId] = useState(null);
  const [orderModalId, setOrderModalId] = useState(null);
  const [orderHistory, setOrderHistory] = useState([]);
  const [settings, setSettings] = useState({ database_path: '', backups: [] });

  useEffect(() => {
    let active = true;
    api
      .initialize()
      .then((payload) => {
        if (!active) return;
        const normalized = normalizeData(payload);
        setData(normalized);
        setSelectedOrderId(normalized.orders?.[0]?.id ?? null);
        setApiMode('live');
        setApiError('');
      })
      .catch((error) => {
        if (!active) return;
        setApiMode('error');
        setData(EMPTY_DATA);
        setApiError(getErrorMessage(error));
      });
    return () => {
      active = false;
    };
  }, [role]);

  useEffect(() => {
    if (!toast) return undefined;
    const timeout = window.setTimeout(() => setToast(''), 4200);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  useEffect(() => {
    if (apiMode !== 'live') return;
    if (activePage === 'settings' && role === 'Адміністратор') {
      api
        .settings()
        .then(setSettings)
        .catch((error) =>
          setToast(`Не вдалося завантажити налаштування: ${getErrorMessage(error)}`),
        );
      return;
    }
    if (activePage !== 'masters') return;
    api
      .analytics()
      .then((payload) => {
        const result = payload?.data ?? payload;
        const rows = Array.isArray(result)
          ? result
          : (result?.v_masters_efficiency ?? result?.masters ?? []);
        if (Array.isArray(rows)) setMasterAnalytics(rows);
      })
      .catch((error) => setToast(`Не вдалося завантажити аналітику: ${getErrorMessage(error)}`));
  }, [activePage, apiMode, role]);

  const clientsById = useMemo(
    () => new Map(data.clients.map((client) => [Number(client.id), client])),
    [data.clients],
  );
  const devicesById = useMemo(
    () => new Map(data.devices.map((device) => [Number(device.id), device])),
    [data.devices],
  );
  const mastersById = useMemo(
    () => new Map(data.masters.map((master) => [Number(master.id), master])),
    [data.masters],
  );
  const partsById = useMemo(
    () => new Map(data.parts.map((part) => [Number(part.id), part])),
    [data.parts],
  );

  const orders = useMemo(
    () =>
      data.orders.map((order) => {
        const device = devicesById.get(Number(order.device_id));
        const client = device ? clientsById.get(Number(device.client_id)) : null;
        const master = mastersById.get(Number(order.master_id));
        const items = data.order_parts
          .filter((item) => Number(item.order_id) === Number(order.id))
          .map((item) => ({
            ...item,
            part: partsById.get(Number(item.part_id)),
            subtotal: Number(item.quantity || 0) * Number(item.unit_price || 0),
          }))
          .filter((item) => item.part);
        const rawTotal = Number(order.work_cost || 0) + Number(order.parts_cost || 0);
        const discountPercent = Number(client?.discount_percent || 0);
        const total = Number(order.total_cost || 0);
        const discountAmount = Math.max(0, rawTotal - total);
        return {
          ...order,
          device,
          client,
          master,
          items,
          rawTotal,
          discountPercent,
          discountAmount,
          total,
        };
      }),
    [data, devicesById, clientsById, mastersById, partsById],
  );

  const filteredOrders = orders.filter((order) => {
    const searchText = [
      order.order_number,
      order.client?.full_name,
      order.client?.phone,
      order.device?.model,
      order.device?.serial_number,
      order.device?.brand,
    ]
      .join(' ')
      .toLowerCase();
    return (
      searchText.includes(query.toLowerCase()) &&
      (statusFilter === 'Усі статуси' || order.status === statusFilter) &&
      (masterFilter === 'Усі майстри' || Number(order.master_id) === Number(masterFilter))
    );
  });
  const selectedOrder =
    filteredOrders.find((order) => Number(order.id) === Number(selectedOrderId)) ||
    filteredOrders[0];

  const mutate = async (label, requestAction, localAction) => {
    if (apiMode === 'loading') {
      setToast('Дочекайтеся завершення завантаження даних.');
      return false;
    }
    if (apiMode !== 'live') {
      setToast(
        `Не вдалося ${label.toLowerCase()}: ${apiError || 'Немає підключення до бази даних.'}`,
      );
      return false;
    }
    try {
      const result = await requestAction();
      localAction(result);
    } catch (error) {
      setToast(`Не вдалося ${label.toLowerCase()}: ${getErrorMessage(error)}`);
      return false;
    }
    return true;
  };

  const saveOrder = async (orderId, changes) =>
    mutate(
      'Зберегти зміни',
      () => api.updateOrder({ id: orderId, ...changes }),
      (savedOrder) => {
        setData((current) => ({
          ...current,
          orders: current.orders.map((order) =>
            Number(order.id) === Number(orderId) ? savedOrder : order,
          ),
        }));
      },
    );

  const addOrderPart = async (partId) => {
    if (!selectedOrder) return;
    const part = partsById.get(Number(partId));
    if (!part || Number(part.stock_qty) < 1) {
      setToast('Недостатньо запчастин на складі.');
      return;
    }
    const existing = data.order_parts.find(
      (item) =>
        Number(item.order_id) === Number(selectedOrder.id) &&
        Number(item.part_id) === Number(partId),
    );
    await mutate(
      'Додати запчастину',
      () =>
        api.addOrderPart({
          order_id: selectedOrder.id,
          part_id: part.id,
          quantity: 1,
        }),
      (saved) => {
        setData((current) => ({
          ...current,
          parts: current.parts.map((entry) =>
            Number(entry.id) === Number(saved.part.id) ? saved.part : entry,
          ),
          order_parts: existing
            ? current.order_parts.map((entry) =>
                Number(entry.id) === Number(saved.item.id) ? saved.item : entry,
              )
            : [...current.order_parts, saved.item],
          orders: current.orders.map((entry) =>
            Number(entry.id) === Number(saved.order.id) ? saved.order : entry,
          ),
        }));
      },
    );
  };

  const removeOrderPart = async (item) => {
    await mutate(
      'Видалити запчастину',
      () => api.removeOrderPart(item.order_id, item.id),
      (removed) => {
        setData((current) => ({
          ...current,
          parts: current.parts.map((part) =>
            Number(part.id) === Number(removed.part.id) ? removed.part : part,
          ),
          order_parts: current.order_parts.filter((entry) => Number(entry.id) !== Number(item.id)),
          orders: current.orders.map((entry) =>
            Number(entry.id) === Number(removed.order.id) ? removed.order : entry,
          ),
        }));
      },
    );
  };

  const deleteOrder = async (order) => {
    const ok = await mutate(
      'Видалити замовлення',
      () => api.deleteOrder(order.id),
      () => {
        const removedItems = data.order_parts.filter(
          (entry) => Number(entry.order_id) === Number(order.id),
        );
        const remainingOrders = data.orders.filter(
          (entry) => Number(entry.id) !== Number(order.id),
        );
        setData((current) => ({
          ...current,
          orders: remainingOrders,
          parts: current.parts.map((part) => ({
            ...part,
            stock_qty:
              Number(part.stock_qty) +
              removedItems
                .filter((entry) => Number(entry.part_id) === Number(part.id))
                .reduce((sum, entry) => sum + Number(entry.quantity), 0),
          })),
          order_parts: current.order_parts.filter(
            (entry) => Number(entry.order_id) !== Number(order.id),
          ),
        }));
        setSelectedOrderId(remainingOrders[0]?.id ?? null);
      },
    );
    if (ok) {
      setDeleteTarget(null);
      setToast('Замовлення видалено.');
    }
  };

  const addNewOrder = async (form) => {
    const newClient =
      form.clientMode === 'new'
        ? {
            full_name: form.clientName,
            phone: form.clientPhone,
            email: form.clientEmail,
            discount_percent: Number(form.discount || 0),
          }
        : clientsById.get(Number(form.clientId));
    const newDevice =
      form.deviceMode === 'new'
        ? {
            device_type: form.deviceType,
            brand: form.brand,
            model: form.model,
            serial_number: form.serialNumber,
            external_condition: form.condition,
          }
        : devicesById.get(Number(form.deviceId));
    const ok = await mutate(
      'Створити замовлення',
      () =>
        api.createOrder({
          device_id: form.deviceMode === 'new' ? undefined : Number(form.deviceId),
          client_id: form.clientMode === 'new' ? undefined : Number(form.clientId),
          master_id: Number(form.masterId),
          problem_description: form.problem,
          client: form.clientMode === 'new' ? newClient : undefined,
          device:
            form.deviceMode === 'new'
              ? { ...newDevice, category_name: newDevice.device_type }
              : undefined,
        }),
      (created) => {
        setData((current) => ({
          ...current,
          clients:
            form.clientMode === 'new' ? [...current.clients, created.client] : current.clients,
          devices:
            form.deviceMode === 'new' ? [...current.devices, created.device] : current.devices,
          orders: [...current.orders, created.order],
        }));
        setSelectedOrderId(created.order.id);
        setOrderModalId(created.order.id);
        setActivePage('orders');
        setOrdersView('table');
      },
    );
    if (ok) setModal('');
  };

  const addClient = async (form) => {
    const client = {
      ...form,
      discount_percent: Number(form.discount_percent || 0),
    };
    const ok = await mutate(
      'Додати клієнта',
      () => api.createClient(client),
      (saved) =>
        setData((current) => ({
          ...current,
          clients: [...current.clients, saved],
        })),
    );
    if (ok) setModal('');
  };

  const updateClient = async (clientId, form) => {
    const updated = {
      ...clientsById.get(Number(clientId)),
      ...form,
      discount_percent: Number(form.discount_percent || 0),
    };
    const ok = await mutate(
      'Оновити дані клієнта',
      () => api.updateClient(clientId, updated),
      (saved) => {
        setData((current) => ({
          ...current,
          clients: current.clients.map((client) =>
            Number(client.id) === Number(clientId) ? saved : client,
          ),
        }));
      },
    );
    if (ok) setModal('');
  };

  const deleteClient = async (client) => {
    const ok = await mutate(
      'Видалити клієнта',
      () => api.deleteClient(client.id),
      () => {
        setData((current) => ({
          ...current,
          clients: current.clients.filter((entry) => Number(entry.id) !== Number(client.id)),
        }));
      },
    );
    if (ok) setDeleteTarget(null);
  };

  const addDevice = async (form) => {
    const device = {
      ...form,
      client_id: Number(form.client_id),
      category_id: Number(form.category_id) || undefined,
    };
    const ok = await mutate(
      'Додати пристрій',
      () => api.createDevice(device),
      (saved) =>
        setData((current) => ({
          ...current,
          devices: [...current.devices, saved],
        })),
    );
    if (ok) setModal('');
  };

  const updateDevice = async (deviceId, form) => {
    const updated = {
      ...devicesById.get(Number(deviceId)),
      ...form,
      client_id: Number(form.client_id),
      category_id: Number(form.category_id) || undefined,
    };
    const ok = await mutate(
      'Оновити дані пристрою',
      () => api.updateDevice(deviceId, updated),
      (saved) => {
        setData((current) => ({
          ...current,
          devices: current.devices.map((device) =>
            Number(device.id) === Number(deviceId) ? saved : device,
          ),
        }));
      },
    );
    if (ok) setModal('');
  };

  const deleteDevice = async (device) => {
    const ok = await mutate(
      'Видалити пристрій',
      () => api.deleteDevice(device.id),
      () => {
        setData((current) => ({
          ...current,
          devices: current.devices.filter((entry) => Number(entry.id) !== Number(device.id)),
        }));
      },
    );
    if (ok) setDeleteTarget(null);
  };

  const addPart = async (form) => {
    const part = {
      ...form,
      purchase_price: Number(form.purchase_price),
      retail_price: Number(form.retail_price),
      stock_qty: Number(form.stock_qty),
    };
    const ok = await mutate(
      'Додати позицію',
      () => api.createPart(part),
      (saved) => setData((current) => ({ ...current, parts: [...current.parts, saved] })),
    );
    if (ok) setModal('');
  };

  const updatePart = async (partId, form) => {
    const currentPart = partsById.get(Number(partId));
    const updated = {
      ...currentPart,
      ...form,
      purchase_price: Number(form.purchase_price),
      retail_price: Number(form.retail_price),
    };
    const ok = await mutate(
      'Оновити позицію складу',
      () => api.updatePart(partId, updated),
      (saved) => {
        setData((current) => ({
          ...current,
          parts: current.parts.map((part) => (Number(part.id) === Number(partId) ? saved : part)),
        }));
      },
    );
    if (ok) setModal('');
  };

  const deletePart = async (part) => {
    const ok = await mutate(
      'Видалити позицію складу',
      () => api.deletePart(part.id),
      () => {
        setData((current) => ({
          ...current,
          parts: current.parts.filter((entry) => Number(entry.id) !== Number(part.id)),
        }));
      },
    );
    if (ok) setDeleteTarget(null);
  };

  const saveMaster = async (masterId, form) => {
    const master = {
      ...form,
      hourly_rate: Number(form.hourly_rate),
      is_active: Boolean(form.is_active),
    };
    const editing = Boolean(masterId);
    const ok = await mutate(
      editing ? 'Оновити дані майстра' : 'Додати майстра',
      () => (editing ? api.updateMaster(masterId, master) : api.createMaster(master)),
      (saved) =>
        setData((current) => ({
          ...current,
          masters: editing
            ? current.masters.map((entry) =>
                Number(entry.id) === Number(masterId) ? saved : entry,
              )
            : [...current.masters, saved],
        })),
    );
    if (ok) setModal('');
  };

  const deleteMaster = async (master) => {
    const ok = await mutate(
      'Видалити майстра',
      () => api.deleteMaster(master.id),
      () => {
        setData((current) => ({
          ...current,
          masters: current.masters.filter((entry) => Number(entry.id) !== Number(master.id)),
        }));
      },
    );
    if (ok) setDeleteTarget(null);
  };

  const restock = async (part, quantity) =>
    mutate(
      'Поповнити залишок',
      () => api.restockPart(part.id, quantity),
      (savedRows) => {
        const saved = Array.isArray(savedRows) ? savedRows[0] : savedRows;
        setData((current) => ({
          ...current,
          parts: current.parts.map((entry) =>
            Number(entry.id) === Number(part.id) ? saved : entry,
          ),
        }));
      },
    );

  const completeOrder = async (order) => {
    const ok = await mutate(
      'Завершити ремонт',
      () => api.completeOrder(order.id),
      (savedOrder) => {
        setData((current) => ({
          ...current,
          orders: current.orders.map((entry) =>
            Number(entry.id) === Number(order.id) ? savedOrder : entry,
          ),
        }));
      },
    );
    if (ok) {
      const history = await api.orderHistory(order.id).catch(() => []);
      setOrderHistory(history);
      setToast('Ремонт завершено. Замовлення готове до видачі.');
    }
  };

  const refreshSettings = async () => {
    try {
      setSettings(await api.settings());
    } catch (error) {
      setToast(`Не вдалося завантажити налаштування: ${getErrorMessage(error)}`);
    }
  };

  const createBackup = async () => {
    const ok = await mutate(
      'Створити резервну копію',
      () => api.createBackup(),
      () => {},
    );
    if (ok) await refreshSettings();
  };

  const restoreBackup = async (fileName) => {
    const ok = await mutate(
      'Відновити базу даних',
      () => api.restoreBackup(fileName),
      () => {},
    );
    if (ok) {
      setToast('Базу даних відновлено. Оновлюю записи…');
      setTimeout(() => window.location.reload(), 500);
    }
  };

  const updateConnection = async (databasePath) => {
    const ok = await mutate(
      'Змінити підключення',
      () => api.updateConnection(databasePath),
      () => {},
    );
    if (ok) window.location.reload();
  };

  const changeRole = (nextRole) => {
    setUserRole(nextRole);
    setRole(nextRole);
    setActivePage('orders');
    setOrderModalId(null);
    setToast(`Поточну роль змінено: ${nextRole}.`);
  };

  const handlePage = (page) => {
    setActivePage(page);
    setMobileMenuOpen(false);
    setQuery('');
  };

  const canReceiveOrders = role === 'Адміністратор' || role === 'Приймальник';
  const canEditWork = role === 'Адміністратор' || role === 'Майстер';
  const canManageWarehouse = role === 'Адміністратор';
  const visibleNavItems = NAV_ITEMS.filter((item) => {
    if (item.id === 'clients') return role !== 'Майстер';
    if (item.id === 'parts' || item.id === 'masters') return role !== 'Приймальник';
    if (item.id === 'settings') return role === 'Адміністратор';
    return true;
  });
  const currentNav = NAV_ITEMS.find((item) => item.id === activePage) || NAV_ITEMS[0];

  return (
    <div className={styles.appShell}>
      <div
        className={`${styles.sidebarBackdrop} ${mobileMenuOpen ? styles.backdropOpen : ''}`}
        onClick={() => setMobileMenuOpen(false)}
      />
      <aside className={`${styles.sidebar} ${mobileMenuOpen ? styles.sidebarOpen : ''}`}>
        <div className={styles.brand}>
          <div className={styles.brandMark}>
            <span>P</span>
          </div>
          <div className={styles.brandText}>
            <strong>
              PandaH4ck_
              <br />
              repairСenter
            </strong>
            <small>Облік ремонту техніки</small>
          </div>
          <button
            className={`${styles.iconButton} ${styles.sidebarClose}`}
            type="button"
            aria-label="Закрити меню"
            onClick={() => setMobileMenuOpen(false)}>
            <Icon name="close" />
          </button>
        </div>
        <nav className={styles.navigation} aria-label="Головна навігація">
          {['Робочий простір', 'Звіти', 'Керування'].map((group) => (
            <div className={styles.navGroup} key={group}>
              <span className={styles.navLabel}>{group}</span>
              {visibleNavItems
                .filter((item) => item.group === group)
                .map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`${styles.navItem} ${activePage === item.id ? styles.navItemActive : ''}`}
                    onClick={() => handlePage(item.id)}>
                    <Icon name={item.icon} size={17} />
                    <span>{item.label}</span>
                  </button>
                ))}
            </div>
          ))}
        </nav>
      </aside>

      <div className={styles.mainColumn}>
        <header className={`${styles.topbar} no-print`}>
          <button
            className={`${styles.iconButton} ${styles.menuButton}`}
            type="button"
            aria-label="Відкрити меню"
            onClick={() => setMobileMenuOpen(true)}>
            <Icon name="menu" />
          </button>
          <div className={styles.breadcrumb}>
            <span>Робочий простір</span>
            <Icon name="chevron" size={14} />
            <strong>{currentNav.label}</strong>
          </div>
          <div className={styles.topbarActions}>
            <span
              className={`${styles.connection} ${apiMode === 'live' ? styles.connectionLive : ''}`}>
              <i />
              {apiMode === 'live'
                ? 'Підключено'
                : apiMode === 'loading'
                  ? 'Завантаження'
                  : 'Немає зв’язку'}
            </span>
            <label className={styles.rolePicker}>
              <span>Поточна роль</span>
              <select
                aria-label="Поточна роль"
                value={role}
                onChange={(event) => changeRole(event.target.value)}>
                {USER_ROLES.map((userRole) => (
                  <option key={userRole}>{userRole}</option>
                ))}
              </select>
            </label>
            {canReceiveOrders && (
              <Button variant="primary" onClick={() => setModal('order')}>
                <Icon name="plus" size={16} />
                <span>Нове замовлення</span>
              </Button>
            )}
          </div>
        </header>

        <main className={styles.workspace}>
          {apiMode === 'error' && (
            <section className={styles.connectionError} role="alert">
              <strong>Не вдалося підключитися до бази даних</strong>
              <p>{apiError || 'Переконайтеся, що сервер запущено, і повторіть спробу.'}</p>
              <Button variant="primary" onClick={() => window.location.reload()}>
                Повторити підключення
              </Button>
            </section>
          )}
          {apiMode === 'loading' && (
            <div className={styles.loadingState}>Завантаження даних бази…</div>
          )}
          {apiMode === 'live' && activePage === 'orders' && (
            <OrdersPage
              orders={orders}
              filteredOrders={filteredOrders}
              masters={data.masters}
              query={query}
              setQuery={setQuery}
              statusFilter={statusFilter}
              setStatusFilter={setStatusFilter}
              masterFilter={masterFilter}
              setMasterFilter={setMasterFilter}
              ordersView={ordersView}
              setOrdersView={setOrdersView}
              onOpenOrder={(order) => {
                setSelectedOrderId(order.id);
                setOrderModalId(order.id);
              }}
              onCreate={() => setModal('order')}
              canReceiveOrders={canReceiveOrders}
            />
          )}
          {apiMode === 'live' && activePage === 'clients' && (
            <ClientsPage
              clients={data.clients}
              devices={data.devices}
              orders={data.orders}
              query={query}
              setQuery={setQuery}
              onAdd={() => setModal('client')}
              onEditClient={(client) => setModal(`client:${client.id}`)}
              onDeleteClient={(client) => setDeleteTarget({ kind: 'client', record: client })}
              onAddDevice={(clientId) => setModal(`device:${clientId}`)}
              onEditDevice={(device) => setModal(`device-edit:${device.id}`)}
              onDeleteDevice={(device) => setDeleteTarget({ kind: 'device', record: device })}
            />
          )}
          {apiMode === 'live' && activePage === 'parts' && (
            <PartsPage
              parts={data.parts}
              query={query}
              setQuery={setQuery}
              onAdd={() => setModal('part')}
              onEdit={(part) => setModal(`part:${part.id}`)}
              onDelete={(part) => setDeleteTarget({ kind: 'part', record: part })}
              onRestock={restock}
              canManageWarehouse={canManageWarehouse}
            />
          )}
          {apiMode === 'live' && activePage === 'masters' && (
            <MastersPage
              masters={data.masters}
              orders={orders}
              analytics={masterAnalytics}
              canManageMasters={role === 'Адміністратор'}
              onAdd={() => setModal('master')}
              onEdit={(master) => setModal(`master:${master.id}`)}
              onDelete={(master) => setDeleteTarget({ kind: 'master', record: master })}
            />
          )}
          {apiMode === 'live' && activePage === 'settings' && (
            <SettingsPage
              settings={settings}
              onCreateBackup={createBackup}
              onRestore={restoreBackup}
              onUpdateConnection={() => setModal('connection')}
            />
          )}
          {apiMode === 'live' && orderModalId && selectedOrder && (
            <OrderEditorModal
              key={orderModalId}
              order={selectedOrder}
              history={orderHistory}
              role={role}
              parts={data.parts}
              onClose={() => setOrderModalId(null)}
              onLoadHistory={async () => {
                try {
                  setOrderHistory(await api.orderHistory(orderModalId));
                } catch (error) {
                  setToast(`Не вдалося завантажити історію: ${getErrorMessage(error)}`);
                }
              }}
              onStatus={(id, status) => saveOrder(id, { status })}
              onSaveOrder={saveOrder}
              onAddPart={addOrderPart}
              onRemovePart={removeOrderPart}
              onDelete={(order) => setDeleteTarget({ kind: 'order', record: order })}
              onComplete={completeOrder}
              onPrint={() => setPrintOrderId(orderModalId)}
            />
          )}
        </main>
      </div>

      {modal === 'order' && (
        <NewOrderModal
          clients={data.clients}
          devices={data.devices}
          masters={data.masters}
          categories={data.categories}
          onClose={() => setModal('')}
          onOpenMasters={() => {
            setModal('');
            handlePage('masters');
          }}
          onSubmit={addNewOrder}
        />
      )}
      {(modal === 'client' || modal.startsWith('client:')) && (
        <NewClientModal
          client={modal.startsWith('client:') ? clientsById.get(Number(modal.split(':')[1])) : null}
          onClose={() => setModal('')}
          onSubmit={(form) =>
            modal.startsWith('client:')
              ? updateClient(Number(modal.split(':')[1]), form)
              : addClient(form)
          }
        />
      )}
      {(modal.startsWith('device:') || modal.startsWith('device-edit:')) && (
        <NewDeviceModal
          clients={data.clients}
          clientId={
            modal.startsWith('device:')
              ? Number(modal.split(':')[1]) || data.clients[0]?.id
              : undefined
          }
          device={
            modal.startsWith('device-edit:') ? devicesById.get(Number(modal.split(':')[1])) : null
          }
          onClose={() => setModal('')}
          onSubmit={(form) => {
            const editing = modal.startsWith('device-edit:');
            return editing ? updateDevice(Number(modal.split(':')[1]), form) : addDevice(form);
          }}
        />
      )}
      {(modal === 'part' || modal.startsWith('part:')) && (
        <NewPartModal
          part={modal.startsWith('part:') ? partsById.get(Number(modal.split(':')[1])) : null}
          onClose={() => setModal('')}
          onSubmit={(form) =>
            modal.startsWith('part:')
              ? updatePart(Number(modal.split(':')[1]), form)
              : addPart(form)
          }
        />
      )}
      {(modal === 'master' || modal.startsWith('master:')) && (
        <MasterModal
          master={modal.startsWith('master:') ? mastersById.get(Number(modal.split(':')[1])) : null}
          onClose={() => setModal('')}
          onSubmit={(form) =>
            saveMaster(modal.startsWith('master:') ? Number(modal.split(':')[1]) : null, form)
          }
        />
      )}
      {deleteTarget && (
        <ConfirmDeleteModal
          title={
            deleteTarget.kind === 'order'
              ? 'замовлення'
              : deleteTarget.kind === 'client'
                ? 'клієнта'
                : deleteTarget.kind === 'device'
                  ? 'пристрій'
                  : deleteTarget.kind === 'master'
                    ? 'майстра'
                    : 'позицію складу'
          }
          name={
            deleteTarget.record.order_number ||
            deleteTarget.record.full_name ||
            deleteTarget.record.model ||
            deleteTarget.record.name
          }
          onClose={() => setDeleteTarget(null)}
          onConfirm={() => {
            if (deleteTarget.kind === 'order') return deleteOrder(deleteTarget.record);
            if (deleteTarget.kind === 'client') return deleteClient(deleteTarget.record);
            if (deleteTarget.kind === 'device') return deleteDevice(deleteTarget.record);
            if (deleteTarget.kind === 'master') return deleteMaster(deleteTarget.record);
            return deletePart(deleteTarget.record);
          }}
        />
      )}
      {modal === 'connection' && (
        <ConnectionModal
          currentPath={settings.database_path}
          onClose={() => setModal('')}
          onSubmit={updateConnection}
        />
      )}
      {printOrderId && (
        <PrintPreview
          order={orders.find((order) => Number(order.id) === Number(printOrderId))}
          onClose={() => setPrintOrderId(null)}
        />
      )}
      {toast && (
        <div role="status" className={styles.toast}>
          {toast}
          <button type="button" aria-label="Закрити повідомлення" onClick={() => setToast('')}>
            <Icon name="close" size={15} />
          </button>
        </div>
      )}
    </div>
  );
}

function PageHeading({ title, description, action }) {
  return (
    <div className={styles.pageHeading}>
      <div>
        <div className={styles.eyebrow}>PandaH4ck_repairСenter</div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {action}
    </div>
  );
}

function OrdersPage(props) {
  const {
    orders,
    filteredOrders,
    masters,
    query,
    setQuery,
    statusFilter,
    setStatusFilter,
    masterFilter,
    setMasterFilter,
    ordersView,
    setOrdersView,
    onOpenOrder,
    onCreate,
    canReceiveOrders,
  } = props;
  const workingCount = orders.filter((order) =>
    ['Прийнято', 'Діагностика', 'Очікує запчастини', 'В роботі'].includes(order.status),
  ).length;
  const readyCount = orders.filter((order) => order.status === 'Готово').length;
  const revenue = orders
    .filter((order) => order.status === 'Видано')
    .reduce((sum, order) => sum + order.total, 0);

  return (
    <>
      <PageHeading
        title="Реєстр замовлень"
        description="Контроль ремонту, замовлень і видачі техніки."
        action={
          canReceiveOrders && (
            <Button variant="primary" onClick={onCreate}>
              <Icon name="plus" size={16} />
              Нове замовлення
            </Button>
          )
        }
      />
      <div className={styles.kpiGrid}>
        <Kpi
          label="Всього замовлень"
          value={orders.length}
          note="За весь період"
          accent="blue"
          icon="orders"
        />
        <Kpi
          label="В роботі / діагностика"
          value={workingCount}
          note="Потребують уваги"
          accent="violet"
          icon="board"
        />
        <Kpi
          label="Готові до видачі"
          value={readyCount}
          note="Очікують клієнта"
          accent="green"
          icon="package"
        />
        <Kpi
          label="Загальна виручка"
          value={money(revenue)}
          note="Видані замовлення · грн"
          accent="amber"
          icon="masters"
        />
      </div>
      <section className={styles.panel}>
        <div className={styles.toolbar}>
          <div className={styles.searchBox}>
            <Icon name="search" size={17} />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Пошук за номером, клієнтом, пристроєм, S/N..."
            />
          </div>
          <select
            aria-label="Фільтр за статусом"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}>
            <option>Усі статуси</option>
            {STATUSES.map((status) => (
              <option key={status}>{status}</option>
            ))}
          </select>
          <select
            aria-label="Фільтр за майстром"
            value={masterFilter}
            onChange={(event) => setMasterFilter(event.target.value)}>
            <option value="Усі майстри">Усі майстри</option>
            {masters.map((master) => (
              <option key={master.id} value={master.id}>
                {master.full_name}
              </option>
            ))}
          </select>
          <div className={styles.viewSwitch} role="group" aria-label="Режим відображення">
            <button
              type="button"
              className={ordersView === 'table' ? styles.viewActive : ''}
              onClick={() => setOrdersView('table')}>
              <Icon name="table" size={15} />
              Таблиця
            </button>
            <button
              type="button"
              className={ordersView === 'kanban' ? styles.viewActive : ''}
              onClick={() => setOrdersView('kanban')}>
              <Icon name="board" size={15} />
              Канбан-дошка
            </button>
          </div>
        </div>
        {ordersView === 'table' ? (
          <OrdersTable orders={filteredOrders} onSelect={onOpenOrder} />
        ) : (
          <KanbanBoard orders={filteredOrders} onSelect={onOpenOrder} onCreate={onCreate} />
        )}
      </section>
    </>
  );
}

function Kpi({ label, value, note, accent, icon }) {
  return (
    <article
      className={`${styles.kpiCard} ${styles[`kpi${accent[0].toUpperCase()}${accent.slice(1)}`]}`}>
      <div className={styles.kpiIcon}>
        <Icon name={icon} size={18} />
      </div>
      <div className={styles.kpiLabel}>{label}</div>
      <strong>{value}</strong>
      <small>{note}</small>
    </article>
  );
}

function OrdersTable({ orders, onSelect }) {
  return (
    <div className={styles.tableScroll}>
      <table className={styles.dataTable}>
        <thead>
          <tr>
            <th>Замовлення</th>
            <th>Клієнт</th>
            <th>Пристрій</th>
            <th>Майстер</th>
            <th>Статус</th>
            <th className={styles.alignRight}>Сума</th>
          </tr>
        </thead>
        <tbody>
          {orders.map((order) => (
            <tr key={order.id} onClick={() => onSelect(order)}>
              <td>
                <span className={styles.monoOrder}>{order.order_number}</span>
                <small>{order.created_at}</small>
              </td>
              <td>
                <strong>{order.client?.full_name || 'Клієнта не знайдено'}</strong>
                <small>{order.client?.phone}</small>
              </td>
              <td>
                <strong>
                  {order.device?.brand} {order.device?.model}
                </strong>
                <small className={styles.mono}>
                  {order.device?.serial_number ? `S/N ${order.device.serial_number}` : '—'}
                </small>
              </td>
              <td>{order.master?.full_name?.split(' ').slice(0, 2).join(' ') || '—'}</td>
              <td>
                <StatusBadge status={order.status} />
              </td>
              <td className={`${styles.alignRight} ${styles.numeric}`}>{money(order.total)}</td>
            </tr>
          ))}
          {!orders.length && (
            <tr>
              <td colSpan="6">
                <EmptyState text="За вашим запитом замовлень не знайдено." />
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

function OrderInspector({
  order,
  parts,
  role,
  onStatus,
  onSaveOrder,
  onAddPart,
  onRemovePart,
  onDelete,
  onPrint,
}) {
  const [workCost, setWorkCost] = useState(String(order.work_cost || 0));
  const [diagnosis, setDiagnosis] = useState(order.diagnosis || '');
  useEffect(() => {
    setWorkCost(String(order.work_cost || 0));
    setDiagnosis(order.diagnosis || '');
  }, [order.id, order.work_cost, order.diagnosis]);
  const canEditWork = role === 'Адміністратор' || role === 'Майстер';
  const canDelete = role === 'Адміністратор';
  return (
    <aside className={styles.inspector}>
      <div className={styles.inspectorHeader}>
        <div>
          <span className={styles.eyebrow}>КАРТКА ЗАМОВЛЕННЯ</span>
          <h2 className={styles.monoOrder}>{order.order_number}</h2>
        </div>
        <button className={styles.iconButton} aria-label="Друк акту" onClick={onPrint}>
          <Icon name="printer" />
        </button>
      </div>
      <div className={styles.inspectorClient}>
        <div className={styles.avatar}>
          {order.client?.full_name
            ?.split(' ')
            .map((part) => part[0])
            .slice(0, 2)
            .join('') || 'К'}
        </div>
        <div>
          <strong>{order.client?.full_name}</strong>
          <a href={`tel:${order.client?.phone}`}>{order.client?.phone}</a>
        </div>
      </div>
      <div className={styles.deviceBlock}>
        <span className={styles.detailLabel}>ПРИСТРІЙ</span>
        <strong>
          {order.device?.device_type} · {order.device?.brand} {order.device?.model}
        </strong>
        <span className={styles.mono}>S/N: {order.device?.serial_number}</span>
      </div>
      <Field label="Статус замовлення">
        <select
          value={order.status}
          disabled={!canEditWork}
          onChange={(event) => onStatus(order.id, event.target.value)}>
          {STATUSES.map((status) => (
            <option key={status}>{status}</option>
          ))}
        </select>
      </Field>
      <Field label="Діагноз та виконані роботи">
        <textarea
          rows="3"
          value={diagnosis}
          onChange={(event) => setDiagnosis(event.target.value)}
          disabled={!canEditWork}
          onBlur={() =>
            diagnosis !== (order.diagnosis || '') && onSaveOrder(order.id, { diagnosis })
          }
          placeholder="Додайте висновок діагностики..."
        />
      </Field>
      <div className={styles.field}>
        <label htmlFor={`work-cost-${order.id}`}>Вартість робіт, грн</label>
        <div className={styles.moneyInput}>
          <input
            id={`work-cost-${order.id}`}
            type="number"
            min="0"
            value={workCost}
            onChange={(event) => setWorkCost(event.target.value)}
            disabled={!canEditWork}
            onBlur={() =>
              Number(workCost) !== Number(order.work_cost) &&
              onSaveOrder(order.id, { work_cost: Number(workCost) || 0 })
            }
          />
          <span>₴</span>
        </div>
      </div>
      <div className={styles.partsSection}>
        <div className={styles.sectionTitle}>
          <strong>Запчастини</strong>
          <span>{order.items.length} поз.</span>
        </div>
        {order.items.length ? (
          order.items.map((item) => (
            <div className={styles.orderPart} key={item.id}>
              <div>
                <strong>{item.part.name}</strong>
                <small className={styles.mono}>
                  {item.part.sku} · {item.quantity} шт.
                </small>
              </div>
              <div className={styles.partPrice}>
                {money(item.subtotal)}
                {canEditWork && (
                  <button
                    type="button"
                    aria-label={`Видалити ${item.part.name}`}
                    onClick={() => onRemovePart(item)}>
                    <Icon name="trash" size={14} />
                  </button>
                )}
              </div>
            </div>
          ))
        ) : (
          <div className={styles.mutedEmpty}>Запчастини ще не додані.</div>
        )}
        {canEditWork && (
          <div className={styles.addPartRow}>
            <select
              aria-label="Оберіть запчастину"
              value=""
              onChange={(event) => event.target.value && onAddPart(Number(event.target.value))}>
              <option value="">Додати зі складу…</option>
              {parts
                .filter((part) => Number(part.stock_qty) > 0)
                .map((part) => (
                  <option value={part.id} key={part.id}>
                    {part.sku} · {part.name} ({part.stock_qty} шт.)
                  </option>
                ))}
            </select>
          </div>
        )}
      </div>
      <div className={styles.totalBox}>
        <div>
          <span>Вартість без знижки</span>
          <strong>{money(order.rawTotal)}</strong>
        </div>
        <div>
          <span>Знижка клієнта ({order.discountPercent}%)</span>
          <strong className={styles.discountText}>−{money(order.discountAmount)}</strong>
        </div>
        <div className={styles.grandTotal}>
          <span>До сплати</span>
          <strong>{money(order.total)}</strong>
        </div>
      </div>
      <div className={styles.inspectorActions}>
        <Button variant="primary" onClick={onPrint}>
          <Icon name="printer" size={15} />
          Друк акту
        </Button>
        {canDelete && (
          <Button variant="danger" onClick={() => onDelete(order)}>
            Видалити замовлення
          </Button>
        )}
      </div>
    </aside>
  );
}

function KanbanBoard({ orders, onSelect, onCreate }) {
  const columns = [
    { title: 'Прийнято', statuses: ['Прийнято'] },
    { title: 'Діагностика', statuses: ['Діагностика'] },
    { title: 'Очікує запчастини', statuses: ['Очікує запчастини'] },
    { title: 'В роботі', statuses: ['В роботі'] },
    { title: 'Готово / Видано', statuses: ['Готово', 'Видано'] },
  ];
  return (
    <div className={styles.kanban}>
      {columns.map((column) => {
        const entries = orders.filter((order) => column.statuses.includes(order.status));
        return (
          <section className={styles.kanbanColumn} key={column.title}>
            <header>
              <strong>{column.title}</strong>
              <span>{entries.length}</span>
            </header>
            {entries.map((order) => (
              <button
                key={order.id}
                type="button"
                className={styles.kanbanCard}
                onClick={() => onSelect(order)}>
                <span className={styles.monoOrder}>{order.order_number}</span>
                <strong>
                  {order.device?.brand} {order.device?.model}
                </strong>
                <span>{order.client?.full_name}</span>
                <div>
                  <StatusBadge status={order.status} />
                  <b>{money(order.total)}</b>
                </div>
              </button>
            ))}
            {!entries.length && <div className={styles.kanbanEmpty}>Немає замовлень</div>}
            {column.title === 'Прийнято' && (
              <button type="button" className={styles.kanbanAdd} onClick={onCreate}>
                <Icon name="plus" size={15} />
                Нове замовлення
              </button>
            )}
          </section>
        );
      })}
    </div>
  );
}

function ClientsPage({
  clients,
  devices,
  orders,
  query,
  setQuery,
  onAdd,
  onEditClient,
  onDeleteClient,
  onAddDevice,
  onEditDevice,
  onDeleteDevice,
}) {
  const filtered = clients.filter((client) =>
    `${client.full_name} ${client.phone} ${client.email}`
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  return (
    <>
      <PageHeading
        title="Клієнти та техніка"
        description="Контактна інформація, персональні умови та зареєстровані пристрої."
        action={
          <Button variant="primary" onClick={onAdd}>
            <Icon name="plus" size={16} />
            Додати клієнта
          </Button>
        }
      />
      <div className={styles.pageTools}>
        <div className={styles.searchBox}>
          <Icon name="search" size={17} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Пошук клієнта за ім’ям, телефоном або електронною поштою..."
          />
        </div>
        <span className={styles.resultCount}>{filtered.length} клієнтів</span>
      </div>
      <div className={styles.clientGrid}>
        {filtered.map((client) => {
          const clientDevices = devices.filter(
            (device) => Number(device.client_id) === Number(client.id),
          );
          const visits = orders.filter((order) =>
            clientDevices.some((device) => Number(device.id) === Number(order.device_id)),
          ).length;
          return (
            <article className={styles.clientCard} key={client.id}>
              <div className={styles.clientCardHeader}>
                <div className={styles.avatar}>
                  {client.full_name
                    .split(' ')
                    .map((part) => part[0])
                    .slice(0, 2)
                    .join('')}
                </div>
                <div className={styles.clientName}>
                  <strong>{client.full_name}</strong>
                  <span>{client.phone}</span>
                </div>
                <span className={styles.discountBadge}>{client.discount_percent || 0}% знижка</span>
                <button
                  className={styles.rowAction}
                  type="button"
                  aria-label="Редагувати клієнта"
                  onClick={() => onEditClient(client)}>
                  Редагувати
                </button>
                <button
                  className={styles.rowActionDanger}
                  type="button"
                  aria-label="Видалити клієнта"
                  onClick={() => onDeleteClient(client)}>
                  Видалити
                </button>
              </div>
              <div className={styles.clientMeta}>
                <span>{client.email || 'Електронну пошту не вказано'}</span>
                <span>
                  {visits} {visitLabel(visits)}
                </span>
              </div>
              <div className={styles.clientDevices}>
                <div className={styles.sectionTitle}>
                  <strong>Зареєстрована техніка</strong>
                  <span>{clientDevices.length}</span>
                </div>
                {clientDevices.map((device) => (
                  <div className={styles.deviceCard} key={device.id}>
                    <div className={styles.deviceCardIcon}>
                      <Icon name="package" size={16} />
                    </div>
                    <div>
                      <strong>
                        {device.device_type} · {device.brand} {device.model}
                      </strong>
                      <small className={styles.mono}>S/N {device.serial_number}</small>
                      <small>Стан: {device.external_condition || 'не вказано'}</small>
                    </div>
                    <div className={styles.deviceActions}>
                      <button type="button" onClick={() => onEditDevice(device)}>
                        Змінити
                      </button>
                      <button type="button" onClick={() => onDeleteDevice(device)}>
                        Видалити
                      </button>
                    </div>
                  </div>
                ))}
                {!clientDevices.length && (
                  <p className={styles.mutedEmpty}>Пристрої не зареєстровані.</p>
                )}
              </div>
              <Button className={styles.addDeviceButton} onClick={() => onAddDevice(client.id)}>
                <Icon name="plus" size={15} />
                Прив’язати пристрій
              </Button>
            </article>
          );
        })}
        {!filtered.length && <EmptyState text="Клієнтів не знайдено." />}
      </div>
    </>
  );
}

function PartsPage({
  parts,
  query,
  setQuery,
  onAdd,
  onEdit,
  onDelete,
  onRestock,
  canManageWarehouse,
}) {
  const filtered = parts.filter((part) =>
    `${part.sku} ${part.name} ${part.category}`.toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <>
      <PageHeading
        title="Склад запчастин"
        description="Облік комплектуючих, цін і складських залишків."
        action={
          canManageWarehouse && (
            <Button variant="primary" onClick={onAdd}>
              <Icon name="plus" size={16} />
              Нова позиція
            </Button>
          )
        }
      />
      <div className={styles.pageTools}>
        <div className={styles.searchBox}>
          <Icon name="search" size={17} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Пошук за артикулом, назвою або категорією..."
          />
        </div>
        <span className={styles.resultCount}>{filtered.length} позицій</span>
      </div>
      <section className={styles.panel}>
        <div className={styles.tableScroll}>
          <table className={`${styles.dataTable} ${styles.stockTable}`}>
            <thead>
              <tr>
                <th>Артикул / SKU</th>
                <th>Назва</th>
                <th>Категорія</th>
                <th className={styles.alignRight}>Закупівельна</th>
                <th className={styles.alignRight}>Роздрібна</th>
                <th>Залишок</th>
                <th>{canManageWarehouse ? 'Керування залишком' : 'Дії'}</th>
                {canManageWarehouse && <th>Редагування</th>}
              </tr>
            </thead>
            <tbody>
              {filtered.map((part) => (
                <tr key={part.id} className={Number(part.stock_qty) < 3 ? styles.lowStockRow : ''}>
                  <td>
                    <span className={styles.mono}>{part.sku}</span>
                  </td>
                  <td>
                    <strong>{part.name}</strong>
                  </td>
                  <td>{part.category}</td>
                  <td className={`${styles.alignRight} ${styles.numeric}`}>
                    {money(part.purchase_price)}
                  </td>
                  <td className={`${styles.alignRight} ${styles.numeric}`}>
                    {money(part.retail_price)}
                  </td>
                  <td>
                    <span
                      className={`${styles.stockBadge} ${Number(part.stock_qty) < 3 ? styles.stockLow : ''}`}>
                      {part.stock_qty} шт.
                    </span>
                  </td>
                  <td>
                    {canManageWarehouse ? (
                      <div className={styles.restockButtons}>
                        <Button onClick={() => onRestock(part, 1)}>+1</Button>
                        <Button onClick={() => onRestock(part, 5)}>+5</Button>
                      </div>
                    ) : (
                      <span className={styles.readOnlyLabel}>Перегляд</span>
                    )}
                  </td>
                  {canManageWarehouse && (
                    <td>
                      <div className={styles.restockButtons}>
                        <Button onClick={() => onEdit(part)}>Змінити</Button>
                        <Button variant="danger" onClick={() => onDelete(part)}>
                          Видалити
                        </Button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
              {!filtered.length && (
                <tr>
                  <td colSpan={canManageWarehouse ? 8 : 7}>
                    <EmptyState text="Позицій не знайдено." />
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}

function MastersPage({
  masters,
  orders,
  analytics = [],
  canManageMasters,
  onAdd,
  onEdit,
  onDelete,
}) {
  const rows = masters
    .map((master) => {
      const masterOrders = orders.filter((order) => Number(order.master_id) === Number(master.id));
      const active = masterOrders.filter(
        (order) => !['Готово', 'Видано', 'Скасовано'].includes(order.status),
      ).length;
      const completed = masterOrders.filter((order) => ['Готово', 'Видано'].includes(order.status));
      const metrics =
        analytics.find((row) => Number(row.master_id ?? row.id) === Number(master.id)) ||
        analytics.find(
          (row) => row.full_name === master.full_name || row.master_name === master.full_name,
        );
      return {
        ...master,
        active: Number(
          metrics?.active_orders ?? metrics?.active_count ?? metrics?.orders_in_progress ?? active,
        ),
        completed: Number(
          metrics?.completed_repairs ??
            metrics?.completed_orders ??
            metrics?.completed_count ??
            completed.length,
        ),
        revenue: Number(
          metrics?.total_revenue ??
            metrics?.revenue ??
            metrics?.revenue_sum ??
            completed.reduce((sum, order) => sum + order.total, 0),
        ),
      };
    })
    .sort((a, b) => b.revenue - a.revenue);
  return (
    <>
      <PageHeading
        title="Майстри та рейтинг"
        description="Завантаженість команди, завершені ремонти та виручка."
        action={
          canManageMasters && (
            <Button variant="primary" onClick={onAdd}>
              <Icon name="plus" size={16} />
              Додати майстра
            </Button>
          )
        }
      />
      <div className={styles.masterSummary}>
        <div>
          <span>Майстрів у команді</span>
          <strong>{masters.length}</strong>
        </div>
        <div>
          <span>Активних замовлень</span>
          <strong>{rows.reduce((sum, master) => sum + master.active, 0)}</strong>
        </div>
        <div>
          <span>Завершених ремонтів</span>
          <strong>{rows.reduce((sum, master) => sum + master.completed, 0)}</strong>
        </div>
        <div>
          <span>Виручка команди</span>
          <strong>{money(rows.reduce((sum, master) => sum + master.revenue, 0))}</strong>
        </div>
      </div>
      <section className={styles.panel}>
        <div className={styles.sectionPanelHeading}>
          <div>
            <h2>Ефективність майстрів</h2>
            <p>Підсумки на основі замовлень за весь період.</p>
          </div>
          <span className={styles.dataSource}>
            <i />
            Аналітичні дані
          </span>
        </div>
        <div className={styles.tableScroll}>
          <table className={styles.dataTable}>
            <thead>
              <tr>
                <th>Майстер</th>
                <th>Спеціалізація</th>
                <th className={styles.alignRight}>Ставка / год</th>
                <th className={styles.alignRight}>Активні замовлення</th>
                <th className={styles.alignRight}>Завершені ремонти</th>
                <th className={styles.alignRight}>Виручка</th>
                {canManageMasters && <th>Керування</th>}
              </tr>
            </thead>
            <tbody>
              {rows.map((master, index) => (
                <tr key={master.id}>
                  <td>
                    <div className={styles.masterName}>
                      <span className={styles.rank}>{String(index + 1).padStart(2, '0')}</span>
                      <div>
                        <strong>{master.full_name}</strong>
                        <small>{master.phone || 'Майстер'}</small>
                      </div>
                    </div>
                  </td>
                  <td>{master.specialization}</td>
                  <td className={`${styles.alignRight} ${styles.numeric}`}>
                    {money(master.hourly_rate)}
                  </td>
                  <td className={`${styles.alignRight} ${styles.numeric}`}>
                    <span className={master.active ? styles.activeCount : ''}>{master.active}</span>
                  </td>
                  <td className={`${styles.alignRight} ${styles.numeric}`}>{master.completed}</td>
                  <td className={`${styles.alignRight} ${styles.numeric}`}>
                    <strong>{money(master.revenue)}</strong>
                  </td>
                  {canManageMasters && (
                    <td>
                      <div className={styles.restockButtons}>
                        <Button onClick={() => onEdit(master)}>Змінити</Button>
                        <Button variant="danger" onClick={() => onDelete(master)}>
                          Видалити
                        </Button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}

function EmptyState({ text }) {
  return (
    <div className={styles.emptyState}>
      <span>
        <Icon name="search" size={20} />
      </span>
      <strong>{text}</strong>
    </div>
  );
}

function OrderEditorModal({
  order,
  history,
  role,
  parts,
  onClose,
  onLoadHistory,
  onStatus,
  onSaveOrder,
  onAddPart,
  onRemovePart,
  onDelete,
  onComplete,
  onPrint,
}) {
  const [tab, setTab] = useState('details');
  const canEdit = role === 'Адміністратор' || role === 'Майстер';
  return (
    <Modal title={`Замовлення ${order.order_number}`} onClose={onClose} wide>
      <div className={styles.orderModalToolbar}>
        <div className={styles.orderTabs}>
          <button
            type="button"
            className={tab === 'details' ? styles.orderTabActive : ''}
            onClick={() => setTab('details')}>
            Деталі та запчастини
          </button>
          <button
            type="button"
            className={tab === 'history' ? styles.orderTabActive : ''}
            onClick={() => {
              setTab('history');
              onLoadHistory();
            }}>
            Історія статусів
          </button>
        </div>
        <div className={styles.orderModalActions}>
          <Button onClick={onPrint}>
            <Icon name="printer" size={15} />
            Друк акту
          </Button>
          {canEdit && !['Готово', 'Видано', 'Скасовано'].includes(order.status) && (
            <Button variant="primary" onClick={() => onComplete(order)}>
              Завершити ремонт
            </Button>
          )}
        </div>
      </div>
      {tab === 'details' ? (
        <div className={styles.orderEditorContent}>
          <OrderInspector
            order={order}
            parts={parts}
            role={role}
            onStatus={onStatus}
            onSaveOrder={onSaveOrder}
            onAddPart={onAddPart}
            onRemovePart={onRemovePart}
            onDelete={onDelete}
            onPrint={onPrint}
          />
        </div>
      ) : (
        <div className={styles.historyPanel}>
          {history.length ? (
            <table className={styles.dataTable}>
              <thead>
                <tr>
                  <th>Попередній статус</th>
                  <th>Новий статус</th>
                  <th>Змінено роллю</th>
                  <th>Дата та час</th>
                </tr>
              </thead>
              <tbody>
                {history.map((entry) => (
                  <tr key={entry.id}>
                    <td>{entry.old_status || 'Створено'}</td>
                    <td>
                      <StatusBadge status={entry.new_status} />
                    </td>
                    <td>{entry.changed_by_role}</td>
                    <td className={styles.numeric}>{entry.changed_at}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <EmptyState text="Історія змін ще не містить записів." />
          )}
        </div>
      )}
    </Modal>
  );
}

function SettingsPage({ settings, onCreateBackup, onRestore, onUpdateConnection }) {
  return (
    <>
      <PageHeading
        title="Налаштування та БД"
        description="Підключення до SQLite, резервне копіювання та відновлення."
      />
      <div className={styles.settingsGrid}>
        <section className={styles.settingsCard}>
          <div className={styles.settingsCardHeading}>
            <div>
              <span className={styles.eyebrow}>ПОТОЧНЕ ПІДКЛЮЧЕННЯ</span>
              <h2>База даних SQLite</h2>
            </div>
            <span className={styles.settingsHealthy}>Підключено</span>
          </div>
          <p>Файл, що використовується сервером PandaH4ck_repairСenter.</p>
          <div className={styles.databasePath}>{settings.database_path}</div>
          <div className={styles.settingsActions}>
            <Button variant="primary" onClick={onUpdateConnection}>
              Змінити підключення
            </Button>
            <Button onClick={onCreateBackup}>Створити резервну копію</Button>
          </div>
        </section>
        <section className={styles.settingsCard}>
          <div className={styles.settingsCardHeading}>
            <div>
              <span className={styles.eyebrow}>АРХІВ БАЗИ ДАНИХ</span>
              <h2>Резервні копії</h2>
            </div>
            <span className={styles.settingsCount}>{settings.backups.length}</span>
          </div>
          <p>Копії зберігаються у папці `backend/backups`.</p>
          {settings.backups.length ? (
            <div className={styles.backupList}>
              {settings.backups.map((backup) => (
                <div className={styles.backupItem} key={backup.file_name}>
                  <div>
                    <strong className={styles.mono}>{backup.file_name}</strong>
                    <small>
                      {new Date(backup.created_at).toLocaleString('uk-UA')} ·{' '}
                      {formatMoney(backup.size_bytes)} байт
                    </small>
                  </div>
                  <Button onClick={() => onRestore(backup.file_name)}>Відновити</Button>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState text="Резервних копій ще не створено." />
          )}
        </section>
      </div>
    </>
  );
}

function ConnectionModal({ currentPath, onClose, onSubmit }) {
  const submit = (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    onSubmit(String(form.get('database_path') || '').trim());
  };
  return (
    <Modal title="Змінити підключення до SQLite" onClose={onClose}>
      <form className={styles.modalBody} onSubmit={submit}>
        <div className={styles.inlineNotice}>
          Укажіть повний шлях до наявної бази даних SQLite (.sqlite або .db). Для нового підключення
          сервер створить та заповнить базу автоматично.
        </div>
        <Field label="Шлях до файлу бази даних">
          <input name="database_path" required defaultValue={currentPath} />
        </Field>
        <div className={styles.modalFooter}>
          <Button onClick={onClose}>Скасувати</Button>
          <Button variant="primary" type="submit">
            Перевірити та зберегти
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function ConfirmDeleteModal({ title, name, onClose, onConfirm }) {
  return (
    <Modal title={`Видалити ${title}?`} onClose={onClose}>
      <div className={styles.confirmBody}>
        <p>
          <strong>{name}</strong> буде видалено. Якщо запис використовується в інших даних, база
          збереже зв’язки та повідомить про це.
        </p>
        <div className={styles.modalFooter}>
          <Button onClick={onClose}>Залишити</Button>
          <Button variant="danger" onClick={onConfirm}>
            <Icon name="trash" size={15} />
            Видалити
          </Button>
        </div>
      </div>
    </Modal>
  );
}

function NewOrderModal({
  clients,
  devices,
  masters,
  categories,
  onClose,
  onOpenMasters,
  onSubmit,
}) {
  const [clientMode, setClientMode] = useState(clients.length ? 'existing' : 'new');
  const [deviceMode, setDeviceMode] = useState(clients.length ? 'existing' : 'new');
  const [clientId, setClientId] = useState(String(clients[0]?.id || ''));
  const [form, setForm] = useState({
    clientName: '',
    clientPhone: '',
    clientEmail: '',
    discount: '0',
    deviceId: '',
    deviceType: 'Ноутбук',
    brand: '',
    model: '',
    serialNumber: '',
    condition: '',
    masterId: String(masters[0]?.id || ''),
    problem: '',
  });
  const clientDevices = devices.filter((device) => Number(device.client_id) === Number(clientId));
  useEffect(() => {
    if (
      clientDevices.length &&
      !clientDevices.some((device) => String(device.id) === form.deviceId)
    )
      setForm((current) => ({
        ...current,
        deviceId: String(clientDevices[0].id),
      }));
  }, [clientId, clientDevices, form.deviceId]);
  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));
  const submit = (event) => {
    event.preventDefault();
    onSubmit({
      ...form,
      clientMode,
      deviceMode: clientMode === 'new' || !clientDevices.length ? 'new' : deviceMode,
      clientId,
      deviceId: form.deviceId,
    });
  };
  return (
    <Modal title="Нове замовлення" onClose={onClose} wide>
      <form className={styles.modalBody} onSubmit={submit}>
        <div className={styles.formSection}>
          <div className={styles.formSectionTitle}>
            <span>01</span>
            <div>
              <strong>Замовник</strong>
              <small>Виберіть клієнта або зареєструйте нового</small>
            </div>
          </div>
          <div className={styles.segmented}>
            {clients.length > 0 && (
              <button
                type="button"
                className={clientMode === 'existing' ? styles.segmentActive : ''}
                onClick={() => setClientMode('existing')}>
                Існуючий клієнт
              </button>
            )}
            <button
              type="button"
              className={clientMode === 'new' ? styles.segmentActive : ''}
              onClick={() => {
                setClientMode('new');
                setDeviceMode('new');
              }}>
              Новий клієнт
            </button>
          </div>
          {clientMode === 'existing' ? (
            <Field label="Клієнт">
              <select
                required
                value={clientId}
                onChange={(event) => {
                  setClientId(event.target.value);
                  setForm((current) => ({ ...current, deviceId: '' }));
                }}>
                {clients.map((client) => (
                  <option key={client.id} value={client.id}>
                    {client.full_name} · {client.phone}
                  </option>
                ))}
              </select>
            </Field>
          ) : (
            <div className={styles.formGrid}>
              <Field label="ПІБ клієнта">
                <input
                  required
                  value={form.clientName}
                  onChange={set('clientName')}
                  placeholder="Прізвище, ім’я та по батькові"
                />
              </Field>
              <Field label="Телефон">
                <input
                  required
                  value={form.clientPhone}
                  onChange={set('clientPhone')}
                  placeholder="+38 (___) ___-__-__"
                />
              </Field>
              <Field label="Електронна пошта">
                <input
                  type="email"
                  value={form.clientEmail}
                  onChange={set('clientEmail')}
                  placeholder="name@example.com"
                />
              </Field>
              <Field label="Персональна знижка, %">
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={form.discount}
                  onChange={set('discount')}
                />
              </Field>
            </div>
          )}
        </div>
        <div className={styles.formSection}>
          <div className={styles.formSectionTitle}>
            <span>02</span>
            <div>
              <strong>Пристрій</strong>
              <small>Оберіть зареєстровану техніку або додайте нову</small>
            </div>
          </div>
          {clientMode === 'existing' && (
            <div className={styles.segmented}>
              <button
                type="button"
                className={deviceMode === 'existing' ? styles.segmentActive : ''}
                onClick={() => setDeviceMode('existing')}>
                Зареєстрований пристрій
              </button>
              <button
                type="button"
                className={deviceMode === 'new' ? styles.segmentActive : ''}
                onClick={() => setDeviceMode('new')}>
                Новий пристрій
              </button>
            </div>
          )}
          {deviceMode === 'existing' && clientDevices.length ? (
            <Field label="Техніка клієнта">
              <select required value={form.deviceId} onChange={set('deviceId')}>
                {clientDevices.map((device) => (
                  <option key={device.id} value={device.id}>
                    {device.device_type} · {device.brand} {device.model} · S/N{' '}
                    {device.serial_number}
                  </option>
                ))}
              </select>
            </Field>
          ) : (
            <div className={styles.formGrid}>
              <Field label="Тип пристрою">
                <select required value={form.deviceType} onChange={set('deviceType')}>
                  {categories.map((category) => (
                    <option key={category.id} value={category.category_name}>
                      {category.category_name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Бренд">
                <input
                  required
                  value={form.brand}
                  onChange={set('brand')}
                  placeholder="Наприклад, Lenovo"
                />
              </Field>
              <Field label="Модель">
                <input required value={form.model} onChange={set('model')} />
              </Field>
              <Field label="Серійний номер (S/N)">
                <input
                  className={styles.mono}
                  value={form.serialNumber}
                  onChange={set('serialNumber')}
                />
              </Field>
              <Field label="Зовнішній стан">
                <input
                  value={form.condition}
                  onChange={set('condition')}
                  placeholder="Подряпини, сколи..."
                />
              </Field>
            </div>
          )}
          {deviceMode === 'existing' && !clientDevices.length && (
            <div className={styles.inlineNotice}>
              У клієнта ще немає зареєстрованих пристроїв — заповніть форму нового пристрою нижче.
            </div>
          )}
        </div>
        <div className={styles.formSection}>
          <div className={styles.formSectionTitle}>
            <span>03</span>
            <div>
              <strong>Приймання в ремонт</strong>
              <small>Опишіть несправність і призначте майстра</small>
            </div>
          </div>
          <div className={styles.formGrid}>
            {masters.length ? (
              <Field label="Майстер">
                <select required value={form.masterId} onChange={set('masterId')}>
                  {masters.map((master) => (
                    <option key={master.id} value={master.id}>
                      {master.full_name}
                    </option>
                  ))}
                </select>
              </Field>
            ) : (
              <div className={`${styles.inlineNotice} ${styles.fullWidth}`}>
                Спочатку додайте майстра в розділі «Звіти та майстри».
                <Button onClick={onOpenMasters}>Перейти до майстрів</Button>
              </div>
            )}
            <Field label="Заявлена несправність" className={styles.fullWidth}>
              <textarea
                required
                rows="3"
                value={form.problem}
                onChange={set('problem')}
                placeholder="Опишіть проблему зі слів клієнта..."
              />
            </Field>
          </div>
        </div>
        <div className={styles.modalFooter}>
          <Button onClick={onClose}>Скасувати</Button>
          <Button variant="primary" type="submit" disabled={!masters.length}>
            <Icon name="plus" size={16} />
            Створити замовлення
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function NewClientModal({ client, onClose, onSubmit }) {
  const submit = (event) => {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    onSubmit(values);
  };
  return (
    <Modal title={client ? 'Редагувати клієнта' : 'Додати клієнта'} onClose={onClose}>
      <form className={styles.modalBody} onSubmit={submit}>
        <div className={styles.formGrid}>
          <Field label="ПІБ клієнта" className={styles.fullWidth}>
            <input
              name="full_name"
              required
              defaultValue={client?.full_name || ''}
              placeholder="Прізвище, ім’я та по батькові"
            />
          </Field>
          <Field label="Телефон">
            <input
              name="phone"
              required
              defaultValue={client?.phone || ''}
              placeholder="+38 (___) ___-__-__"
            />
          </Field>
          <Field label="Електронна пошта">
            <input
              name="email"
              type="email"
              defaultValue={client?.email || ''}
              placeholder="name@example.com"
            />
          </Field>
          <Field label="Персональна знижка, %">
            <input
              name="discount_percent"
              type="number"
              min="0"
              max="50"
              defaultValue={client?.discount_percent ?? 0}
            />
          </Field>
        </div>
        <div className={styles.modalFooter}>
          <Button onClick={onClose}>Скасувати</Button>
          <Button variant="primary" type="submit">
            {client ? 'Зберегти зміни' : 'Зберегти клієнта'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function NewDeviceModal({ clients, clientId, device, onClose, onSubmit }) {
  const submit = (event) => {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    onSubmit({ ...values, client_id: Number(values.client_id) });
  };
  return (
    <Modal title={device ? 'Редагувати пристрій' : 'Прив’язати пристрій'} onClose={onClose}>
      <form className={styles.modalBody} onSubmit={submit}>
        <div className={styles.formGrid}>
          <Field label="Власник" className={styles.fullWidth}>
            <select name="client_id" defaultValue={device?.client_id ?? clientId}>
              {clients.map((client) => (
                <option value={client.id} key={client.id}>
                  {client.full_name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Тип пристрою">
            <select name="device_type" defaultValue={device?.device_type || 'Ноутбук'}>
              <option>Ноутбук</option>
              <option>Системний блок</option>
              <option>Монітор</option>
              <option>Моноблок</option>
              <option>Відеокарта</option>
              <option>Інше</option>
            </select>
          </Field>
          <Field label="Бренд">
            <input name="brand" required defaultValue={device?.brand || ''} />
          </Field>
          <Field label="Модель">
            <input name="model" required defaultValue={device?.model || ''} />
          </Field>
          <Field label="Серійний номер (S/N)">
            <input
              name="serial_number"
              required
              className={styles.mono}
              defaultValue={device?.serial_number || ''}
            />
          </Field>
          <Field label="Зовнішній стан" className={styles.fullWidth}>
            <input name="external_condition" defaultValue={device?.external_condition || ''} />
          </Field>
        </div>
        <div className={styles.modalFooter}>
          <Button onClick={onClose}>Скасувати</Button>
          <Button variant="primary" type="submit">
            {device ? 'Зберегти зміни' : 'Зберегти пристрій'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function NewPartModal({ part, onClose, onSubmit }) {
  const submit = (event) => {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    onSubmit(values);
  };
  return (
    <Modal title={part ? 'Редагувати позицію складу' : 'Нова позиція на складі'} onClose={onClose}>
      <form className={styles.modalBody} onSubmit={submit}>
        <div className={styles.formGrid}>
          <Field label="Артикул / SKU">
            <input name="sku" required className={styles.mono} defaultValue={part?.sku || ''} />
          </Field>
          <Field label="Категорія">
            <input
              name="category"
              required
              defaultValue={part?.category || ''}
              placeholder="Наприклад, Охолодження"
            />
          </Field>
          <Field label="Назва" className={styles.fullWidth}>
            <input name="name" required defaultValue={part?.name || ''} />
          </Field>
          <Field label="Закупівельна ціна, грн">
            <input
              name="purchase_price"
              type="number"
              min="0"
              required
              defaultValue={part?.purchase_price ?? ''}
            />
          </Field>
          <Field label="Роздрібна ціна, грн">
            <input
              name="retail_price"
              type="number"
              min="0"
              required
              defaultValue={part?.retail_price ?? ''}
            />
          </Field>
          <Field label="Початковий залишок, шт.">
            <input
              name="stock_qty"
              type="number"
              min="0"
              required
              defaultValue={part?.stock_qty ?? 0}
              disabled={Boolean(part)}
            />
          </Field>
        </div>
        <div className={styles.modalFooter}>
          <Button onClick={onClose}>Скасувати</Button>
          <Button variant="primary" type="submit">
            {part ? 'Зберегти зміни' : 'Додати на склад'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function MasterModal({ master, onClose, onSubmit }) {
  const submit = (event) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    onSubmit({
      full_name: formData.get('full_name'),
      specialization: formData.get('specialization'),
      phone: formData.get('phone'),
      hourly_rate: formData.get('hourly_rate'),
      is_active: formData.get('is_active') === 'on',
    });
  };
  return (
    <Modal title={master ? 'Редагувати дані майстра' : 'Новий майстер'} onClose={onClose}>
      <form className={styles.modalBody} onSubmit={submit}>
        <div className={styles.formGrid}>
          <Field label="ПІБ майстра" className={styles.fullWidth}>
            <input name="full_name" required defaultValue={master?.full_name || ''} />
          </Field>
          <Field label="Спеціалізація">
            <input name="specialization" required defaultValue={master?.specialization || ''} />
          </Field>
          <Field label="Телефон">
            <input name="phone" type="tel" required defaultValue={master?.phone || ''} />
          </Field>
          <Field label="Погодинна ставка, грн">
            <input
              name="hourly_rate"
              type="number"
              min="1"
              step="0.01"
              required
              defaultValue={master?.hourly_rate ?? ''}
            />
          </Field>
          <Field label="Статус роботи">
            <select name="is_active" defaultValue={master?.is_active === 0 ? 'off' : 'on'}>
              <option value="on">Активний</option>
              <option value="off">Неактивний</option>
            </select>
          </Field>
        </div>
        <div className={styles.modalFooter}>
          <Button onClick={onClose}>Скасувати</Button>
          <Button variant="primary" type="submit">
            {master ? 'Зберегти зміни' : 'Додати майстра'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function PrintPreview({ order, onClose }) {
  if (!order) return null;
  return (
    <div className={styles.printOverlay}>
      <div className={`${styles.printToolbar} no-print`}>
        <strong>Попередній перегляд друку · {order.order_number}</strong>
        <div>
          <Button variant="primary" onClick={() => window.print()}>
            <Icon name="printer" size={15} />
            Друкувати
          </Button>
          <Button onClick={onClose}>Закрити</Button>
        </div>
      </div>
      <article id="printable-act-sheet" className={styles.actSheet}>
        <header className={styles.actHeader}>
          <div>
            <strong>Майстерня з ремонту комп’ютерної техніки</strong>
            <b>PandaH4ck_repairСenter</b>
            <span>м. Київ, вул. Політехнічна, 14 · Тел.: +38 (044) 555-01-99</span>
          </div>
          <div className={styles.actOrder}>
            <strong>{order.order_number}</strong>
            <span>Прийнято: {order.created_at}</span>
            {order.completed_at && <span>Видано: {order.completed_at}</span>}
          </div>
        </header>
        <h1>
          АКТ ПРИЙМАННЯ-ПЕРЕДАЧІ ВИКОНАНИХ РОБІТ ТА ВИКОРИСТАНИХ ЗАПЧАСТИН № {order.order_number}
        </h1>
        <div className={styles.actParties}>
          <section>
            <b>ЗАМОВНИК</b>
            <span>{order.client?.full_name}</span>
            <span>{order.client?.phone}</span>
            <span>Персональна знижка: {order.discountPercent}%</span>
          </section>
          <section>
            <b>ОБ’ЄКТ РЕМОНТУ</b>
            <span>
              {order.device?.device_type} {order.device?.brand} {order.device?.model}
            </span>
            <span>S/N: {order.device?.serial_number}</span>
            <span>Зовнішній стан: {order.device?.external_condition}</span>
          </section>
        </div>
        <div className={styles.actDescription}>
          <p>
            <b>Заявлена несправність:</b> {order.problem_description}
          </p>
          <p>
            <b>Висновок діагностики та виконані роботи:</b>{' '}
            {order.diagnosis || 'Діагностика та ремонт згідно з технічним регламентом.'}
          </p>
        </div>
        <table className={styles.actTable}>
          <thead>
            <tr>
              <th>№</th>
              <th>Найменування робіт / комплектуючих</th>
              <th>Артикул</th>
              <th>К-сть</th>
              <th>Ціна, грн</th>
              <th>Сума, грн</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>1</td>
              <td>Роботи майстра з діагностики та ремонту ({order.master?.full_name})</td>
              <td>SRV-WORK</td>
              <td>1</td>
              <td>{formatMoney(order.work_cost)}</td>
              <td>{formatMoney(order.work_cost)}</td>
            </tr>
            {order.items.map((item, index) => (
              <tr key={item.id}>
                <td>{index + 2}</td>
                <td>{item.part.name}</td>
                <td>{item.part.sku}</td>
                <td>{item.quantity}</td>
                <td>{formatMoney(item.unit_price)}</td>
                <td>{formatMoney(item.subtotal)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className={styles.actTotals}>
          <div>
            <span>Вартість без знижки:</span>
            <b>{money(order.rawTotal)}</b>
          </div>
          <div>
            <span>Знижка клієнта ({order.discountPercent}%):</span>
            <b>−{money(order.discountAmount)}</b>
          </div>
          <div className={styles.actGrand}>
            <strong>ВСЬОГО ДО СПЛАТИ:</strong>
            <strong>{money(order.total)}</strong>
          </div>
        </div>
        <p className={styles.actWarranty}>
          Гарантія на виконані роботи та встановлені комплектуючі становить 3 (три) місяці з дати
          підписання цього Акта. Замовник претензій до обсягу, якості робіт та зовнішнього вигляду
          техніки не має.
        </p>
        <div className={styles.signatures}>
          <div>
            <b>Виконавець (майстер):</b>
            <span>{order.master?.full_name}</span>
            <small>(підпис, ПІБ)</small>
          </div>
          <div>
            <b>Замовник (техніку отримав):</b>
            <span>{order.client?.full_name}</span>
            <small>(підпис, ПІБ)</small>
          </div>
        </div>
      </article>
    </div>
  );
}

export default App;
