export const STATUSES = [
  'Прийнято',
  'Діагностика',
  'Очікує запчастини',
  'В роботі',
  'Готово',
  'Видано',
  'Скасовано',
];

export const STATUS_STYLE = {
  Прийнято: 'neutral',
  Діагностика: 'violet',
  'Очікує запчастини': 'amber',
  'В роботі': 'blue',
  Готово: 'green',
  Видано: 'teal',
  Скасовано: 'red',
};

export const EMPTY_DATA = {
  clients: [],
  masters: [],
  devices: [],
  parts: [],
  orders: [],
  order_parts: [],
  categories: [],
  roles: [],
};

export function normalizeData(payload) {
  const data = payload?.data ?? payload;
  return {
    ...EMPTY_DATA,
    ...data,
    order_parts: data?.order_parts ?? data?.orderParts ?? [],
  };
}

export function formatMoney(value) {
  return Number(value || 0).toLocaleString('uk-UA', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}
