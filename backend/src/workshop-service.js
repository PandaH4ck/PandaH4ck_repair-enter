import { getDatabase } from './database.js';

export function recalculateOrderTotal(orderId, database = getDatabase()) {
  database
    .prepare(
      `
    UPDATE RepairOrders
    SET total_cost = fn_calc_total(
      work_cost,
      COALESCE((SELECT SUM(quantity * unit_price) FROM OrderParts WHERE order_id = RepairOrders.id), 0),
      COALESCE((SELECT Clients.discount_percent FROM Clients JOIN Devices ON Devices.client_id = Clients.id WHERE Devices.id = RepairOrders.device_id), 0)
    )
    WHERE id = ?
  `,
    )
    .run(orderId);
}

export function createOrderProcedure(payload, database = getDatabase()) {
  const create = database.transaction((input) => {
    let clientId = Number(input.client_id);
    let deviceId = Number(input.device_id);

    if (input.client && typeof input.client === 'object') {
      const client = input.client;
      const result = database
        .prepare(
          `
        INSERT INTO Clients (full_name, phone, email, discount_percent)
        VALUES (@full_name, @phone, @email, @discount_percent)
      `,
        )
        .run({
          full_name: client.full_name,
          phone: client.phone,
          email: client.email || null,
          discount_percent: Number(client.discount_percent || 0),
        });
      clientId = Number(result.lastInsertRowid);
    }

    if (input.device && typeof input.device === 'object') {
      const device = input.device;
      const category = database
        .prepare('SELECT id FROM DeviceCategories WHERE category_name = ?')
        .get(device.category_name || device.device_type);
      if (!category) throw new Error('Оберіть наявну категорію техніки.');
      const result = database
        .prepare(
          `
        INSERT INTO Devices (client_id, category_id, brand, model, serial_number, external_condition)
        VALUES (@client_id, @category_id, @brand, @model, @serial_number, @external_condition)
      `,
        )
        .run({
          client_id: clientId,
          category_id: category.id,
          brand: device.brand,
          model: device.model,
          serial_number: device.serial_number,
          external_condition: device.external_condition || '',
        });
      deviceId = Number(result.lastInsertRowid);
    }

    if (!deviceId) throw new Error('Для замовлення потрібно вибрати або зареєструвати пристрій.');
    const linkedDevice = database
      .prepare('SELECT client_id FROM Devices WHERE id = ?')
      .get(deviceId);
    if (!linkedDevice) throw new Error('Пристрій не знайдено.');
    if (clientId && linkedDevice.client_id !== clientId) {
      throw new Error('Обраний пристрій не належить вибраному клієнту.');
    }

    const sequence = database
      .prepare(
        `
      SELECT COALESCE((SELECT seq FROM sqlite_sequence WHERE name = 'RepairOrders'), 0) + 1 AS next_id
    `,
      )
      .get().next_id;
    const orderNumber =
      input.order_number || `ORD-${new Date().getFullYear()}-${String(sequence).padStart(3, '0')}`;
    const result = database
      .prepare(
        `
      INSERT INTO RepairOrders (order_number, device_id, master_id, problem_description, diagnosis, status, work_cost, created_at)
      VALUES (@order_number, @device_id, @master_id, @problem_description, @diagnosis, @status, @work_cost, COALESCE(@created_at, CURRENT_TIMESTAMP))
    `,
      )
      .run({
        order_number: orderNumber,
        device_id: deviceId,
        master_id: Number(input.master_id),
        problem_description: input.problem_description,
        diagnosis: input.diagnosis || '',
        status: input.status || 'Прийнято',
        work_cost: Number(input.work_cost || 0),
        created_at: input.created_at || null,
      });
    const orderId = Number(result.lastInsertRowid);
    database
      .prepare(
        `
      UPDATE OrderStatusHistory
      SET changed_by_role = ?
      WHERE id = (SELECT MAX(id) FROM OrderStatusHistory WHERE order_id = ?)
    `,
      )
      .run(input.changed_by_role || 'Приймальник', orderId);
    return {
      id: orderId,
      client_id: linkedDevice.client_id,
      device_id: deviceId,
      order_number: orderNumber,
    };
  });
  return create.immediate(payload);
}

export function addPartToOrderProcedure(
  { order_id: orderId, part_id: partId, quantity = 1 },
  database = getDatabase(),
) {
  const add = database.transaction(() => {
    const order = database.prepare('SELECT id FROM RepairOrders WHERE id = ?').get(Number(orderId));
    if (!order) throw new Error('Замовлення не знайдено.');
    const part = database
      .prepare('SELECT id, retail_price, stock_qty FROM Parts WHERE id = ?')
      .get(Number(partId));
    if (!part) throw new Error('Запчастину не знайдено.');
    const amount = Number(quantity);
    if (!Number.isInteger(amount) || amount <= 0)
      throw new Error('Кількість запчастин має бути додатним цілим числом.');
    if (part.stock_qty < amount) throw new Error('Недостатньо запчастин на складі.');
    const existing = database
      .prepare('SELECT id, quantity FROM OrderParts WHERE order_id = ? AND part_id = ?')
      .get(Number(orderId), Number(partId));
    if (existing) {
      database
        .prepare('UPDATE OrderParts SET quantity = quantity + ? WHERE id = ?')
        .run(amount, existing.id);
      return { id: existing.id, quantity: existing.quantity + amount };
    }
    const inserted = database
      .prepare(
        'INSERT INTO OrderParts (order_id, part_id, quantity, unit_price) VALUES (?, ?, ?, ?)',
      )
      .run(Number(orderId), Number(partId), amount, Number(part.retail_price));
    return { id: Number(inserted.lastInsertRowid), quantity: amount };
  });
  return add.immediate();
}

export function completeOrderProcedure(orderId, changedByRole, database = getDatabase()) {
  const complete = database.transaction(() => {
    const order = database
      .prepare('SELECT id, status FROM RepairOrders WHERE id = ?')
      .get(Number(orderId));
    if (!order) throw new Error('Замовлення не знайдено.');
    database.prepare("UPDATE RepairOrders SET status = 'Готово' WHERE id = ?").run(Number(orderId));
    database
      .prepare(
        `
      UPDATE OrderStatusHistory
      SET changed_by_role = ?
      WHERE id = (SELECT MAX(id) FROM OrderStatusHistory WHERE order_id = ?)
    `,
      )
      .run(changedByRole, Number(orderId));
    return database.prepare('SELECT * FROM v_orders_full WHERE id = ?').get(Number(orderId));
  });
  return complete();
}

export function restockPartsProcedure(items, database = getDatabase()) {
  const restock = database.transaction((entries) => {
    const update = database.prepare(
      'UPDATE Parts SET stock_qty = stock_qty + @quantity WHERE id = @id AND @quantity > 0',
    );
    return entries.map((item) => {
      const result = update.run({ id: Number(item.id), quantity: Number(item.quantity) });
      if (result.changes !== 1) throw new Error('Перевірте артикул і кількість для поповнення.');
      return database.prepare('SELECT * FROM Parts WHERE id = ?').get(Number(item.id));
    });
  });
  return restock.immediate(items);
}

export function deleteOrderPart(id, database = getDatabase()) {
  const remove = database.transaction(() =>
    database.prepare('DELETE FROM OrderParts WHERE id = ?').run(Number(id)),
  );
  const result = remove.immediate();
  return result.changes > 0;
}
