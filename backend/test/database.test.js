import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { getDatabase, initializeDatabase, openDatabase } from '../src/database.js';
import {
  addPartToOrderProcedure,
  completeOrderProcedure,
  createOrderProcedure,
  deleteOrderPart,
  restockPartsProcedure,
} from '../src/workshop-service.js';

const temporaryDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'pandah4ck-tests-'));
const database = openDatabase(path.join(temporaryDirectory, 'tests.sqlite'));
initializeDatabase(database, { seed: true });

test.after(() => {
  if (getDatabase() !== database && database.open) database.close();
  else if (database.open) database.close();
  fs.rmSync(temporaryDirectory, { recursive: true, force: true });
});

test('нова база містить лише системні довідники, а робочі таблиці порожні', () => {
  const cleanDatabase = openDatabase(path.join(temporaryDirectory, 'empty.sqlite'));
  try {
    initializeDatabase(cleanDatabase);
    for (const table of [
      'Clients',
      'Masters',
      'Devices',
      'Parts',
      'RepairOrders',
      'OrderParts',
      'OrderStatusHistory',
    ]) {
      assert.equal(
        cleanDatabase.prepare(`SELECT COUNT(*) AS amount FROM ${table}`).get().amount,
        0,
      );
    }
    assert.equal(cleanDatabase.prepare('SELECT COUNT(*) AS amount FROM Roles').get().amount, 3);
    assert.equal(
      cleanDatabase.prepare('SELECT COUNT(*) AS amount FROM DeviceCategories').get().amount,
      5,
    );
    assert.equal(cleanDatabase.pragma('foreign_keys', { simple: true }), 1);
    assert.equal(cleanDatabase.pragma('journal_mode', { simple: true }), 'wal');
    assert.equal(cleanDatabase.pragma('busy_timeout', { simple: true }), 5000);
  } finally {
    cleanDatabase.close();
  }
});

test('явне заповнення тестовими даними створює дев’ять таблиць і задану кількість записів', () => {
  assert.equal(
    database
      .prepare(
        "SELECT COUNT(*) AS amount FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'",
      )
      .get().amount,
    9,
  );
  assert.equal(database.prepare('SELECT COUNT(*) AS amount FROM Roles').get().amount, 3);
  assert.equal(database.prepare('SELECT COUNT(*) AS amount FROM Masters').get().amount, 5);
  assert.equal(database.prepare('SELECT COUNT(*) AS amount FROM Clients').get().amount, 8);
  assert.equal(database.prepare('SELECT COUNT(*) AS amount FROM DeviceCategories').get().amount, 5);
  assert.equal(database.prepare('SELECT COUNT(*) AS amount FROM Devices').get().amount, 10);
  assert.equal(database.prepare('SELECT COUNT(*) AS amount FROM Parts').get().amount, 12);
  assert.equal(database.prepare('SELECT COUNT(*) AS amount FROM RepairOrders').get().amount, 10);
});

test('обчислювальні функції повертають суму зі знижкою і дату завершення гарантії', () => {
  assert.equal(
    database.prepare('SELECT fn_calc_total(1000, 500, 10) AS amount').get().amount,
    1350,
  );
  assert.equal(
    database.prepare("SELECT fn_warranty_until('2026-01-15', 3) AS warranty").get().warranty,
    '2026-04-15',
  );
  assert.equal(
    database.prepare('SELECT fn_warranty_until(NULL, 3) AS warranty').get().warranty,
    null,
  );
});

test('тригер відмовляє у списанні надлишкової кількості та зберігає залишок', () => {
  const before = database.prepare('SELECT stock_qty FROM Parts WHERE id = 11').get().stock_qty;
  assert.throws(
    () =>
      database
        .prepare(
          'INSERT INTO OrderParts (order_id, part_id, quantity, unit_price) VALUES (9, 11, 2, 1250)',
        )
        .run(),
    /Недостатньо запчастин на складі/,
  );
  assert.equal(
    database.prepare('SELECT stock_qty FROM Parts WHERE id = 11').get().stock_qty,
    before,
  );
});

test('додавання й видалення запчастини списує і повертає залишок та перераховує суму', () => {
  const startingStock = database
    .prepare('SELECT stock_qty FROM Parts WHERE id = 12')
    .get().stock_qty;
  const added = addPartToOrderProcedure({ order_id: 9, part_id: 12, quantity: 2 }, database);
  assert.equal(
    database.prepare('SELECT stock_qty FROM Parts WHERE id = 12').get().stock_qty,
    startingStock - 2,
  );
  assert.equal(
    database.prepare('SELECT total_cost FROM RepairOrders WHERE id = 9').get().total_cost,
    980,
  );
  assert.equal(deleteOrderPart(added.id, database), true);
  assert.equal(
    database.prepare('SELECT stock_qty FROM Parts WHERE id = 12').get().stock_qty,
    startingStock,
  );
  assert.equal(
    database.prepare('SELECT total_cost FROM RepairOrders WHERE id = 9').get().total_cost,
    0,
  );
});

test('унікальний зв’язок запчастини та замовлення під час додавання збільшує кількість', () => {
  const first = addPartToOrderProcedure({ order_id: 9, part_id: 12, quantity: 1 }, database);
  const second = addPartToOrderProcedure({ order_id: 9, part_id: 12, quantity: 2 }, database);
  assert.equal(first.id, second.id);
  assert.equal(
    database.prepare('SELECT quantity FROM OrderParts WHERE id = ?').get(first.id).quantity,
    3,
  );
  assert.equal(
    database
      .prepare('SELECT COUNT(*) AS amount FROM OrderParts WHERE order_id = 9 AND part_id = 12')
      .get().amount,
    1,
  );
  deleteOrderPart(first.id, database);
});

test('тригер реєструє зміну статусу та заповнює час завершення', () => {
  database.prepare("UPDATE RepairOrders SET status = 'Готово' WHERE id = 9").run();
  const order = database
    .prepare('SELECT status, completed_at FROM RepairOrders WHERE id = 9')
    .get();
  const history = database
    .prepare(
      'SELECT old_status, new_status FROM OrderStatusHistory WHERE order_id = 9 ORDER BY id DESC LIMIT 1',
    )
    .get();
  assert.equal(order.status, 'Готово');
  assert.ok(order.completed_at);
  assert.equal(history.old_status, 'Прийнято');
  assert.equal(history.new_status, 'Готово');
});

test('створення замовлення транзакційно додає клієнта, пристрій і початкову історію', () => {
  const result = createOrderProcedure(
    {
      order_number: 'ORD-2026-TEST-01',
      client: { full_name: 'Тестовий Клієнт', phone: '+38 (099) 000-00-01', discount_percent: 5 },
      device: {
        device_type: 'Ноутбук',
        brand: 'Тест',
        model: 'Перевірка',
        serial_number: 'TEST-SN-01',
      },
      master_id: 1,
      problem_description: 'Не вмикається після оновлення.',
      changed_by_role: 'Приймальник',
    },
    database,
  );
  assert.equal(
    database.prepare('SELECT client_id FROM Devices WHERE id = ?').get(result.device_id).client_id,
    result.client_id,
  );
  assert.equal(
    database.prepare('SELECT new_status FROM OrderStatusHistory WHERE order_id = ?').get(result.id)
      .new_status,
    'Прийнято',
  );
  assert.equal(
    database
      .prepare('SELECT changed_by_role FROM OrderStatusHistory WHERE order_id = ?')
      .get(result.id).changed_by_role,
    'Приймальник',
  );
});

test('помилка у процедурі створення скасовує додавання нового клієнта', () => {
  const before = database.prepare('SELECT COUNT(*) AS amount FROM Clients').get().amount;
  assert.throws(
    () =>
      createOrderProcedure(
        {
          order_number: 'ORD-2026-TEST-02',
          client: {
            full_name: 'Тестовий Повтор',
            phone: '+38 (067) 111-22-33',
            discount_percent: 0,
          },
          device: {
            device_type: 'Ноутбук',
            brand: 'Тест',
            model: 'Помилка',
            serial_number: 'TEST-SN-02',
          },
          master_id: 1,
          problem_description: 'Тест скасування транзакції.',
        },
        database,
      ),
    /UNIQUE constraint failed/,
  );
  assert.equal(database.prepare('SELECT COUNT(*) AS amount FROM Clients').get().amount, before);
  assert.equal(
    database
      .prepare("SELECT COUNT(*) AS amount FROM Devices WHERE serial_number = 'TEST-SN-02'")
      .get().amount,
    0,
  );
});

test('завершення ремонту повертає розраховану гарантію та записує роль', () => {
  const result = completeOrderProcedure(8, 'Майстер', database);
  assert.equal(result.status, 'Готово');
  assert.ok(result.completed_at);
  assert.equal(result.warranty_until, '2027-03-01');
  assert.equal(
    database
      .prepare(
        'SELECT changed_by_role FROM OrderStatusHistory WHERE order_id = 8 ORDER BY id DESC LIMIT 1',
      )
      .get().changed_by_role,
    'Майстер',
  );
});

test('пакетне поповнення складу скасовує всю транзакцію за невалідного артикулу', () => {
  const before = database.prepare('SELECT stock_qty FROM Parts WHERE id = 1').get().stock_qty;
  assert.throws(
    () =>
      restockPartsProcedure(
        [
          { id: 1, quantity: 2 },
          { id: 9999, quantity: 1 },
        ],
        database,
      ),
    /Перевірте артикул/,
  );
  assert.equal(
    database.prepare('SELECT stock_qty FROM Parts WHERE id = 1').get().stock_qty,
    before,
  );
  assert.equal(restockPartsProcedure([{ id: 1, quantity: 3 }], database)[0].stock_qty, before + 3);
});

test('зовнішні ключі блокують видалення клієнта з пристроями і каскадно видаляють історію', () => {
  assert.throws(
    () => database.prepare('DELETE FROM Clients WHERE id = 1').run(),
    /FOREIGN KEY constraint failed/,
  );
  const historyCount = database
    .prepare('SELECT COUNT(*) AS amount FROM OrderStatusHistory WHERE order_id = 1')
    .get().amount;
  assert.ok(historyCount > 0);
  database.prepare('DELETE FROM RepairOrders WHERE id = 1').run();
  assert.equal(
    database.prepare('SELECT COUNT(*) AS amount FROM OrderStatusHistory WHERE order_id = 1').get()
      .amount,
    0,
  );
  assert.equal(
    database.prepare('SELECT COUNT(*) AS amount FROM OrderParts WHERE order_id = 1').get().amount,
    0,
  );
});

test('SQL-скрипт перевірок не містить невдалих умов', () => {
  const sqlPath = new URL('../sql/05_tests.sql', import.meta.url);
  const statements = fs
    .readFileSync(sqlPath, 'utf8')
    .split(';')
    .map((statement) => statement.trim())
    .filter(Boolean);
  const verificationDatabase = openDatabase(path.join(temporaryDirectory, 'sql-checks.sqlite'));
  try {
    initializeDatabase(verificationDatabase, { seed: true });
    const rows = statements.map((statement) => verificationDatabase.prepare(statement).get());
    assert.ok(
      rows.every((row) => row['успішно'] === 1),
      JSON.stringify(rows),
    );
  } finally {
    verificationDatabase.close();
  }
});
