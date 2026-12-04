import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const moduleDirectory = path.dirname(fileURLToPath(import.meta.url));
export const backendDirectory = path.resolve(moduleDirectory, '..');
export const dataDirectory = path.join(backendDirectory, 'data');
export const backupDirectory = path.join(backendDirectory, 'backups');
const sqlDirectory = path.join(backendDirectory, 'sql');
const settingsFile = path.join(dataDirectory, 'settings.json');
const defaultDatabaseFile = path.join(dataDirectory, 'workshop.sqlite');
const requiredColumns = {
  Roles: ['id', 'role_code', 'role_name', 'description'],
  Clients: ['id', 'full_name', 'phone', 'email', 'discount_percent', 'created_at'],
  Masters: ['id', 'full_name', 'specialization', 'phone', 'hourly_rate', 'is_active'],
  DeviceCategories: ['id', 'category_name', 'warranty_months'],
  Devices: [
    'id',
    'client_id',
    'category_id',
    'brand',
    'model',
    'serial_number',
    'external_condition',
  ],
  Parts: ['id', 'sku', 'name', 'category', 'purchase_price', 'retail_price', 'stock_qty'],
  RepairOrders: [
    'id',
    'order_number',
    'device_id',
    'master_id',
    'problem_description',
    'diagnosis',
    'status',
    'work_cost',
    'total_cost',
    'created_at',
    'completed_at',
  ],
  OrderParts: ['id', 'order_id', 'part_id', 'quantity', 'unit_price'],
  OrderStatusHistory: [
    'id',
    'order_id',
    'order_number',
    'old_status',
    'new_status',
    'changed_by_role',
    'changed_at',
  ],
};

fs.mkdirSync(dataDirectory, { recursive: true });
fs.mkdirSync(backupDirectory, { recursive: true });

let activeDatabaseFile = loadDatabaseFile();
let activeDatabase = openDatabase(activeDatabaseFile);

function loadDatabaseFile() {
  try {
    const stored = JSON.parse(fs.readFileSync(settingsFile, 'utf8'));
    if (typeof stored.databasePath === 'string' && stored.databasePath) {
      return path.resolve(stored.databasePath);
    }
  } catch (error) {
    if (error.code !== 'ENOENT' && !(error instanceof SyntaxError)) throw error;
  }
  return defaultDatabaseFile;
}

function calculateWarrantyUntil(completedAt, warrantyMonths) {
  if (!completedAt) return null;
  const date = new Date(`${String(completedAt).replace(' ', 'T')}Z`);
  const months = Number(warrantyMonths);
  if (Number.isNaN(date.getTime()) || !Number.isInteger(months) || months < 0) return null;
  const day = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() + months);
  const finalDay = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0),
  ).getUTCDate();
  date.setUTCDate(Math.min(day, finalDay));
  return date.toISOString().slice(0, 10);
}

export function registerSqlFunctions(database) {
  database.function('fn_calc_total', (workCost, partsCost, discountPercent) => {
    const subtotal = Number(workCost || 0) + Number(partsCost || 0);
    const discount = Math.min(100, Math.max(0, Number(discountPercent || 0)));
    return Math.max(0, Math.round(subtotal * (1 - discount / 100)));
  });
  database.function('fn_warranty_until', calculateWarrantyUntil);
}

export function openDatabase(databaseFile) {
  const resolvedPath = path.resolve(databaseFile);
  fs.mkdirSync(path.dirname(resolvedPath), { recursive: true });
  const database = new Database(resolvedPath);
  database.pragma('foreign_keys = ON');
  database.pragma('journal_mode = WAL');
  database.pragma('busy_timeout = 5000');
  registerSqlFunctions(database);
  return database;
}

export function getDatabase() {
  return activeDatabase;
}

export function getDatabaseFile() {
  return activeDatabaseFile;
}

function verifySchema(database) {
  const existing = new Set(
    database
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
      .all()
      .map((row) => row.name),
  );
  const missing = Object.keys(requiredColumns).filter((table) => !existing.has(table));
  if (missing.length) throw new Error(`У базі даних відсутні таблиці: ${missing.join(', ')}.`);

  for (const [table, required] of Object.entries(requiredColumns)) {
    const columns = new Set(
      database
        .prepare(`PRAGMA table_info(${table})`)
        .all()
        .map((row) => row.name),
    );
    const absent = required.filter((column) => !columns.has(column));
    if (absent.length) {
      throw new Error(`У таблиці ${table} відсутні стовпці: ${absent.join(', ')}.`);
    }
  }
}

function seedSystemDictionaries(database) {
  const seed = database.transaction(() => {
    const insertRole = database.prepare(`
      INSERT OR IGNORE INTO Roles (role_code, role_name, description)
      VALUES (?, ?, ?)
    `);
    insertRole.run('admin', 'Адміністратор', 'Повний доступ до керування даними та базою.');
    insertRole.run('master', 'Майстер', 'Робота із замовленнями та використаними запчастинами.');
    insertRole.run('reception', 'Приймальник', 'Реєстрація клієнтів, пристроїв і замовлень.');

    const insertCategory = database.prepare(`
      INSERT OR IGNORE INTO DeviceCategories (category_name, warranty_months)
      VALUES (?, 3)
    `);
    for (const category of ['Ноутбук', 'Системний блок', 'Монітор', 'Моноблок', 'Відеокарта']) {
      insertCategory.run(category);
    }
  });
  seed();
}

export function initializeDatabase(database, { seed = false } = {}) {
  const hasSchema = database
    .prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'Roles'")
    .get();
  if (!hasSchema) {
    database.exec(fs.readFileSync(path.join(sqlDirectory, '01_schema.sql'), 'utf8'));
    database.exec(fs.readFileSync(path.join(sqlDirectory, '02_views_triggers.sql'), 'utf8'));
  }

  verifySchema(database);
  seedSystemDictionaries(database);

  if (seed) {
    const workingTables = [
      'Clients',
      'Masters',
      'Devices',
      'Parts',
      'RepairOrders',
      'OrderParts',
      'OrderStatusHistory',
    ];
    const hasWorkingData = workingTables.some(
      (table) =>
        database.prepare(`SELECT EXISTS (SELECT 1 FROM ${table}) AS present`).get().present,
    );
    if (hasWorkingData) {
      throw new Error('Початкові записи можна додати лише до порожніх робочих таблиць.');
    }
    const seedSql = fs.readFileSync(path.join(sqlDirectory, '03_seed.sql'), 'utf8');
    database.transaction(() => database.exec(seedSql))();
  }
  return database;
}

export function saveDatabaseSettings(databasePath) {
  fs.writeFileSync(settingsFile, JSON.stringify({ databasePath }, null, 2), 'utf8');
}

export function switchDatabase(databasePath) {
  const resolvedPath = path.resolve(databasePath);
  const nextDatabase = openDatabase(resolvedPath);
  try {
    initializeDatabase(nextDatabase);
  } catch (error) {
    nextDatabase.close();
    throw error;
  }
  const previousDatabase = activeDatabase;
  activeDatabase = nextDatabase;
  activeDatabaseFile = resolvedPath;
  previousDatabase.close();
  saveDatabaseSettings(resolvedPath);
  return resolvedPath;
}

export function restoreDatabase(backupPath) {
  const resolvedBackupPath = path.resolve(backupPath);
  const database = activeDatabase;
  if (resolvedBackupPath === activeDatabaseFile) {
    throw new Error('Неможливо відновити базу даних із поточного файла.');
  }

  const backup = new Database(resolvedBackupPath, { readonly: true, fileMustExist: true });
  try {
    verifySchema(backup);
    const violations = backup.pragma('foreign_key_check');
    if (violations.length) throw new Error('Резервна копія містить порушення зовнішніх ключів.');
    if (backup.pragma('integrity_check', { simple: true }) !== 'ok') {
      throw new Error('Резервна копія не пройшла перевірку цілісності.');
    }
  } finally {
    backup.close();
  }

  database.prepare('ATTACH DATABASE ? AS restore_source').run(resolvedBackupPath);
  try {
    const restore = database.transaction(() => {
      database.exec(`
        DELETE FROM OrderStatusHistory;
        DELETE FROM OrderParts;
        DELETE FROM RepairOrders;
        DELETE FROM Devices;
        DELETE FROM Clients;
        DELETE FROM Masters;
        DELETE FROM Parts;
        DELETE FROM DeviceCategories;
        DELETE FROM Roles;

        INSERT INTO Roles (id, role_code, role_name, description)
        SELECT id, role_code, role_name, description FROM restore_source.Roles;
        INSERT INTO DeviceCategories (id, category_name, warranty_months)
        SELECT id, category_name, warranty_months FROM restore_source.DeviceCategories;
        INSERT INTO Clients (id, full_name, phone, email, discount_percent, created_at)
        SELECT id, full_name, phone, email, discount_percent, created_at FROM restore_source.Clients;
        INSERT INTO Masters (id, full_name, specialization, phone, hourly_rate, is_active)
        SELECT id, full_name, specialization, phone, hourly_rate, is_active FROM restore_source.Masters;
        INSERT INTO Parts (id, sku, name, category, purchase_price, retail_price, stock_qty)
        SELECT p.id, p.sku, p.name, p.category, p.purchase_price, p.retail_price,
          p.stock_qty + COALESCE((
            SELECT SUM(op.quantity) FROM restore_source.OrderParts AS op WHERE op.part_id = p.id
          ), 0)
        FROM restore_source.Parts AS p;
        INSERT INTO Devices (id, client_id, category_id, brand, model, serial_number, external_condition)
        SELECT id, client_id, category_id, brand, model, serial_number, external_condition
        FROM restore_source.Devices;
        INSERT INTO RepairOrders (
          id, order_number, device_id, master_id, problem_description, diagnosis, status,
          work_cost, total_cost, created_at, completed_at
        )
        SELECT id, order_number, device_id, master_id, problem_description, diagnosis, status,
          work_cost, total_cost, created_at, completed_at
        FROM restore_source.RepairOrders;
        INSERT INTO OrderParts (id, order_id, part_id, quantity, unit_price)
        SELECT id, order_id, part_id, quantity, unit_price FROM restore_source.OrderParts;

        UPDATE Parts
        SET stock_qty = (
          SELECT source.stock_qty FROM restore_source.Parts AS source WHERE source.id = Parts.id
        );
        DELETE FROM OrderStatusHistory;
        INSERT INTO OrderStatusHistory (
          id, order_id, order_number, old_status, new_status, changed_by_role, changed_at
        )
        SELECT id, order_id, order_number, old_status, new_status, changed_by_role, changed_at
        FROM restore_source.OrderStatusHistory;
      `);

      const deleteSequence = database.prepare('DELETE FROM sqlite_sequence WHERE name = ?');
      const restoreSequence = database.prepare(`
        INSERT INTO sqlite_sequence (name, seq)
        SELECT name, seq FROM restore_source.sqlite_sequence WHERE name = ?
      `);
      for (const table of Object.keys(requiredColumns)) {
        deleteSequence.run(table);
        restoreSequence.run(table);
      }

      const violations = database.pragma('foreign_key_check');
      if (violations.length) throw new Error('Відновлені записи порушують зовнішні ключі.');
    });
    restore();
  } finally {
    database.prepare('DETACH DATABASE restore_source').run();
  }

  const databaseFile = activeDatabaseFile;
  database.close();
  activeDatabase = openDatabase(databaseFile);
  initializeDatabase(activeDatabase);
}

export function resetDatabase() {
  const databaseFile = defaultDatabaseFile;
  if (activeDatabase && activeDatabase.open) activeDatabase.close();
  for (const suffix of ['', '-wal', '-shm']) {
    const file = `${databaseFile}${suffix}`;
    if (fs.existsSync(file)) fs.rmSync(file);
  }
  activeDatabaseFile = databaseFile;
  activeDatabase = openDatabase(databaseFile);
  initializeDatabase(activeDatabase);
  saveDatabaseSettings(databaseFile);
  return databaseFile;
}

export const sqlDirectoryPath = sqlDirectory;
