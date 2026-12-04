import cors from 'cors';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  backupDirectory,
  getDatabase,
  getDatabaseFile,
  initializeDatabase,
  openDatabase,
  restoreDatabase,
  saveDatabaseSettings,
  switchDatabase,
} from './database.js';
import {
  addPartToOrderProcedure,
  completeOrderProcedure,
  createOrderProcedure,
  deleteOrderPart,
  restockPartsProcedure,
} from './workshop-service.js';

const currentDirectory = path.dirname(fileURLToPath(import.meta.url));
const ROLES = ['Адміністратор', 'Майстер', 'Приймальник'];
const roleAccess = {
  administrator: ['Адміністратор'],
  workshop: ['Адміністратор', 'Майстер'],
  orders: ROLES,
  reception: ['Адміністратор', 'Приймальник'],
  clients: ['Адміністратор', 'Приймальник'],
};

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function requireRole(...allowedRoles) {
  return (request, response, next) => {
    let role = request.get('X-User-Role');
    try {
      role = decodeURIComponent(role || '');
    } catch {
      return next(new HttpError(403, 'Укажіть дійсну роль у заголовку X-User-Role.'));
    }
    if (!role || !ROLES.includes(role)) {
      return next(new HttpError(403, 'Укажіть дійсну роль у заголовку X-User-Role.'));
    }
    if (!allowedRoles.includes(role)) {
      return next(new HttpError(403, `Ролі «${role}» заборонено виконувати цю дію.`));
    }
    request.userRole = role;
    return next();
  };
}

function route(allowedRoles, handler) {
  const roles = Array.isArray(allowedRoles) ? allowedRoles : roleAccess[allowedRoles];
  return [
    requireRole(...roles),
    (request, response, next) => {
      try {
        const result = handler(request, response);
        if (result && typeof result.then === 'function') result.catch(next);
      } catch (error) {
        next(error);
      }
    },
  ];
}

function requiredText(value, label) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new HttpError(400, `Поле «${label}» є обов’язковим.`);
  }
  return value.trim();
}

function validateId(value, label = 'Ідентифікатор') {
  const id = Number(value);
  if (!Number.isInteger(id) || id < 1)
    throw new HttpError(400, `Поле «${label}» має бути додатним цілим числом.`);
  return id;
}

function sqlConstraintMessage(error) {
  const message = String(error.message || '');
  if (message.includes('Недостатньо запчастин на складі')) return message;
  if (message.includes('UNIQUE constraint failed'))
    return 'Такий унікальний запис уже існує. Перевірте номер телефону, серійний номер або артикул.';
  if (message.includes('FOREIGN KEY constraint failed'))
    return 'Запис не можна видалити або змінити, поки на нього посилаються інші дані.';
  if (message.includes('CHECK constraint failed'))
    return 'Перевірте введені значення: одне з них не відповідає дозволеним обмеженням.';
  if (message.includes('NOT NULL constraint failed')) return 'Заповніть усі обов’язкові поля.';
  if (message.includes('Недостатньо')) return message;
  return 'Не вдалося зберегти дані. Перевірте правильність заповнення полів.';
}

function listBackups() {
  return fs
    .readdirSync(backupDirectory)
    .filter((name) => name.endsWith('.sqlite'))
    .map((name) => {
      const file = path.join(backupDirectory, name);
      const stats = fs.statSync(file);
      return { file_name: name, size_bytes: stats.size, created_at: stats.mtime.toISOString() };
    })
    .sort((left, right) => right.created_at.localeCompare(left.created_at));
}

function readInitData() {
  const database = getDatabase();
  const clients = database.prepare('SELECT * FROM Clients ORDER BY full_name').all();
  const masters = database.prepare('SELECT * FROM Masters ORDER BY full_name').all();
  const devices = database
    .prepare(
      `
    SELECT d.*, dc.category_name AS device_type, dc.warranty_months
    FROM Devices AS d
    JOIN DeviceCategories AS dc ON dc.id = d.category_id
    ORDER BY d.id
  `,
    )
    .all();
  const orders = database
    .prepare('SELECT * FROM v_orders_full ORDER BY created_at DESC, id DESC')
    .all();
  const parts = database.prepare('SELECT * FROM Parts ORDER BY name').all();
  return {
    clients,
    masters,
    devices,
    parts,
    orders,
    order_parts: database.prepare('SELECT * FROM OrderParts ORDER BY id').all(),
    categories: database.prepare('SELECT * FROM DeviceCategories ORDER BY category_name').all(),
    roles: database
      .prepare('SELECT id, role_code, role_name, description FROM Roles ORDER BY id')
      .all(),
  };
}

function mapDeviceInput(database, input, defaults = {}) {
  const categoryId = input.category_id ?? defaults.category_id;
  const categoryName = input.category_name ?? input.device_type;
  let category = categoryId
    ? database
        .prepare('SELECT id FROM DeviceCategories WHERE id = ?')
        .get(validateId(categoryId, 'Категорія'))
    : null;
  if (!category && categoryName) {
    category = database
      .prepare('SELECT id FROM DeviceCategories WHERE category_name = ?')
      .get(String(categoryName));
  }
  if (!category) throw new HttpError(400, 'Оберіть наявну категорію техніки.');
  return {
    client_id: validateId(input.client_id ?? defaults.client_id, 'Клієнт'),
    category_id: category.id,
    brand: requiredText(input.brand ?? defaults.brand, 'Бренд'),
    model: requiredText(input.model ?? defaults.model, 'Модель'),
    serial_number: requiredText(input.serial_number ?? defaults.serial_number, 'Серійний номер'),
    external_condition: String(input.external_condition ?? defaults.external_condition ?? ''),
  };
}

function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(cors());
  app.use(express.json({ limit: '100kb' }));

  app.get(
    '/api/init',
    ...route('orders', (_request, response) => {
      response.json(readInitData());
    }),
  );

  app.get(
    '/api/orders',
    ...route('orders', (_request, response) => {
      response.json(
        getDatabase()
          .prepare('SELECT * FROM v_orders_full ORDER BY created_at DESC, id DESC')
          .all(),
      );
    }),
  );

  app.post(
    '/api/orders',
    ...route(['Адміністратор', 'Приймальник', 'Майстер'], (request, response) => {
      if (request.body?.action === 'add_part') {
        if (!['Адміністратор', 'Майстер'].includes(request.userRole))
          throw new HttpError(
            403,
            'Додавати запчастини до замовлення можуть лише адміністратор або майстер.',
          );
        const result = addPartToOrderProcedure(request.body);
        return response.status(201).json(result);
      }
      if (!['Адміністратор', 'Приймальник'].includes(request.userRole))
        throw new HttpError(403, 'Створювати замовлення можуть адміністратор або приймальник.');
      const body = request.body || {};
      const created = createOrderProcedure({
        ...body,
        order_number: body.order_number
          ? requiredText(body.order_number, 'Номер замовлення')
          : undefined,
        problem_description: requiredText(body.problem_description, 'Опис несправності'),
        master_id: validateId(body.master_id, 'Майстер'),
        changed_by_role: request.userRole,
      });
      const database = getDatabase();
      response.status(201).json({
        order: database.prepare('SELECT * FROM v_orders_full WHERE id = ?').get(created.id),
        client: database.prepare('SELECT * FROM Clients WHERE id = ?').get(created.client_id),
        device: database
          .prepare(
            `
        SELECT d.*, dc.category_name AS device_type, dc.warranty_months
        FROM Devices AS d JOIN DeviceCategories AS dc ON dc.id = d.category_id
        WHERE d.id = ?
      `,
          )
          .get(created.device_id),
      });
    }),
  );

  app.put(
    '/api/orders',
    ...route('orders', (request, response) => {
      const body = request.body || {};
      const id = validateId(body.id);
      if (!['Адміністратор', 'Майстер'].includes(request.userRole))
        throw new HttpError(
          403,
          'Змінювати дані замовлення можуть лише адміністратор або майстер.',
        );
      const allowed = ['status', 'diagnosis', 'work_cost', 'master_id', 'problem_description'];
      const updates = allowed.filter((key) => Object.hasOwn(body, key));
      if (!updates.length) throw new HttpError(400, 'Не вказано поля для оновлення.');
      const values = {};
      for (const key of updates) {
        values[key] =
          key === 'master_id'
            ? validateId(body[key], 'Майстер')
            : key === 'diagnosis' || key === 'problem_description'
              ? String(body[key]).trim()
              : body[key];
      }
      if (
        Object.hasOwn(values, 'work_cost') &&
        (!Number.isFinite(Number(values.work_cost)) || Number(values.work_cost) < 0)
      ) {
        throw new HttpError(400, 'Вартість робіт не може бути від’ємною.');
      }
      if (
        Object.hasOwn(values, 'status') &&
        ![
          'Прийнято',
          'Діагностика',
          'Очікує запчастини',
          'В роботі',
          'Готово',
          'Видано',
          'Скасовано',
        ].includes(values.status)
      ) {
        throw new HttpError(400, 'Оберіть коректний статус замовлення.');
      }
      const update = getDatabase().transaction(() => {
        const current = getDatabase().prepare('SELECT * FROM RepairOrders WHERE id = ?').get(id);
        if (!current) throw new HttpError(404, 'Замовлення не знайдено.');
        const assignments = updates.map((key) => `${key} = @${key}`).join(', ');
        getDatabase()
          .prepare(`UPDATE RepairOrders SET ${assignments} WHERE id = @id`)
          .run({ ...values, id });
        if (Object.hasOwn(values, 'status') && values.status !== current.status) {
          getDatabase()
            .prepare(
              `
          UPDATE OrderStatusHistory SET changed_by_role = ?
          WHERE id = (SELECT MAX(id) FROM OrderStatusHistory WHERE order_id = ?)
        `,
            )
            .run(request.userRole, id);
        }
        return getDatabase().prepare('SELECT * FROM v_orders_full WHERE id = ?').get(id);
      });
      response.json(update());
    }),
  );

  app.patch(
    '/api/orders',
    ...route('orders', (request, response) => {
      if (!['Адміністратор', 'Майстер'].includes(request.userRole))
        throw new HttpError(
          403,
          'Змінювати дані замовлення можуть лише адміністратор або майстер.',
        );
      const body = request.body || {};
      if (!body.id) throw new HttpError(400, 'Не вказано номер замовлення.');
      const id = validateId(body.id);
      const current = getDatabase().prepare('SELECT * FROM RepairOrders WHERE id = ?').get(id);
      if (!current) throw new HttpError(404, 'Замовлення не знайдено.');
      const allowed = ['status', 'diagnosis', 'work_cost'];
      const updates = allowed.filter((key) => Object.hasOwn(body, key));
      if (!updates.length) throw new HttpError(400, 'Не вказано поля для оновлення.');
      const values = Object.fromEntries(
        updates.map((key) => [key, key === 'work_cost' ? Number(body[key]) : body[key]]),
      );
      if (
        Object.hasOwn(values, 'work_cost') &&
        (!Number.isFinite(values.work_cost) || values.work_cost < 0)
      )
        throw new HttpError(400, 'Вартість робіт не може бути від’ємною.');
      if (
        Object.hasOwn(values, 'status') &&
        ![
          'Прийнято',
          'Діагностика',
          'Очікує запчастини',
          'В роботі',
          'Готово',
          'Видано',
          'Скасовано',
        ].includes(values.status)
      ) {
        throw new HttpError(400, 'Оберіть коректний статус замовлення.');
      }
      const update = getDatabase().transaction(() => {
        const assignments = updates.map((key) => `${key} = @${key}`).join(', ');
        getDatabase()
          .prepare(`UPDATE RepairOrders SET ${assignments} WHERE id = @id`)
          .run({ ...values, id });
        if (Object.hasOwn(values, 'status') && values.status !== current.status) {
          getDatabase()
            .prepare(
              `
          UPDATE OrderStatusHistory SET changed_by_role = ?
          WHERE id = (SELECT MAX(id) FROM OrderStatusHistory WHERE order_id = ?)
        `,
            )
            .run(request.userRole, id);
        }
        return getDatabase().prepare('SELECT * FROM v_orders_full WHERE id = ?').get(id);
      });
      response.json(update());
    }),
  );

  app.delete(
    '/api/orders',
    ...route('orders', (request, response) => {
      const body = request.body || {};
      if (body.action === 'remove_part') {
        if (!['Адміністратор', 'Майстер'].includes(request.userRole))
          throw new HttpError(
            403,
            'Видаляти запчастини із замовлення можуть лише адміністратор або майстер.',
          );
        if (!deleteOrderPart(validateId(body.id)))
          throw new HttpError(404, 'Запчастину в замовленні не знайдено.');
        return response.status(204).end();
      }
      if (request.userRole !== 'Адміністратор')
        throw new HttpError(403, 'Видаляти замовлення може лише адміністратор.');
      const result = getDatabase()
        .prepare('DELETE FROM RepairOrders WHERE id = ?')
        .run(validateId(body.id));
      if (!result.changes) throw new HttpError(404, 'Замовлення не знайдено.');
      response.status(204).end();
    }),
  );

  app.get(
    '/api/orders/:id/parts',
    ...route('orders', (request, response) => {
      const id = validateId(request.params.id);
      const items = getDatabase()
        .prepare(
          `
      SELECT op.*, p.sku, p.name AS part_name
      FROM OrderParts AS op JOIN Parts AS p ON p.id = op.part_id
      WHERE op.order_id = ? ORDER BY op.id
    `,
        )
        .all(id);
      response.json(items);
    }),
  );

  app.post(
    '/api/orders/:id/parts',
    ...route('workshop', (request, response) => {
      if (!['Адміністратор', 'Майстер'].includes(request.userRole)) {
        throw new HttpError(
          403,
          'Додавати запчастини до замовлення можуть лише адміністратор або майстер.',
        );
      }
      const body = request.body || {};
      const result = addPartToOrderProcedure({
        order_id: validateId(request.params.id, 'Замовлення'),
        part_id: validateId(body.part_id, 'Запчастина'),
        quantity: body.quantity,
      });
      const database = getDatabase();
      response.status(201).json({
        item: database
          .prepare(
            `
        SELECT op.*, p.sku, p.name AS part_name
        FROM OrderParts AS op JOIN Parts AS p ON p.id = op.part_id
        WHERE op.id = ?
      `,
          )
          .get(result.id),
        part: database.prepare('SELECT * FROM Parts WHERE id = ?').get(body.part_id),
        order: database
          .prepare('SELECT * FROM v_orders_full WHERE id = ?')
          .get(validateId(request.params.id, 'Замовлення')),
      });
    }),
  );

  app.delete(
    '/api/orders/:id/parts',
    ...route('workshop', (request, response) => {
      if (!['Адміністратор', 'Майстер'].includes(request.userRole)) {
        throw new HttpError(
          403,
          'Видаляти запчастини із замовлення можуть лише адміністратор або майстер.',
        );
      }
      const orderId = validateId(request.params.id, 'Замовлення');
      const partLineId = validateId(request.body?.id, 'Запис запчастини');
      const database = getDatabase();
      const remove = database.transaction(() => {
        const before = database
          .prepare('SELECT * FROM OrderParts WHERE id = ? AND order_id = ?')
          .get(partLineId, orderId);
        if (!before) throw new HttpError(404, 'Запчастину в замовленні не знайдено.');
        database.prepare('DELETE FROM OrderParts WHERE id = ?').run(partLineId);
        return {
          item: before,
          part: database.prepare('SELECT * FROM Parts WHERE id = ?').get(before.part_id),
          order: database.prepare('SELECT * FROM v_orders_full WHERE id = ?').get(orderId),
        };
      });
      response.json(remove());
    }),
  );

  app.get(
    '/api/orders/:id/history',
    ...route('orders', (request, response) => {
      response.json(
        getDatabase()
          .prepare(
            'SELECT * FROM OrderStatusHistory WHERE order_id = ? ORDER BY changed_at DESC, id DESC',
          )
          .all(validateId(request.params.id)),
      );
    }),
  );

  app.post(
    '/api/orders/:id/complete',
    ...route('workshop', (request, response) => {
      const result = completeOrderProcedure(validateId(request.params.id), request.userRole);
      response.json(result);
    }),
  );

  app.get(
    '/api/clients',
    ...route('clients', (_request, response) => {
      response.json(getDatabase().prepare('SELECT * FROM Clients ORDER BY full_name').all());
    }),
  );

  app.post(
    '/api/clients',
    ...route('clients', (request, response) => {
      const body = request.body || {};
      const result = getDatabase()
        .prepare(
          `
      INSERT INTO Clients (full_name, phone, email, discount_percent)
      VALUES (@full_name, @phone, @email, @discount_percent)
    `,
        )
        .run({
          full_name: requiredText(body.full_name, 'ПІБ клієнта'),
          phone: requiredText(body.phone, 'Телефон'),
          email: body.email || null,
          discount_percent: Number(body.discount_percent || 0),
        });
      response
        .status(201)
        .json(
          getDatabase()
            .prepare('SELECT * FROM Clients WHERE id = ?')
            .get(Number(result.lastInsertRowid)),
        );
    }),
  );

  app.put(
    '/api/clients/:id',
    ...route('clients', (request, response) => {
      const id = validateId(request.params.id);
      const current = getDatabase().prepare('SELECT * FROM Clients WHERE id = ?').get(id);
      if (!current) throw new HttpError(404, 'Клієнта не знайдено.');
      const body = request.body || {};
      getDatabase()
        .prepare(
          `
      UPDATE Clients
      SET full_name = @full_name, phone = @phone, email = @email, discount_percent = @discount_percent
      WHERE id = @id
    `,
        )
        .run({
          id,
          full_name: requiredText(body.full_name ?? current.full_name, 'ПІБ клієнта'),
          phone: requiredText(body.phone ?? current.phone, 'Телефон'),
          email: body.email ?? current.email,
          discount_percent: Number(body.discount_percent ?? current.discount_percent),
        });
      response.json(getDatabase().prepare('SELECT * FROM Clients WHERE id = ?').get(id));
    }),
  );

  app.patch(
    '/api/clients/:id',
    ...route('clients', (request, response) => {
      const id = validateId(request.params.id);
      const body = request.body || {};
      const allowed = ['full_name', 'phone', 'email', 'discount_percent'];
      const updates = allowed.filter((key) => Object.hasOwn(body, key));
      if (!updates.length) throw new HttpError(400, 'Не вказано поля для оновлення.');
      const values = Object.fromEntries(
        updates.map((key) => [key, key === 'discount_percent' ? Number(body[key]) : body[key]]),
      );
      getDatabase()
        .prepare(
          `UPDATE Clients SET ${updates.map((key) => `${key} = @${key}`).join(', ')} WHERE id = @id`,
        )
        .run({ ...values, id });
      response.json(getDatabase().prepare('SELECT * FROM Clients WHERE id = ?').get(id));
    }),
  );

  app.delete(
    '/api/clients/:id',
    ...route('clients', (request, response) => {
      const result = getDatabase()
        .prepare('DELETE FROM Clients WHERE id = ?')
        .run(validateId(request.params.id));
      if (!result.changes) throw new HttpError(404, 'Клієнта не знайдено.');
      response.status(204).end();
    }),
  );

  app.get(
    '/api/devices',
    ...route('clients', (_request, response) => {
      response.json(
        getDatabase()
          .prepare(
            `
      SELECT d.*, dc.category_name AS device_type, dc.warranty_months
      FROM Devices AS d JOIN DeviceCategories AS dc ON dc.id = d.category_id
      ORDER BY d.id
    `,
          )
          .all(),
      );
    }),
  );

  app.post(
    '/api/devices',
    ...route('clients', (request, response) => {
      const body = mapDeviceInput(getDatabase(), request.body || {});
      const result = getDatabase()
        .prepare(
          `
      INSERT INTO Devices (client_id, category_id, brand, model, serial_number, external_condition)
      VALUES (@client_id, @category_id, @brand, @model, @serial_number, @external_condition)
    `,
        )
        .run(body);
      response
        .status(201)
        .json(
          getDatabase()
            .prepare(
              'SELECT d.*, dc.category_name AS device_type FROM Devices AS d JOIN DeviceCategories AS dc ON dc.id = d.category_id WHERE d.id = ?',
            )
            .get(Number(result.lastInsertRowid)),
        );
    }),
  );

  app.put(
    '/api/devices/:id',
    ...route('clients', (request, response) => {
      const id = validateId(request.params.id);
      const current = getDatabase().prepare('SELECT * FROM Devices WHERE id = ?').get(id);
      if (!current) throw new HttpError(404, 'Пристрій не знайдено.');
      const body = mapDeviceInput(getDatabase(), request.body || {}, current);
      getDatabase()
        .prepare(
          `
      UPDATE Devices SET client_id = @client_id, category_id = @category_id, brand = @brand, model = @model,
        serial_number = @serial_number, external_condition = @external_condition WHERE id = @id
    `,
        )
        .run({ ...body, id });
      response.json(
        getDatabase()
          .prepare(
            'SELECT d.*, dc.category_name AS device_type FROM Devices AS d JOIN DeviceCategories AS dc ON dc.id = d.category_id WHERE d.id = ?',
          )
          .get(id),
      );
    }),
  );

  app.delete(
    '/api/devices/:id',
    ...route('clients', (request, response) => {
      const result = getDatabase()
        .prepare('DELETE FROM Devices WHERE id = ?')
        .run(validateId(request.params.id));
      if (!result.changes) throw new HttpError(404, 'Пристрій не знайдено.');
      response.status(204).end();
    }),
  );

  app.get(
    '/api/parts',
    ...route('workshop', (_request, response) => {
      response.json(getDatabase().prepare('SELECT * FROM Parts ORDER BY name').all());
    }),
  );

  app.post(
    '/api/parts',
    ...route('administrator', (request, response) => {
      const body = request.body || {};
      const result = getDatabase()
        .prepare(
          `
      INSERT INTO Parts (sku, name, category, purchase_price, retail_price, stock_qty)
      VALUES (@sku, @name, @category, @purchase_price, @retail_price, @stock_qty)
    `,
        )
        .run({
          sku: requiredText(body.sku, 'Артикул'),
          name: requiredText(body.name, 'Назва'),
          category: requiredText(body.category, 'Категорія'),
          purchase_price: Number(body.purchase_price || 0),
          retail_price: Number(body.retail_price || 0),
          stock_qty: Number(body.stock_qty || 0),
        });
      response
        .status(201)
        .json(
          getDatabase()
            .prepare('SELECT * FROM Parts WHERE id = ?')
            .get(Number(result.lastInsertRowid)),
        );
    }),
  );

  app.put(
    '/api/parts/:id',
    ...route('administrator', (request, response) => {
      const id = validateId(request.params.id);
      const body = request.body || {};
      getDatabase()
        .prepare(
          `
      UPDATE Parts SET sku = @sku, name = @name, category = @category, purchase_price = @purchase_price,
        retail_price = @retail_price WHERE id = @id
    `,
        )
        .run({
          id,
          sku: requiredText(body.sku, 'Артикул'),
          name: requiredText(body.name, 'Назва'),
          category: requiredText(body.category, 'Категорія'),
          purchase_price: Number(body.purchase_price),
          retail_price: Number(body.retail_price),
        });
      const part = getDatabase().prepare('SELECT * FROM Parts WHERE id = ?').get(id);
      if (!part) throw new HttpError(404, 'Запчастину не знайдено.');
      response.json(part);
    }),
  );

  app.patch(
    '/api/parts',
    ...route('administrator', (request, response) => {
      const body = request.body || {};
      const items = Array.isArray(body.items) ? body.items : [body];
      response.json(restockPartsProcedure(items));
    }),
  );

  app.delete(
    '/api/parts/:id',
    ...route('administrator', (request, response) => {
      const result = getDatabase()
        .prepare('DELETE FROM Parts WHERE id = ?')
        .run(validateId(request.params.id));
      if (!result.changes) throw new HttpError(404, 'Запчастину не знайдено.');
      response.status(204).end();
    }),
  );

  app.get(
    '/api/analytics',
    ...route('workshop', (_request, response) => {
      response.json(
        getDatabase()
          .prepare('SELECT * FROM v_masters_efficiency ORDER BY total_revenue DESC, full_name')
          .all(),
      );
    }),
  );

  app.get(
    '/api/masters',
    ...route('workshop', (_request, response) => {
      response.json(getDatabase().prepare('SELECT * FROM Masters ORDER BY full_name').all());
    }),
  );

  app.post(
    '/api/masters',
    ...route('administrator', (request, response) => {
      const body = request.body || {};
      const result = getDatabase()
        .prepare(
          `
      INSERT INTO Masters (full_name, specialization, phone, hourly_rate, is_active)
      VALUES (@full_name, @specialization, @phone, @hourly_rate, @is_active)
    `,
        )
        .run({
          full_name: requiredText(body.full_name, 'ПІБ майстра'),
          specialization: requiredText(body.specialization, 'Спеціалізація'),
          phone: requiredText(body.phone, 'Телефон'),
          hourly_rate: Number(body.hourly_rate),
          is_active: body.is_active === false || Number(body.is_active) === 0 ? 0 : 1,
        });
      response
        .status(201)
        .json(
          getDatabase()
            .prepare('SELECT * FROM Masters WHERE id = ?')
            .get(Number(result.lastInsertRowid)),
        );
    }),
  );

  app.put(
    '/api/masters/:id',
    ...route('administrator', (request, response) => {
      const id = validateId(request.params.id);
      const current = getDatabase().prepare('SELECT * FROM Masters WHERE id = ?').get(id);
      if (!current) throw new HttpError(404, 'Майстра не знайдено.');
      const body = request.body || {};
      getDatabase()
        .prepare(
          `
      UPDATE Masters
      SET full_name = @full_name, specialization = @specialization, phone = @phone,
        hourly_rate = @hourly_rate, is_active = @is_active
      WHERE id = @id
    `,
        )
        .run({
          id,
          full_name: requiredText(body.full_name ?? current.full_name, 'ПІБ майстра'),
          specialization: requiredText(
            body.specialization ?? current.specialization,
            'Спеціалізація',
          ),
          phone: requiredText(body.phone ?? current.phone, 'Телефон'),
          hourly_rate: Number(body.hourly_rate ?? current.hourly_rate),
          is_active:
            body.is_active === undefined
              ? current.is_active
              : body.is_active === false || Number(body.is_active) === 0
                ? 0
                : 1,
        });
      response.json(getDatabase().prepare('SELECT * FROM Masters WHERE id = ?').get(id));
    }),
  );

  app.delete(
    '/api/masters/:id',
    ...route('administrator', (request, response) => {
      const result = getDatabase()
        .prepare('DELETE FROM Masters WHERE id = ?')
        .run(validateId(request.params.id));
      if (!result.changes) throw new HttpError(404, 'Майстра не знайдено.');
      response.status(204).end();
    }),
  );

  app.get(
    '/api/settings',
    ...route('administrator', (_request, response) => {
      response.json({
        database_path: getDatabaseFile(),
        backups: listBackups(),
      });
    }),
  );

  app.post(
    '/api/settings/connection',
    ...route('administrator', (request, response) => {
      const requestedPath = requiredText(request.body?.database_path, 'Шлях до бази даних');
      const resolved = path.resolve(requestedPath);
      if (!path.extname(resolved).match(/^\.(sqlite|db)$/i))
        throw new HttpError(400, 'Файл бази даних має мати розширення .sqlite або .db.');
      const target = switchDatabase(resolved);
      response.json({
        message: 'Підключення до бази даних перевірено та оновлено.',
        database_path: target,
      });
    }),
  );

  app.post(
    '/api/settings/backup',
    ...route('administrator', async (_request, response) => {
      const timestamp = new Date().toISOString().replaceAll(':', '-').replaceAll('.', '-');
      const fileName = `pandah4ck-${timestamp}.sqlite`;
      const destination = path.join(backupDirectory, fileName);
      await getDatabase().backup(destination);
      response.status(201).json({ file_name: fileName, backups: listBackups() });
    }),
  );

  app.post(
    '/api/settings/restore',
    ...route('administrator', (request, response) => {
      const fileName = requiredText(request.body?.file_name, 'Файл резервної копії');
      if (path.basename(fileName) !== fileName || !fileName.endsWith('.sqlite'))
        throw new HttpError(400, 'Оберіть коректний файл резервної копії.');
      const backupPath = path.join(backupDirectory, fileName);
      if (!fs.existsSync(backupPath)) throw new HttpError(404, 'Файл резервної копії не знайдено.');
      restoreDatabase(backupPath);
      response.json({
        message: 'Базу даних відновлено з резервної копії.',
        database_path: getDatabaseFile(),
      });
    }),
  );

  app.use((_request, _response, next) =>
    next(new HttpError(404, 'Запитаний маршрут не знайдено.')),
  );

  app.use((error, _request, response, _next) => {
    if (response.headersSent) return;
    if (error instanceof HttpError)
      return response.status(error.status).json({ error: error.message });
    if (error?.code?.startsWith('SQLITE_CONSTRAINT')) {
      return response.status(400).json({ error: sqlConstraintMessage(error) });
    }
    if (error instanceof SyntaxError && Object.hasOwn(error, 'body')) {
      return response.status(400).json({ error: 'Тіло запиту має містити коректний JSON.' });
    }
    if (error instanceof Error && !error.status) {
      return response.status(400).json({ error: error.message || 'Не вдалося виконати запит.' });
    }
    return response
      .status(500)
      .json({ error: 'Внутрішня помилка сервера. Повторіть запит пізніше.' });
  });

  return app;
}

initializeDatabase(getDatabase());

const app = createApp();
const port = Number(process.env.PORT || 5000);
const server = app.listen(port, '0.0.0.0', () => {
  console.log(`PandaH4ck_repairСenter API працює на порту ${port}.`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close(() => {
      const database = getDatabase();
      if (database.open) database.close();
      process.exit(0);
    });
  });
}

export { app };
