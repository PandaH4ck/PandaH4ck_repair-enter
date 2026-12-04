# ДОДАТКИ

Лістинги повністю відповідають вихідним файлам проєкту на момент підготовки записки. Службові файли бази даних, зібраний каталог `dist` і залежності `node_modules` не дублюються.

# ДОДАТОК А

## Схема SQLite, тестові дані, запити та контрольні сценарії

### Лістинг А.1 – backend/sql/01_schema.sql

```sql
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE Roles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  role_code TEXT NOT NULL,
  role_name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  CONSTRAINT uq_roles_code UNIQUE (role_code),
  CONSTRAINT uq_roles_name UNIQUE (role_name),
  CONSTRAINT ck_roles_code CHECK (length(trim(role_code)) > 0),
  CONSTRAINT ck_roles_name CHECK (length(trim(role_name)) > 0)
);

CREATE TABLE Clients (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT,
  discount_percent REAL NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_clients_phone UNIQUE (phone),
  CONSTRAINT ck_clients_name CHECK (length(trim(full_name)) > 0),
  CONSTRAINT ck_clients_phone CHECK (length(trim(phone)) > 0),
  CONSTRAINT ck_clients_discount CHECK (discount_percent BETWEEN 0 AND 100)
);

CREATE TABLE Masters (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  full_name TEXT NOT NULL,
  specialization TEXT NOT NULL,
  phone TEXT NOT NULL,
  hourly_rate REAL NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 1,
  CONSTRAINT uq_masters_phone UNIQUE (phone),
  CONSTRAINT ck_masters_name CHECK (length(trim(full_name)) > 0),
  CONSTRAINT ck_masters_specialization CHECK (length(trim(specialization)) > 0),
  CONSTRAINT ck_masters_hourly_rate CHECK (hourly_rate > 0),
  CONSTRAINT ck_masters_active CHECK (is_active IN (0, 1))
);

CREATE TABLE DeviceCategories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  category_name TEXT NOT NULL,
  warranty_months INTEGER NOT NULL DEFAULT 3,
  CONSTRAINT uq_device_categories_name UNIQUE (category_name),
  CONSTRAINT ck_device_categories_name CHECK (length(trim(category_name)) > 0),
  CONSTRAINT ck_device_categories_warranty CHECK (warranty_months >= 0)
);

CREATE TABLE Devices (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  client_id INTEGER NOT NULL,
  category_id INTEGER NOT NULL,
  brand TEXT NOT NULL,
  model TEXT NOT NULL,
  serial_number TEXT NOT NULL,
  external_condition TEXT NOT NULL DEFAULT '',
  CONSTRAINT uq_devices_serial UNIQUE (serial_number),
  CONSTRAINT fk_devices_client FOREIGN KEY (client_id) REFERENCES Clients (id) ON DELETE RESTRICT,
  CONSTRAINT fk_devices_category FOREIGN KEY (category_id) REFERENCES DeviceCategories (id) ON DELETE RESTRICT,
  CONSTRAINT ck_devices_brand CHECK (length(trim(brand)) > 0),
  CONSTRAINT ck_devices_model CHECK (length(trim(model)) > 0),
  CONSTRAINT ck_devices_serial CHECK (length(trim(serial_number)) > 0)
);

CREATE TABLE Parts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sku TEXT NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  purchase_price REAL NOT NULL DEFAULT 0,
  retail_price REAL NOT NULL DEFAULT 0,
  stock_qty INTEGER NOT NULL DEFAULT 0,
  CONSTRAINT uq_parts_sku UNIQUE (sku),
  CONSTRAINT ck_parts_sku CHECK (length(trim(sku)) > 0),
  CONSTRAINT ck_parts_name CHECK (length(trim(name)) > 0),
  CONSTRAINT ck_parts_category CHECK (length(trim(category)) > 0),
  CONSTRAINT ck_parts_purchase_price CHECK (purchase_price >= 0),
  CONSTRAINT ck_parts_retail_price CHECK (retail_price >= 0),
  CONSTRAINT ck_parts_stock CHECK (stock_qty >= 0)
);

CREATE TABLE RepairOrders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_number TEXT NOT NULL,
  device_id INTEGER NOT NULL,
  master_id INTEGER NOT NULL,
  problem_description TEXT NOT NULL,
  diagnosis TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Прийнято',
  work_cost REAL NOT NULL DEFAULT 0,
  total_cost REAL NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  completed_at TEXT,
  CONSTRAINT uq_repair_orders_number UNIQUE (order_number),
  CONSTRAINT fk_orders_device FOREIGN KEY (device_id) REFERENCES Devices (id) ON DELETE RESTRICT,
  CONSTRAINT fk_orders_master FOREIGN KEY (master_id) REFERENCES Masters (id) ON DELETE RESTRICT,
  CONSTRAINT ck_orders_number CHECK (length(trim(order_number)) > 0),
  CONSTRAINT ck_orders_problem CHECK (length(trim(problem_description)) > 0),
  CONSTRAINT ck_orders_status CHECK (status IN ('Прийнято', 'Діагностика', 'Очікує запчастини', 'В роботі', 'Готово', 'Видано', 'Скасовано')),
  CONSTRAINT ck_orders_work_cost CHECK (work_cost >= 0),
  CONSTRAINT ck_orders_total_cost CHECK (total_cost >= 0)
);

CREATE TABLE OrderParts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL,
  part_id INTEGER NOT NULL,
  quantity INTEGER NOT NULL,
  unit_price REAL NOT NULL,
  CONSTRAINT uq_order_parts_pair UNIQUE (order_id, part_id),
  CONSTRAINT fk_order_parts_order FOREIGN KEY (order_id) REFERENCES RepairOrders (id) ON DELETE CASCADE,
  CONSTRAINT fk_order_parts_part FOREIGN KEY (part_id) REFERENCES Parts (id) ON DELETE RESTRICT,
  CONSTRAINT ck_order_parts_quantity CHECK (quantity > 0),
  CONSTRAINT ck_order_parts_price CHECK (unit_price >= 0)
);

CREATE TABLE OrderStatusHistory (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL,
  order_number TEXT NOT NULL,
  old_status TEXT,
  new_status TEXT NOT NULL,
  changed_by_role TEXT NOT NULL DEFAULT 'Адміністратор',
  changed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_order_status_history_order FOREIGN KEY (order_id) REFERENCES RepairOrders (id) ON DELETE CASCADE,
  CONSTRAINT ck_order_status_history_old CHECK (old_status IS NULL OR old_status IN ('Прийнято', 'Діагностика', 'Очікує запчастини', 'В роботі', 'Готово', 'Видано', 'Скасовано')),
  CONSTRAINT ck_order_status_history_new CHECK (new_status IN ('Прийнято', 'Діагностика', 'Очікує запчастини', 'В роботі', 'Готово', 'Видано', 'Скасовано'))
);

CREATE INDEX idx_devices_client ON Devices (client_id);
CREATE INDEX idx_devices_category ON Devices (category_id);
CREATE INDEX idx_orders_device ON RepairOrders (device_id);
CREATE INDEX idx_orders_master ON RepairOrders (master_id);
CREATE INDEX idx_orders_status ON RepairOrders (status);
CREATE INDEX idx_orders_created ON RepairOrders (created_at);
CREATE INDEX idx_order_parts_order ON OrderParts (order_id);
CREATE INDEX idx_order_parts_part ON OrderParts (part_id);
CREATE INDEX idx_history_order ON OrderStatusHistory (order_id);
CREATE INDEX idx_history_order_number ON OrderStatusHistory (order_number);
CREATE INDEX idx_history_changed_at ON OrderStatusHistory (changed_at);
CREATE INDEX idx_devices_serial ON Devices (serial_number);
CREATE INDEX idx_clients_phone ON Clients (phone);
CREATE INDEX idx_clients_name ON Clients (full_name);
CREATE INDEX idx_orders_number ON RepairOrders (order_number);
CREATE INDEX idx_parts_name ON Parts (name);
```

### Лістинг А.2 – backend/sql/02_views_triggers.sql

```sql
CREATE VIEW v_orders_full AS
SELECT
  ro.id,
  ro.order_number,
  ro.device_id,
  ro.master_id,
  ro.problem_description,
  ro.diagnosis,
  ro.status,
  ro.work_cost,
  ro.total_cost,
  ro.created_at,
  ro.completed_at,
  d.client_id,
  c.full_name AS client_name,
  c.phone AS client_phone,
  c.email AS client_email,
  c.discount_percent,
  d.category_id,
  dc.category_name AS device_type,
  dc.warranty_months,
  d.brand,
  d.model,
  d.serial_number,
  d.external_condition,
  m.full_name AS master_name,
  m.specialization AS master_specialization,
  COALESCE(SUM(op.quantity * op.unit_price), 0) AS parts_cost,
  fn_warranty_until(ro.completed_at, dc.warranty_months) AS warranty_until
FROM RepairOrders AS ro
JOIN Devices AS d ON d.id = ro.device_id
JOIN Clients AS c ON c.id = d.client_id
JOIN DeviceCategories AS dc ON dc.id = d.category_id
JOIN Masters AS m ON m.id = ro.master_id
LEFT JOIN OrderParts AS op ON op.order_id = ro.id
GROUP BY ro.id;

CREATE VIEW v_masters_efficiency AS
SELECT
  m.id AS master_id,
  m.full_name,
  m.specialization,
  m.phone,
  m.hourly_rate,
  SUM(CASE WHEN ro.status IN ('Прийнято', 'Діагностика', 'Очікує запчастини', 'В роботі') THEN 1 ELSE 0 END) AS active_orders,
  SUM(CASE WHEN ro.status IN ('Готово', 'Видано') THEN 1 ELSE 0 END) AS completed_repairs,
  COALESCE(SUM(CASE WHEN ro.status IN ('Готово', 'Видано') THEN ro.total_cost ELSE 0 END), 0) AS total_revenue
FROM Masters AS m
LEFT JOIN RepairOrders AS ro ON ro.master_id = m.id
GROUP BY m.id;

CREATE TRIGGER trg_order_insert_history
AFTER INSERT ON RepairOrders
FOR EACH ROW
BEGIN
  UPDATE RepairOrders
  SET total_cost = fn_calc_total(
    NEW.work_cost,
    0,
    COALESCE((SELECT c.discount_percent FROM Devices AS d JOIN Clients AS c ON c.id = d.client_id WHERE d.id = NEW.device_id), 0)
  ),
  completed_at = CASE
    WHEN NEW.status IN ('Готово', 'Видано') THEN COALESCE(NEW.completed_at, CURRENT_TIMESTAMP)
    ELSE NEW.completed_at
  END
  WHERE id = NEW.id;

  INSERT INTO OrderStatusHistory (order_id, order_number, old_status, new_status)
  VALUES (NEW.id, NEW.order_number, NULL, NEW.status);
END;

CREATE TRIGGER trg_order_status_history
AFTER UPDATE OF status ON RepairOrders
FOR EACH ROW
WHEN NEW.status <> OLD.status
BEGIN
  INSERT INTO OrderStatusHistory (order_id, order_number, old_status, new_status)
  VALUES (NEW.id, NEW.order_number, OLD.status, NEW.status);

  UPDATE RepairOrders
  SET completed_at = CASE
    WHEN NEW.status IN ('Готово', 'Видано') THEN COALESCE(NEW.completed_at, CURRENT_TIMESTAMP)
    ELSE NEW.completed_at
  END
  WHERE id = NEW.id;
END;

CREATE TRIGGER trg_order_work_cost_total
AFTER UPDATE OF work_cost ON RepairOrders
FOR EACH ROW
BEGIN
  UPDATE RepairOrders
  SET total_cost = fn_calc_total(
    NEW.work_cost,
    COALESCE((SELECT SUM(quantity * unit_price) FROM OrderParts WHERE order_id = NEW.id), 0),
    COALESCE((SELECT c.discount_percent FROM Devices AS d JOIN Clients AS c ON c.id = d.client_id WHERE d.id = NEW.device_id), 0)
  )
  WHERE id = NEW.id;
END;

CREATE TRIGGER trg_order_parts_stock_before_update
BEFORE UPDATE OF part_id, quantity ON OrderParts
FOR EACH ROW
WHEN (
  NEW.part_id = OLD.part_id
  AND NEW.quantity > OLD.quantity
  AND COALESCE((SELECT stock_qty FROM Parts WHERE id = NEW.part_id), 0) < NEW.quantity - OLD.quantity
) OR (
  NEW.part_id <> OLD.part_id
  AND COALESCE((SELECT stock_qty FROM Parts WHERE id = NEW.part_id), 0) < NEW.quantity
)
BEGIN
  SELECT RAISE(ABORT, 'Недостатньо запчастин на складі');
END;

CREATE TRIGGER trg_order_parts_insert
AFTER INSERT ON OrderParts
FOR EACH ROW
BEGIN
  SELECT CASE
    WHEN COALESCE((SELECT stock_qty FROM Parts WHERE id = NEW.part_id), 0) < NEW.quantity
    THEN RAISE(ABORT, 'Недостатньо запчастин на складі')
  END;

  UPDATE Parts
  SET stock_qty = stock_qty - NEW.quantity
  WHERE id = NEW.part_id;

  UPDATE RepairOrders
  SET total_cost = fn_calc_total(
    work_cost,
    COALESCE((SELECT SUM(quantity * unit_price) FROM OrderParts WHERE order_id = NEW.order_id), 0),
    COALESCE((SELECT c.discount_percent FROM Devices AS d JOIN Clients AS c ON c.id = d.client_id WHERE d.id = device_id), 0)
  )
  WHERE id = NEW.order_id;
END;

CREATE TRIGGER trg_order_parts_update
AFTER UPDATE ON OrderParts
FOR EACH ROW
BEGIN
  UPDATE Parts
  SET stock_qty = stock_qty + OLD.quantity
  WHERE id = OLD.part_id;

  UPDATE Parts
  SET stock_qty = stock_qty - NEW.quantity
  WHERE id = NEW.part_id;

  UPDATE RepairOrders
  SET total_cost = fn_calc_total(
    work_cost,
    COALESCE((SELECT SUM(quantity * unit_price) FROM OrderParts WHERE order_id = OLD.order_id), 0),
    COALESCE((SELECT c.discount_percent FROM Devices AS d JOIN Clients AS c ON c.id = d.client_id WHERE d.id = device_id), 0)
  )
  WHERE id = OLD.order_id;

  UPDATE RepairOrders
  SET total_cost = fn_calc_total(
    work_cost,
    COALESCE((SELECT SUM(quantity * unit_price) FROM OrderParts WHERE order_id = NEW.order_id), 0),
    COALESCE((SELECT c.discount_percent FROM Devices AS d JOIN Clients AS c ON c.id = d.client_id WHERE d.id = device_id), 0)
  )
  WHERE id = NEW.order_id AND NEW.order_id <> OLD.order_id;
END;

CREATE TRIGGER trg_order_parts_delete
AFTER DELETE ON OrderParts
FOR EACH ROW
BEGIN
  UPDATE Parts
  SET stock_qty = stock_qty + OLD.quantity
  WHERE id = OLD.part_id;

  UPDATE RepairOrders
  SET total_cost = fn_calc_total(
    work_cost,
    COALESCE((SELECT SUM(quantity * unit_price) FROM OrderParts WHERE order_id = OLD.order_id), 0),
    COALESCE((SELECT c.discount_percent FROM Devices AS d JOIN Clients AS c ON c.id = d.client_id WHERE d.id = device_id), 0)
  )
  WHERE id = OLD.order_id;
END;

CREATE TRIGGER trg_client_discount_recalculate
AFTER UPDATE OF discount_percent ON Clients
FOR EACH ROW
BEGIN
  UPDATE RepairOrders
  SET total_cost = fn_calc_total(
    work_cost,
    COALESCE((SELECT SUM(op.quantity * op.unit_price) FROM OrderParts AS op WHERE op.order_id = RepairOrders.id), 0),
    NEW.discount_percent
  )
  WHERE device_id IN (SELECT id FROM Devices WHERE client_id = NEW.id);
END;
```

### Лістинг А.3 – backend/sql/03_seed.sql

```sql
INSERT OR IGNORE INTO Roles (id, role_code, role_name, description) VALUES
  (1, 'admin', 'Адміністратор', 'Повний доступ до керування майстернею та базою даних'),
  (2, 'master', 'Майстер', 'Робота із замовленнями та використаними запчастинами'),
  (3, 'reception', 'Приймальник', 'Реєстрація клієнтів, пристроїв і замовлень');

INSERT OR IGNORE INTO DeviceCategories (id, category_name, warranty_months) VALUES
  (1, 'Ноутбук', 3),
  (2, 'Системний блок', 3),
  (3, 'Монітор', 3),
  (4, 'Моноблок', 3),
  (5, 'Відеокарта', 3);

INSERT INTO Masters (id, full_name, specialization, phone, hourly_rate, is_active) VALUES
  (1, 'Коваленко Олександр Ігорович', 'Ремонт ноутбуків та BGA-пайка', '+38 (067) 412-89-01', 650, 1),
  (2, 'Бондаренко Дмитро Сергійович', 'Системні блоки та відеокарти', '+38 (050) 934-12-45', 600, 1),
  (3, 'Мельник Ірина Василівна', 'Діагностика та програмне забезпечення', '+38 (063) 781-55-19', 450, 1),
  (4, 'Ткаченко Андрій Петрович', 'Монітори та блоки живлення', '+38 (097) 215-64-88', 550, 1),
  (5, 'Савченко Максим Олегович', 'Апгрейд та профілактика охолодження', '+38 (066) 509-33-72', 500, 1);

INSERT INTO Clients (id, full_name, phone, email, discount_percent, created_at) VALUES
  (1, 'Шевченко Тарас Миколайович', '+38 (067) 111-22-33', 't.shevchenko@ukr.net', 10, '2026-09-12 10:00:00'),
  (2, 'Кравчук Олена Вікторівна', '+38 (050) 234-56-78', 'olena.kravchuk@gmail.com', 5, '2026-10-03 10:00:00'),
  (3, 'Мороз Артем Володимирович', '+38 (093) 345-67-89', 'artem.moroz@dev.ua', 15, '2026-10-18 10:00:00'),
  (4, 'Лисенко Наталія Олександрівна', '+38 (097) 456-78-90', 'n.lysenko@outlook.com', 0, '2026-11-01 10:00:00'),
  (5, 'Гончаренко Владислав Іванович', '+38 (066) 567-89-01', 'vlad.gonch@gmail.com', 5, '2026-11-08 10:00:00'),
  (6, 'Поліщук Світлана Юріївна', '+38 (068) 678-90-12', 's.polishchuk@meta.ua', 0, '2026-11-15 10:00:00'),
  (7, 'Демченко Ростислав Андрійович', '+38 (095) 789-01-23', 'rost.dem@gmail.com', 10, '2026-11-21 10:00:00'),
  (8, 'Захарченко Катерина Борисівна', '+38 (073) 890-12-34', 'k.zakhar@icloud.com', 0, '2026-11-27 10:00:00');

INSERT INTO Devices (id, client_id, category_id, brand, model, serial_number, external_condition) VALUES
  (1, 1, 1, 'Lenovo', 'Legion 5 15ACH6H', 'PF3K92LM', 'Незначні потертості кришки, без сколів'),
  (2, 1, 3, 'Dell', 'UltraSharp U2723QE', 'CN-0V892-74261', 'Ідеальний стан, комплектний блок живлення'),
  (3, 2, 1, 'Apple', 'MacBook Air 13 M1', 'C02F941TQ6L4', 'Вм’ятина на правому куті корпусу'),
  (4, 3, 2, 'Custom', 'Workstation Ryzen 9 / RTX 4070', 'WS-2025-8841', 'Корпус без пошкоджень'),
  (5, 3, 5, 'ASUS', 'ROG Strix RTX 3080 10GB', 'M9YVCM041298', 'Сліди пилу на радіаторі'),
  (6, 4, 1, 'ASUS', 'ROG Strix G15 G513', 'N4NRKD019482', 'Відсутня одна гумова ніжка'),
  (7, 5, 1, 'Acer', 'Nitro 5 AN515-57', 'NHQESEU004192', 'Затерті клавіші WASD'),
  (8, 6, 4, 'HP', 'Pavilion 24-ca1000ua', '8CC23910KP', 'Без зовнішніх пошкоджень'),
  (9, 7, 2, 'ARTLINE', 'Gaming X55 v31', 'ART-992104', 'Подряпини на бічній кришці'),
  (10, 8, 1, 'Dell', 'XPS 13 9310', '7H92KQ3', 'Стан нового пристрою');

INSERT INTO Parts (id, sku, name, category, purchase_price, retail_price, stock_qty) VALUES
  (1, 'SSD-KC3000-1T', 'SSD NVMe 1TB Kingston KC3000 PCIe 4.0', 'Накопичувачі', 2950, 3750, 8),
  (2, 'RAM-D4-16G-KF', 'Оперативна пам’ять DDR4 16GB 3200MHz Kingston Fury', 'Оперативна пам’ять', 1350, 1850, 10),
  (3, 'RAM-D5-16G-CR', 'Оперативна пам’ять DDR5 16GB 4800MHz Crucial', 'Оперативна пам’ять', 1800, 2400, 5),
  (4, 'TIM-PTM7950', 'Термоінтерфейс Honeywell PTM7950', 'Охолодження', 320, 550, 17),
  (5, 'FAN-LEN-L5', 'Кулер Lenovo Legion 5 для процесора та відеокарти', 'Охолодження', 950, 1450, 3),
  (6, 'DC-LEN-SLIM', 'Роз’єм живлення DC-Jack Lenovo Slim Tip', 'Роз’єми та шлейфи', 180, 420, 8),
  (7, 'LCD-156-144HZ', 'Матриця 15,6 дюйма FHD IPS 144Hz', 'Екрани та матриці', 2800, 3900, 3),
  (8, 'BAT-L19C4PC1', 'Акумуляторна батарея Lenovo 80Wh', 'Акумулятори', 1950, 2700, 4),
  (9, 'PSU-650W-GLD', 'Блок живлення Chieftec 650W 80+ Gold', 'Живлення', 2400, 3200, 3),
  (10, 'TPAD-GELID-15', 'Термопрокладки Gelid GP-Extreme 1,5 мм', 'Охолодження', 290, 480, 12),
  (11, 'KBD-ACER-N5', 'Клавіатура Acer Nitro 5 з червоним підсвічуванням', 'Корпусні деталі', 780, 1250, 1),
  (12, 'IC-TPS51225', 'ШІМ-контролер TPS51225C QFN-20', 'Мікросхеми', 210, 490, 7);

INSERT INTO RepairOrders (id, order_number, device_id, master_id, problem_description, diagnosis, status, work_cost, created_at, completed_at) VALUES
  (1, 'ORD-2026-001', 1, 1, 'Сильно гріється під навантаженням, тротлінг у іграх, шумить вентилятор.', 'Виконано чистку, заміну кулера та нанесення PTM7950.', 'Видано', 950, '2026-11-18 10:15:00', '2026-11-19 16:40:00'),
  (2, 'ORD-2026-002', 3, 1, 'Не заряджається через порт Thunderbolt, періодично пропадає контакт.', 'Відновлено контактну групу USB-C.', 'Готово', 1400, '2026-11-22 12:30:00', '2026-11-24 15:10:00'),
  (3, 'ORD-2026-003', 4, 2, 'Встановлення додаткового NVMe накопичувача на 1TB.', 'Накопичувач встановлено, виконано стрес-тест.', 'Видано', 500, '2026-11-23 14:05:00', '2026-11-23 17:20:00'),
  (4, 'ORD-2026-004', 5, 2, 'Температура відеокарти сягає 104°C, вентилятори працюють на повну.', 'Потрібна заміна термопрокладок та термопасти.', 'В роботі', 1100, '2026-11-26 11:20:00', NULL),
  (5, 'ORD-2026-005', 6, 1, 'Пошкоджена матриця ноутбука, потрібна заміна.', 'Підібрано сумісну матрицю, очікуємо постачання.', 'Очікує запчастини', 900, '2026-11-27 09:50:00', NULL),
  (6, 'ORD-2026-006', 7, 5, 'Не працюють клавіші після потрапляння рідини.', 'Перевіряється клавіатурний модуль.', 'Діагностика', 350, '2026-11-28 11:25:00', NULL),
  (7, 'ORD-2026-007', 8, 3, 'Повільно працює система, потрібне обслуговування.', 'Очищено систему та оптимізовано автозапуск.', 'Готово', 750, '2026-11-29 15:40:00', NULL),
  (8, 'ORD-2026-008', 9, 4, 'Комп’ютер вимикається під час запуску ігор.', 'Перевіряється блок живлення.', 'Діагностика', 400, '2026-12-01 09:30:00', NULL),
  (9, 'ORD-2026-009', 10, 3, 'Швидко розряджається батарея та здувся тачпад.', '', 'Прийнято', 0, '2026-12-01 13:50:00', NULL),
  (10, 'ORD-2026-010', 2, 4, 'На екрані монітора з’являються горизонтальні смуги.', '', 'Прийнято', 0, '2026-12-01 14:20:00', NULL);

INSERT INTO OrderParts (id, order_id, part_id, quantity, unit_price) VALUES
  (1, 1, 5, 1, 1450),
  (2, 1, 4, 1, 550),
  (3, 3, 1, 1, 3750),
  (4, 4, 4, 1, 550),
  (5, 4, 10, 1, 480),
  (6, 5, 7, 1, 3900),
  (7, 6, 2, 1, 1850),
  (8, 6, 4, 1, 550),
  (9, 7, 12, 1, 490);

```

### Лістинг А.4 – backend/sql/04_queries_and_explain.sql

```sql
-- 1. Повний реєстр замовлень з клієнтами, пристроями та майстрами.
SELECT order_number, client_name, client_phone, device_type, brand, model, master_name, status, total_cost
FROM v_orders_full
ORDER BY created_at DESC;

-- 2. Активні замовлення з діагностикою та використаними комплектуючими.
SELECT ro.order_number, ro.status, p.sku, p.name, op.quantity, op.unit_price
FROM RepairOrders AS ro
JOIN OrderParts AS op ON op.order_id = ro.id
JOIN Parts AS p ON p.id = op.part_id
WHERE ro.status IN ('Діагностика', 'В роботі', 'Очікує запчастини')
ORDER BY ro.created_at DESC;

-- 3. Кількість замовлень і середній чек за майстрами.
SELECT m.full_name, COUNT(ro.id) AS order_count, ROUND(AVG(ro.total_cost), 2) AS average_total
FROM Masters AS m
LEFT JOIN RepairOrders AS ro ON ro.master_id = m.id
GROUP BY m.id
HAVING COUNT(ro.id) >= 1
ORDER BY order_count DESC;

-- 4. Клієнти щонайменше з двома пристроями.
SELECT c.full_name, COUNT(d.id) AS device_count
FROM Clients AS c
JOIN Devices AS d ON d.client_id = c.id
GROUP BY c.id
HAVING COUNT(d.id) >= 2;

-- 5. Замовлення, сума робіт і запчастин яких перевищує середню суму замовлення.
SELECT order_number, total_cost
FROM RepairOrders
WHERE total_cost > (SELECT AVG(total_cost) FROM RepairOrders)
ORDER BY total_cost DESC;

-- 6. Пошук пристрою за серійним номером.
SELECT d.id, c.full_name, dc.category_name, d.brand, d.model, d.serial_number
FROM Devices AS d
JOIN Clients AS c ON c.id = d.client_id
JOIN DeviceCategories AS dc ON dc.id = d.category_id
WHERE d.serial_number = 'PF3K92LM';

-- 7. Запчастини, залишок яких не перевищує три одиниці.
SELECT sku, name, category, stock_qty
FROM Parts
WHERE stock_qty < 3
ORDER BY stock_qty, sku;

-- 8. Клієнти, які ще не реєстрували ремонт.
SELECT c.id, c.full_name, c.phone
FROM Clients AS c
WHERE NOT EXISTS (
  SELECT 1
  FROM Devices AS d
  JOIN RepairOrders AS ro ON ro.device_id = d.id
  WHERE d.client_id = c.id
);

-- 9. Ранжування майстрів за виручкою.
SELECT full_name, completed_repairs, total_revenue,
  DENSE_RANK() OVER (ORDER BY total_revenue DESC) AS revenue_rank
FROM v_masters_efficiency;

-- 10. CTE для щомісячної кількості замовлень і виручки.
WITH monthly_orders AS (
  SELECT substr(created_at, 1, 7) AS month_key, COUNT(*) AS order_count,
    SUM(CASE WHEN status = 'Видано' THEN total_cost ELSE 0 END) AS issued_revenue
  FROM RepairOrders
  GROUP BY substr(created_at, 1, 7)
)
SELECT month_key, order_count, issued_revenue
FROM monthly_orders
ORDER BY month_key;

-- 11. UNION: телефони клієнтів і майстрів у спільному переліку контактів.
SELECT full_name, phone, 'Клієнт' AS contact_type FROM Clients
UNION
SELECT full_name, phone, 'Майстер' AS contact_type FROM Masters
ORDER BY contact_type, full_name;

-- 12. Історія змін етапу ремонту для вибраного замовлення.
SELECT ro.order_number, h.old_status, h.new_status, h.changed_by_role, h.changed_at
FROM OrderStatusHistory AS h
JOIN RepairOrders AS ro ON ro.id = h.order_id
WHERE ro.order_number = 'ORD-2026-001'
ORDER BY h.changed_at;

-- 13. Гарантійний строк завершених ремонтів.
SELECT order_number, client_name, device_type, warranty_until
FROM v_orders_full
WHERE completed_at IS NOT NULL;

-- План пошуку серійного номера перед індексуванням:
DROP INDEX IF EXISTS idx_devices_serial;
DROP INDEX IF EXISTS idx_devices_serial_explain;
EXPLAIN QUERY PLAN
SELECT id, client_id, brand, model FROM Devices WHERE serial_number = 'PF3K92LM';

-- План пошуку серійного номера після створення idx_devices_serial:
CREATE INDEX idx_devices_serial_explain ON Devices (serial_number);
EXPLAIN QUERY PLAN
SELECT id, client_id, brand, model FROM Devices WHERE serial_number = 'PF3K92LM';
DROP INDEX idx_devices_serial_explain;
CREATE INDEX idx_devices_serial ON Devices (serial_number);

-- План пошуку активних замовлень до індексу статусу:
DROP INDEX IF EXISTS idx_orders_status;
DROP INDEX IF EXISTS idx_orders_status_explain;
EXPLAIN QUERY PLAN
SELECT id, order_number FROM RepairOrders WHERE status = 'В роботі';

-- План того самого запиту після індексування статусу:
CREATE INDEX idx_orders_status_explain ON RepairOrders (status);
EXPLAIN QUERY PLAN
SELECT id, order_number FROM RepairOrders WHERE status = 'В роботі';

DROP INDEX IF EXISTS idx_orders_status_explain;
CREATE INDEX idx_orders_status ON RepairOrders (status);
```

### Лістинг А.5 – backend/sql/05_tests.sql

```sql
-- Контрольні запити для перевірки обмежень і процедур бази даних.
SELECT 'Кількість ролей дорівнює трьом' AS перевірка, COUNT(*) = 3 AS успішно FROM Roles;
SELECT 'Кількість майстрів дорівнює п’яти' AS перевірка, COUNT(*) = 5 AS успішно FROM Masters;
SELECT 'Кількість клієнтів дорівнює восьми' AS перевірка, COUNT(*) = 8 AS успішно FROM Clients;
SELECT 'Кількість пристроїв дорівнює десяти' AS перевірка, COUNT(*) = 10 AS успішно FROM Devices;
SELECT 'Кількість замовлень дорівнює десяти' AS перевірка, COUNT(*) = 10 AS успішно FROM RepairOrders;
SELECT 'Кількість використаних запчастин дорівнює дев’яти' AS перевірка, COUNT(*) = 9 AS успішно FROM OrderParts;
SELECT 'Для кожного замовлення є початковий запис історії' AS перевірка,
  (SELECT COUNT(*) FROM OrderStatusHistory) = (SELECT COUNT(*) FROM RepairOrders) AS успішно;
SELECT 'Складські залишки не від’ємні' AS перевірка,
  NOT EXISTS (SELECT 1 FROM Parts WHERE stock_qty < 0) AS успішно;
SELECT 'Загальна сума розрахована з урахуванням знижки' AS перевірка,
  fn_calc_total(1000, 500, 10) = 1350 AS успішно;
SELECT 'Гарантійний строк збільшується на місяці' AS перевірка,
  fn_warranty_until('2026-01-15', 3) = '2026-04-15' AS успішно;
```

# ДОДАТОК Б

## Вихідні лістинги серверної, клієнтської та конфігураційної частин

### Лістинг Б.1 – backend/src/database.js

```js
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
```

### Лістинг Б.2 – backend/src/workshop-service.js

```js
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
```

### Лістинг Б.3 – backend/src/server.js

```js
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
```

### Лістинг Б.4 – backend/src/reset-db.js

```js
import { resetDatabase } from './database.js';

const databaseFile = resetDatabase();
console.log(`Порожню базу даних створено. Робочі таблиці готові до заповнення: ${databaseFile}`);
```

### Лістинг Б.5 – backend/test/database.test.js

```js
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
```

### Лістинг Б.6 – frontend/src/api.js

```js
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
```

### Лістинг Б.7 – frontend/src/data.js

```js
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
```

### Лістинг Б.8 – frontend/src/main.jsx

```jsx
import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './global.css';

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
```

### Лістинг Б.9 – frontend/src/App.jsx

```jsx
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
```

### Лістинг Б.10 – frontend/src/App.module.css

```css
.appShell {
  display: flex;
  min-height: 100vh;
  background: #eaeff5;
}

/* Левое меню — светлое, в стиле классических Service Desk */
.sidebar {
  position: fixed;
  z-index: 20;
  inset: 0 auto 0 0;
  display: flex;
  width: 260px;
  flex-direction: column;
  border-right: 1px solid #c8d3e0;
  background: #f7f9fc;
}

.brand {
  display: flex;
  min-height: 76px;
  align-items: center;
  gap: 12px;
  padding: 14px 16px 14px 18px;
  border-bottom: 1px solid #c8d3e0;
  background: #fff;
}

.brandMark {
  display: grid;
  width: 40px;
  height: 40px;
  flex: 0 0 auto;
  place-items: center;
  border: 1px solid #094a8c;
  border-radius: 3px;
  color: #fff;
  background: linear-gradient(180deg, #1971c2 0%, #0b5cad 100%);
  box-shadow: inset 0 1px 0 rgb(255 255 255 / 22%);
  font-size: 20px;
  font-weight: 800;
}

.brandText {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 2px;
}

.brandText strong {
  color: #0f172a;
  font-size: 14px;
  font-weight: 700;
  line-height: 1.2;
}

.brandText small {
  color: #64748b;
  font-size: 12px;
}

.navigation {
  padding: 16px 0;
  overflow-y: auto;
}

.navGroup + .navGroup {
  margin-top: 18px;
  padding-top: 14px;
  border-top: 1px solid #e2e8f0;
}

.navLabel {
  display: block;
  padding: 0 18px 8px;
  color: #64748b;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.navItem {
  display: flex;
  width: 100%;
  min-height: 44px;
  align-items: center;
  gap: 11px;
  padding: 10px 18px;
  border: 0;
  border-left: 3px solid transparent;
  color: #334155;
  background: transparent;
  cursor: pointer;
  font-size: 14px;
  font-weight: 500;
  text-align: left;
  transition:
    background 0.12s ease,
    color 0.12s ease;
}

.navItem:hover {
  color: #0b5cad;
  background: #edf3fa;
}

.navItemActive {
  border-left-color: #0b5cad;
  color: #0b5cad;
  background: #e4effa;
  font-weight: 700;
}

/* Основная область */
.mainColumn {
  width: calc(100% - 260px);
  min-height: 100vh;
  margin-left: 260px;
}

.topbar {
  position: sticky;
  z-index: 10;
  top: 0;
  display: flex;
  min-height: 64px;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 0 32px;
  border-bottom: 1px solid #c8d3e0;
  background: #fff;
  box-shadow: 0 1px 3px rgb(15 23 42 / 5%);
}

.breadcrumb {
  display: flex;
  align-items: center;
  gap: 8px;
  color: #64748b;
  font-size: 14px;
}

.breadcrumb strong {
  color: #0f172a;
  font-weight: 700;
}

.topbarActions {
  display: flex;
  align-items: center;
  gap: 14px;
}

.connection {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 6px 10px;
  border: 1px solid #cbd5e1;
  border-radius: 3px;
  color: #475569;
  background: #f8fafc;
  font-size: 13px;
  font-weight: 500;
}

.connection i,
.dataSource i {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #f59e0b;
}

.connectionLive i,
.dataSource i {
  background: #16a34a;
}

.rolePicker {
  display: flex;
  align-items: center;
  gap: 8px;
  color: #475569;
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;
}

.rolePicker select {
  height: 38px;
  min-width: 155px;
  padding: 0 10px;
  border: 1px solid #b8c4d4;
  border-radius: 3px;
  color: #0f172a;
  background: #fff;
  box-shadow: inset 0 1px 2px rgb(15 23 42 / 5%);
  font-size: 14px;
}

/* Тактильные кнопки в стиле 2018-2020 CRM */
.button {
  display: inline-flex;
  min-height: 38px;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 8px 14px;
  border: 1px solid #b8c4d4;
  border-radius: 3px;
  color: #1e293b;
  background: linear-gradient(180deg, #fff 0%, #f1f5f9 100%);
  box-shadow: 0 1px 2px rgb(15 23 42 / 5%);
  cursor: pointer;
  font-size: 14px;
  font-weight: 600;
  line-height: 1.2;
  white-space: nowrap;
}

.button:hover {
  border-color: #94a3b8;
  background: linear-gradient(180deg, #f8fafc 0%, #e2e8f0 100%);
}

.buttonPrimary {
  border-color: #094a8c;
  color: #fff;
  background: linear-gradient(180deg, #1971c2 0%, #0b5cad 100%);
  box-shadow:
    inset 0 1px 0 rgb(255 255 255 / 20%),
    0 1px 2px rgb(15 23 42 / 10%);
}

.buttonPrimary:hover {
  border-color: #073b70;
  color: #fff;
  background: linear-gradient(180deg, #1562aa 0%, #094d92 100%);
}

.buttonDanger {
  border-color: #f87171;
  color: #b91c1c;
  background: linear-gradient(180deg, #fff 0%, #fef2f2 100%);
}

.buttonDanger:hover {
  border-color: #ef4444;
  background: #fee2e2;
}

.iconButton {
  display: inline-grid;
  width: 38px;
  height: 38px;
  flex: 0 0 auto;
  place-items: center;
  padding: 0;
  border: 1px solid #b8c4d4;
  border-radius: 3px;
  color: #475569;
  background: linear-gradient(180deg, #fff 0%, #f1f5f9 100%);
  cursor: pointer;
}

.iconButton:hover {
  border-color: #0b5cad;
  color: #0b5cad;
  background: #eff6ff;
}

.workspace {
  width: 100%;
  padding: 26px 32px 44px;
}

.pageHeading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  margin-bottom: 20px;
}

.pageHeading h1 {
  margin: 2px 0 4px;
  color: #0f172a;
  font-size: 25px;
  font-weight: 700;
  letter-spacing: -0.3px;
}

.pageHeading p {
  margin: 0;
  color: #475569;
  font-size: 14px;
}

.eyebrow {
  color: #0b5cad;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

/* KPI карточки */
.kpiGrid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
  margin-bottom: 20px;
}

.kpiCard {
  position: relative;
  display: flex;
  flex-direction: column;
  padding: 18px 20px 16px;
  border: 1px solid #c8d3e0;
  border-radius: 3px;
  background: #fff;
  box-shadow: 0 1px 3px rgb(15 23 42 / 5%);
}

.kpiCard::before {
  position: absolute;
  inset: 0 0 auto;
  height: 3px;
  background: #0b5cad;
  content: '';
}

.kpiViolet::before {
  background: #6d28d9;
}
.kpiGreen::before {
  background: #059669;
}
.kpiAmber::before {
  background: #d97706;
}

.kpiIcon {
  position: absolute;
  top: 16px;
  right: 16px;
  display: grid;
  width: 34px;
  height: 34px;
  place-items: center;
  border: 1px solid #cbd5e1;
  border-radius: 3px;
  color: #0b5cad;
  background: #f1f5f9;
}

.kpiLabel {
  margin-bottom: 8px;
  color: #475569;
  font-size: 14px;
  font-weight: 600;
}

.kpiCard > strong {
  color: #0f172a;
  font-size: 26px;
  font-weight: 700;
  line-height: 1.15;
}

.kpiCard small {
  margin-top: 6px;
  color: #64748b;
  font-size: 13px;
}

/* Панели и тулбар */
.panel {
  border: 1px solid #c8d3e0;
  border-radius: 3px;
  background: #fff;
  box-shadow: 0 1px 3px rgb(15 23 42 / 5%);
}

.toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  padding: 14px 16px;
  border-bottom: 1px solid #c8d3e0;
  background: #f8fafc;
}

.searchBox {
  display: flex;
  min-width: 240px;
  height: 40px;
  flex: 1;
  align-items: center;
  gap: 9px;
  padding: 0 12px;
  border: 1px solid #b8c4d4;
  border-radius: 3px;
  color: #64748b;
  background: #fff;
  box-shadow: inset 0 1px 2px rgb(15 23 42 / 5%);
}

.searchBox:focus-within {
  border-color: #0b5cad;
}

.searchBox input {
  width: 100%;
  min-width: 0;
  padding: 0;
  border: 0;
  outline: 0;
  color: #0f172a;
  background: transparent;
  font-size: 14px;
}

.toolbar select,
.field select,
.addPartRow select,
.field input,
.field textarea {
  width: 100%;
  min-height: 40px;
  padding: 8px 12px;
  border: 1px solid #b8c4d4;
  border-radius: 3px;
  outline: none;
  color: #0f172a;
  background-color: #fff;
  box-shadow: inset 0 1px 2px rgb(15 23 42 / 4%);
  font-size: 14px;
}

.toolbar > select {
  width: auto;
  min-width: 175px;
}

.viewSwitch {
  display: flex;
  padding: 2px;
  border: 1px solid #b8c4d4;
  border-radius: 3px;
  background: #e2e8f0;
}

.viewSwitch button {
  display: flex;
  min-height: 34px;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border: 0;
  border-radius: 2px;
  color: #475569;
  background: transparent;
  cursor: pointer;
  font-size: 13px;
  font-weight: 600;
}

.viewSwitch .viewActive {
  color: #0b5cad;
  background: #fff;
  box-shadow: 0 1px 2px rgb(15 23 42 / 12%);
}

/* Таблицы с зеброй и чёткой шапкой */
.tableScroll {
  width: 100%;
  overflow-x: auto;
}

.dataTable {
  width: 100%;
  border-collapse: collapse;
  color: #1e293b;
  font-size: 14px;
  text-align: left;
}

.dataTable th {
  padding: 13px 16px;
  border-bottom: 2px solid #cbd5e1;
  color: #334155;
  background: #eef2f7;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  white-space: nowrap;
}

.dataTable td {
  padding: 14px 16px;
  border-bottom: 1px solid #e2e8f0;
  vertical-align: middle;
}

.dataTable tbody tr:nth-child(even) {
  background: #fafbfd;
}

.dataTable tbody tr {
  cursor: pointer;
  transition: background 0.1s ease;
}

.dataTable tbody tr:hover {
  background: #e8f2fc;
}

.dataTable td strong,
.dataTable td small {
  display: block;
}

.dataTable td strong {
  color: #0f172a;
  font-size: 14px;
  font-weight: 600;
}

.dataTable td small {
  margin-top: 3px;
  color: #64748b;
  font-size: 13px;
}

.mono,
.monoOrder {
  font-family: Consolas, 'JetBrains Mono', monospace;
  font-size: 13px;
}

.monoOrder {
  color: #0b5cad;
  font-weight: 700;
}

.alignRight {
  text-align: right !important;
}

.numeric {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

/* Бейджи статусов */
.statusBadge {
  display: inline-flex;
  min-height: 26px;
  align-items: center;
  gap: 6px;
  padding: 3px 9px;
  border: 1px solid #cbd5e1;
  border-radius: 3px;
  color: #334155;
  background: #f1f5f9;
  font-size: 12px;
  font-weight: 700;
  white-space: nowrap;
}

.statusBadge i {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
}

.neutral {
  border-color: #cbd5e1;
  color: #334155;
  background: #f1f5f9;
}
.violet {
  border-color: #c4b5fd;
  color: #5b21b6;
  background: #f5f3ff;
}
.amber {
  border-color: #fcd34d;
  color: #92400e;
  background: #fffbeb;
}
.blue {
  border-color: #93c5fd;
  color: #0b5cad;
  background: #eff6ff;
}
.green {
  border-color: #6ee7b7;
  color: #065f46;
  background: #ecfdf5;
}
.teal {
  border-color: #5eead4;
  color: #115e59;
  background: #f0fdfa;
}
.red {
  border-color: #fda4af;
  color: #9f1239;
  background: #fff1f2;
}

/* Канбан-дошка */
.kanban {
  display: grid;
  min-height: 480px;
  grid-template-columns: repeat(5, minmax(220px, 1fr));
  gap: 12px;
  padding: 16px;
  overflow-x: auto;
  background: #f4f7fb;
}

.kanbanColumn {
  padding: 10px;
  border: 1px solid #cbd5e1;
  border-radius: 3px;
  background: #eef2f7;
}

.kanbanColumn > header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 4px 4px 10px;
  color: #1e293b;
  font-size: 14px;
}

.kanbanColumn > header span {
  display: inline-grid;
  min-width: 24px;
  height: 24px;
  place-items: center;
  border: 1px solid #cbd5e1;
  border-radius: 3px;
  color: #334155;
  background: #fff;
  font-size: 12px;
  font-weight: 700;
}

.kanbanCard {
  display: flex;
  width: 100%;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 10px;
  padding: 12px;
  border: 1px solid #cbd5e1;
  border-radius: 3px;
  background: #fff;
  box-shadow: 0 1px 2px rgb(15 23 42 / 5%);
  cursor: pointer;
  text-align: left;
}

.kanbanCard:hover {
  border-color: #0b5cad;
}

.kanbanCard > strong {
  color: #0f172a;
  font-size: 14px;
}

.kanbanCard > span:not(.monoOrder) {
  color: #475569;
  font-size: 13px;
}

.kanbanCard > div {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding-top: 6px;
  border-top: 1px solid #f1f5f9;
}

.kanbanCard > div > b {
  color: #0f172a;
  font-size: 14px;
}

.kanbanEmpty {
  padding: 20px 8px;
  color: #64748b;
  font-size: 13px;
  text-align: center;
}

.kanbanAdd {
  display: flex;
  width: 100%;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 10px;
  border: 1px dashed #94a3b8;
  border-radius: 3px;
  color: #334155;
  background: #fff;
  cursor: pointer;
  font-size: 13px;
  font-weight: 600;
}

.kanbanAdd:hover {
  border-color: #0b5cad;
  color: #0b5cad;
  background: #eff6ff;
}

/* Модальные окна и 2-колоночный редактор заказа */
.modalBackdrop {
  position: fixed;
  z-index: 50;
  inset: 0;
  display: grid;
  place-items: center;
  padding: 20px;
  overflow-y: auto;
  background: rgb(15 23 42 / 35%);
}

.modal {
  width: min(100%, 600px);
  max-height: calc(100vh - 40px);
  overflow-y: auto;
  border: 1px solid #94a3b8;
  border-radius: 3px;
  background: #fff;
  box-shadow: 0 12px 32px rgb(15 23 42 / 22%);
}

.modalWide {
  width: min(100%, 880px);
}

.modalHeader {
  position: sticky;
  z-index: 2;
  top: 0;
  display: flex;
  min-height: 56px;
  align-items: center;
  justify-content: space-between;
  padding: 0 20px;
  border-bottom: 1px solid #cbd5e1;
  background: #f8fafc;
}

.modalHeader h2 {
  margin: 0;
  color: #0f172a;
  font-size: 18px;
  font-weight: 700;
}

.modalBody {
  padding: 20px;
}

.confirmBody {
  padding: 16px 20px 20px;
}

.confirmBody p {
  margin: 0 0 20px;
  color: #334155;
  font-size: 15px;
  line-height: 1.5;
}

.confirmBody .modalFooter {
  margin: 0 -20px -20px;
}

.orderModalToolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 20px;
  border-bottom: 1px solid #cbd5e1;
  background: #fff;
}

.orderTabs,
.orderModalActions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.orderTabs button {
  height: 38px;
  padding: 0 14px;
  border: 0;
  border-bottom: 2px solid transparent;
  color: #475569;
  background: transparent;
  cursor: pointer;
  font-size: 14px;
  font-weight: 600;
}

.orderTabs .orderTabActive {
  border-bottom-color: #0b5cad;
  color: #0b5cad;
}

.orderEditorContent {
  padding: 20px;
}

/* 2 колонки внутри модального окна заказа */
.orderEditorContent .inspector {
  display: grid;
  grid-template-columns: 1.1fr 1fr;
  column-gap: 24px;
  align-items: start;
}

.orderEditorContent .inspectorHeader {
  display: none;
}

.orderEditorContent .inspectorClient,
.orderEditorContent .deviceBlock,
.orderEditorContent > .inspector > .field {
  grid-column: 1;
}

.orderEditorContent .partsSection,
.orderEditorContent .totalBox,
.orderEditorContent .inspectorActions {
  grid-column: 2;
}

.orderEditorContent .partsSection {
  grid-row: 1 / span 3;
  margin-top: 0;
}

.inspectorClient {
  display: flex;
  align-items: center;
  gap: 12px;
  padding-bottom: 14px;
}

.avatar {
  display: grid;
  width: 42px;
  height: 42px;
  flex: 0 0 auto;
  place-items: center;
  border: 1px solid #93c5fd;
  border-radius: 3px;
  color: #0b5cad;
  background: #eff6ff;
  font-size: 15px;
  font-weight: 700;
}

.inspectorClient > div:last-child {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 2px;
}

.inspectorClient strong {
  color: #0f172a;
  font-size: 15px;
}

.inspectorClient a {
  color: #475569;
  font-size: 14px;
  text-decoration: none;
}

.deviceBlock {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-bottom: 12px;
  padding: 12px 14px;
  border: 1px solid #cbd5e1;
  border-radius: 3px;
  background: #f8fafc;
}

.detailLabel {
  color: #64748b;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.06em;
}

.deviceBlock strong {
  color: #0f172a;
  font-size: 14px;
}

.field {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 6px;
  margin: 10px 0;
  color: #334155;
  font-size: 14px;
  font-weight: 600;
}

.field textarea {
  min-height: 88px;
  resize: vertical;
}

.moneyInput {
  display: flex;
  height: 40px;
  align-items: center;
  border: 1px solid #b8c4d4;
  border-radius: 3px;
  background: #fff;
}

.moneyInput input {
  min-height: 38px;
  flex: 1;
  border: 0;
  box-shadow: none !important;
}

.moneyInput > span {
  padding: 0 12px;
  color: #64748b;
  font-size: 14px;
  font-weight: 600;
}

.sectionTitle {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
  color: #0f172a;
  font-size: 14px;
}

.sectionTitle > span {
  padding: 2px 8px;
  border: 1px solid #cbd5e1;
  border-radius: 3px;
  color: #475569;
  background: #f8fafc;
  font-size: 12px;
  font-weight: 700;
}

.orderPart {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 0;
  border-bottom: 1px solid #e2e8f0;
}

.orderPart > div:first-child {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 2px;
}

.orderPart strong {
  color: #0f172a;
  font-size: 14px;
}

.orderPart small {
  color: #64748b;
  font-size: 13px;
}

.partPrice {
  display: flex;
  align-items: center;
  gap: 8px;
  color: #0f172a;
  font-size: 14px;
  font-weight: 700;
  white-space: nowrap;
}

.partPrice button {
  display: grid;
  width: 28px;
  height: 28px;
  place-items: center;
  border: 1px solid transparent;
  border-radius: 3px;
  color: #64748b;
  background: transparent;
  cursor: pointer;
}

.partPrice button:hover {
  border-color: #fecaca;
  color: #b91c1c;
  background: #fef2f2;
}

.mutedEmpty {
  margin: 10px 0;
  color: #64748b;
  font-size: 14px;
}

.addPartRow {
  margin-top: 10px;
}

.totalBox {
  margin-top: 14px;
  padding: 14px;
  border: 1px solid #cbd5e1;
  border-radius: 3px;
  background: #f8fafc;
}

.totalBox > div {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 4px 0;
  color: #475569;
  font-size: 14px;
}

.totalBox strong {
  color: #0f172a;
  font-size: 14px;
}

.totalBox .discountText {
  color: #059669;
}

.totalBox .grandTotal {
  margin-top: 8px;
  padding-top: 10px;
  border-top: 1px solid #cbd5e1;
  color: #0f172a;
  font-size: 15px;
  font-weight: 700;
}

.totalBox .grandTotal strong {
  color: #0b5cad;
  font-size: 18px;
}

.inspectorActions {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 10px;
  margin-top: 14px;
}

.historyPanel {
  min-height: 260px;
  padding: 20px;
}

/* Клиенты, склад, мастера, настройки */
.pageTools {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-bottom: 16px;
}

.pageTools .searchBox {
  max-width: 540px;
}

.resultCount {
  color: #475569;
  font-size: 14px;
  font-weight: 600;
}

.clientGrid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.clientCard,
.settingsCard {
  padding: 20px;
  border: 1px solid #c8d3e0;
  border-radius: 3px;
  background: #fff;
  box-shadow: 0 1px 3px rgb(15 23 42 / 5%);
}

.clientCardHeader {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.clientName {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  gap: 2px;
}

.clientName strong {
  color: #0f172a;
  font-size: 16px;
}

.clientName > span {
  color: #475569;
  font-size: 14px;
}

.discountBadge {
  padding: 4px 8px;
  border: 1px solid #6ee7b7;
  border-radius: 3px;
  color: #065f46;
  background: #ecfdf5;
  font-size: 12px;
  font-weight: 700;
}

.rowAction,
.rowActionDanger,
.deviceActions button {
  padding: 4px 8px;
  border: 1px solid #cbd5e1;
  border-radius: 3px;
  color: #0b5cad;
  background: #f8fafc;
  cursor: pointer;
  font-size: 13px;
  font-weight: 600;
}

.rowActionDanger,
.deviceActions button:last-child {
  border-color: #fecaca;
  color: #b91c1c;
  background: #fef2f2;
}

.clientMeta {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  margin: 12px 0;
  padding-bottom: 12px;
  border-bottom: 1px solid #e2e8f0;
  color: #475569;
  font-size: 13px;
}

.deviceCard {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  margin: 8px 0;
  padding: 10px 12px;
  border: 1px solid #cbd5e1;
  border-radius: 3px;
  background: #f8fafc;
}

.deviceCardIcon {
  display: grid;
  width: 32px;
  height: 32px;
  flex: 0 0 auto;
  place-items: center;
  border: 1px solid #bfdbfe;
  border-radius: 3px;
  color: #0b5cad;
  background: #eff6ff;
}

.deviceCard > div:nth-child(2) {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  gap: 3px;
}

.deviceCard strong {
  color: #0f172a;
  font-size: 14px;
}

.deviceCard small {
  color: #475569;
  font-size: 13px;
}

.deviceActions {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.addDeviceButton {
  margin-top: 10px;
}

.lowStockRow {
  background: #fffbeb !important;
}

.stockBadge {
  display: inline-block;
  padding: 4px 9px;
  border: 1px solid #cbd5e1;
  border-radius: 3px;
  color: #1e293b;
  background: #f8fafc;
  font-size: 13px;
  font-weight: 700;
}

.stockLow {
  border-color: #fcd34d;
  color: #92400e;
  background: #fef3c7;
}

.restockButtons {
  display: flex;
  gap: 6px;
}

.readOnlyLabel {
  color: #64748b;
  font-size: 13px;
}

.masterSummary {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
  margin-bottom: 20px;
}

.masterSummary > div {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 16px 18px;
  border: 1px solid #c8d3e0;
  border-radius: 3px;
  background: #fff;
}

.masterSummary span {
  color: #475569;
  font-size: 13px;
  font-weight: 600;
}

.masterSummary strong {
  color: #0f172a;
  font-size: 22px;
  font-weight: 700;
}

.sectionPanelHeading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 18px;
  border-bottom: 1px solid #cbd5e1;
}

.sectionPanelHeading h2 {
  margin: 0 0 2px;
  color: #0f172a;
  font-size: 17px;
}

.sectionPanelHeading p {
  margin: 0;
  color: #64748b;
  font-size: 13px;
}

.dataSource {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  color: #475569;
  font-size: 13px;
}

.masterName {
  display: flex;
  align-items: center;
  gap: 10px;
}

.rank {
  display: grid;
  width: 28px;
  height: 28px;
  flex: 0 0 auto;
  place-items: center;
  border: 1px solid #cbd5e1;
  border-radius: 3px;
  color: #334155;
  background: #f1f5f9;
  font-family: Consolas, monospace;
  font-size: 13px;
  font-weight: 700;
}

.activeCount {
  display: inline-block;
  min-width: 28px;
  padding: 3px 8px;
  border: 1px solid #93c5fd;
  border-radius: 3px;
  color: #0b5cad;
  background: #eff6ff;
  text-align: center;
}

.settingsGrid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  align-items: start;
  gap: 18px;
}

.settingsCardHeading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.settingsCardHeading h2 {
  margin: 4px 0;
  color: #0f172a;
  font-size: 18px;
}

.settingsCard > p {
  color: #475569;
  font-size: 14px;
}

.settingsHealthy,
.settingsCount {
  padding: 5px 10px;
  border: 1px solid #6ee7b7;
  border-radius: 3px;
  color: #065f46;
  background: #ecfdf5;
  font-size: 13px;
  font-weight: 700;
}

.settingsCount {
  border-color: #93c5fd;
  color: #0b5cad;
  background: #eff6ff;
}

.databasePath {
  padding: 12px;
  overflow-wrap: anywhere;
  border: 1px solid #cbd5e1;
  border-radius: 3px;
  color: #0f172a;
  background: #f8fafc;
  font-family: Consolas, monospace;
  font-size: 13px;
}

.settingsActions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 16px;
}

.backupList {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.backupItem {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 12px;
  border: 1px solid #cbd5e1;
  border-radius: 3px;
  background: #f8fafc;
}

.backupItem > div {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 3px;
}

.backupItem small {
  color: #64748b;
  font-size: 13px;
}

/* Формы в модалках */
.formSection + .formSection {
  margin-top: 18px;
  padding-top: 16px;
  border-top: 1px solid #e2e8f0;
}

.formSectionTitle {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 12px;
}

.formSectionTitle > span {
  display: grid;
  width: 28px;
  height: 28px;
  place-items: center;
  border: 1px solid #93c5fd;
  border-radius: 3px;
  color: #0b5cad;
  background: #eff6ff;
  font-family: Consolas, monospace;
  font-size: 13px;
  font-weight: 700;
}

.formSectionTitle strong {
  display: block;
  color: #0f172a;
  font-size: 15px;
}

.formSectionTitle small {
  color: #64748b;
  font-size: 13px;
}

.segmented {
  display: inline-flex;
  gap: 2px;
  margin-bottom: 10px;
  padding: 2px;
  border: 1px solid #b8c4d4;
  border-radius: 3px;
  background: #e2e8f0;
}

.segmented button {
  min-height: 32px;
  padding: 4px 12px;
  border: 0;
  border-radius: 2px;
  color: #475569;
  background: transparent;
  cursor: pointer;
  font-size: 13px;
  font-weight: 600;
}

.segmented .segmentActive {
  color: #0b5cad;
  background: #fff;
  box-shadow: 0 1px 2px rgb(15 23 42 / 12%);
}

.formGrid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 4px 14px;
}

.fullWidth {
  grid-column: 1 / -1;
}

.inlineNotice {
  margin: 8px 0;
  padding: 10px 12px;
  border: 1px solid #93c5fd;
  border-radius: 3px;
  color: #0b5cad;
  background: #eff6ff;
  font-size: 14px;
}

.modalFooter {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin: 18px -20px -20px;
  padding: 14px 20px;
  border-top: 1px solid #cbd5e1;
  background: #f8fafc;
}

.emptyState {
  display: flex;
  min-height: 140px;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  color: #64748b;
  font-size: 14px;
}

.connectionError,
.loadingState {
  max-width: 720px;
  margin: 60px auto;
  padding: 28px;
  border: 1px solid #cbd5e1;
  border-radius: 3px;
  background: #fff;
}

.connectionError strong {
  color: #b91c1c;
  font-size: 18px;
}

.toast {
  position: fixed;
  z-index: 100;
  right: 22px;
  bottom: 22px;
  display: flex;
  max-width: min(460px, calc(100vw - 32px));
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  border: 1px solid #93c5fd;
  border-radius: 3px;
  color: #0b5cad;
  background: #eff6ff;
  box-shadow: 0 6px 20px rgb(15 23 42 / 12%);
  font-size: 14px;
  font-weight: 500;
}

.toast button {
  display: grid;
  place-items: center;
  padding: 2px;
  border: 0;
  color: #0b5cad;
  background: transparent;
  cursor: pointer;
}

/* Бургер-меню скрыто на десктопе */
.sidebarBackdrop,
.menuButton,
.sidebarClose {
  display: none;
}

/* Печатная форма Акта А4 */
.printOverlay {
  position: fixed;
  z-index: 60;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
  padding: 18px;
  overflow-y: auto;
  background: #dce3ec;
}

.printToolbar {
  position: sticky;
  z-index: 2;
  top: 0;
  display: flex;
  width: min(100%, 794px);
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 14px;
  border: 1px solid #94a3b8;
  border-radius: 3px;
  background: #fff;
}

.printToolbar > div {
  display: flex;
  gap: 8px;
}

.actSheet {
  width: 210mm;
  min-height: 297mm;
  flex: 0 0 auto;
  padding: 16mm 14mm;
  border: 1px solid #cbd5e1;
  color: #0f172a;
  background: #fff;
  box-shadow: 0 4px 16px rgb(15 23 42 / 14%);
  font-family: Arial, sans-serif;
  font-size: 12px;
  line-height: 1.5;
}

.actHeader {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding-bottom: 10px;
  border-bottom: 2px solid #1e293b;
}

.actHeader > div:first-child,
.actOrder {
  display: flex;
  flex-direction: column;
}

.actHeader > div:first-child b {
  margin: 2px 0;
  color: #0b5cad;
  font-size: 16px;
}

.actOrder {
  align-items: flex-end;
  text-align: right;
}

.actSheet > h1 {
  margin: 18px 0 14px;
  font-size: 15px;
  text-align: center;
}

.actParties {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
  padding: 12px;
  border: 1px solid #64748b;
}

.actParties section {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.actDescription {
  margin: 14px 0;
}

.actTable {
  width: 100%;
  border-collapse: collapse;
  font-size: 11px;
}

.actTable th,
.actTable td {
  padding: 6px 8px;
  border: 1px solid #64748b;
}

.actTable th {
  background: #f1f5f9;
  text-align: left;
}

.actTotals {
  display: flex;
  width: 280px;
  flex-direction: column;
  gap: 5px;
  margin: 14px 0 18px auto;
}

.actTotals > div {
  display: flex;
  justify-content: space-between;
}

.actGrand {
  padding-top: 8px;
  border-top: 1px solid #1e293b;
  font-size: 13px;
}

.actWarranty {
  margin: 16px 0 26px;
  padding-top: 10px;
  border-top: 1px solid #cbd5e1;
  color: #475569;
  font-size: 11px;
}

.signatures {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 36px;
}

.signatures > div {
  display: flex;
  flex-direction: column;
}

.signatures b {
  margin-bottom: 24px;
}

.signatures span {
  min-height: 20px;
  border-bottom: 1px solid #1e293b;
}

/* Адаптив для планшетов и телефонов (вынесен за пределы @media print) */
@media (max-width: 1024px) {
  .sidebar {
    z-index: 45;
    transform: translateX(-100%);
    transition: transform 0.2s ease;
    box-shadow: 8px 0 24px rgb(15 23 42 / 15%);
  }

  .sidebarOpen {
    transform: translateX(0);
  }

  .sidebarBackdrop {
    position: fixed;
    z-index: 40;
    inset: 0;
    display: block;
    visibility: hidden;
    background: rgb(15 23 42 / 32%);
    opacity: 0;
    transition:
      opacity 0.2s ease,
      visibility 0.2s ease;
  }

  .backdropOpen {
    visibility: visible;
    opacity: 1;
  }

  .sidebarClose,
  .menuButton {
    display: inline-grid;
  }

  .sidebarClose {
    margin-left: auto;
  }

  .mainColumn {
    width: 100%;
    margin-left: 0;
  }

  .topbar {
    padding: 0 18px;
  }

  .breadcrumb {
    flex: 1;
  }

  .workspace {
    padding: 20px 18px 36px;
  }
}

@media (max-width: 820px) {
  .kpiGrid,
  .masterSummary {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .clientGrid,
  .settingsGrid,
  .orderEditorContent .inspector {
    grid-template-columns: 1fr;
  }

  .orderEditorContent .partsSection,
  .orderEditorContent .totalBox,
  .orderEditorContent .inspectorActions {
    grid-column: 1;
    grid-row: auto;
  }
}

@media (max-width: 600px) {
  .breadcrumb > span,
  .breadcrumb > svg,
  .connection,
  .rolePicker > span {
    display: none;
  }

  .topbarActions .button span {
    display: none;
  }

  .formGrid {
    grid-template-columns: 1fr;
  }

  .fullWidth {
    grid-column: auto;
  }
}
```

### Лістинг Б.11 – frontend/src/global.css

```css
:root {
  font-family:
    'Segoe UI',
    Inter,
    -apple-system,
    BlinkMacSystemFont,
    Roboto,
    sans-serif;
  color: #1e293b;
  background: #eaeff5;
  font-synthesis: none;
  text-rendering: optimizeLegibility;
  -webkit-font-smoothing: antialiased;
  font-variant-numeric: tabular-nums;
  font-size: 15px;
  line-height: 1.45;
}

* {
  box-sizing: border-box;
}

html,
body,
#root {
  width: 100%;
  min-width: 340px;
  min-height: 100vh;
  margin: 0;
}

button,
input,
select,
textarea {
  font: inherit;
}

button {
  color: inherit;
}

button:focus-visible,
input:focus-visible,
select:focus-visible,
textarea:focus-visible {
  outline: 2px solid #3b82f6;
  outline-offset: 1px;
}

::selection {
  color: #0b5cad;
  background: #dbeafe;
}

.no-print {
  display: revert;
}

@page {
  size: A4;
  margin: 12mm;
}

@media print {
  html,
  body,
  #root {
    width: 100%;
    min-width: 0;
    height: auto;
    min-height: 0;
    margin: 0;
    background: #fff !important;
  }

  body * {
    visibility: hidden !important;
  }

  #printable-act-sheet,
  #printable-act-sheet * {
    visibility: visible !important;
  }

  #printable-act-sheet {
    position: absolute !important;
    inset: 0 auto auto 0 !important;
    width: 186mm !important;
    min-height: 273mm !important;
    margin: 0 !important;
    padding: 0 !important;
    border: 0 !important;
    box-shadow: none !important;
    color: #0f172a !important;
    background: #fff !important;
  }

  .no-print {
    display: none !important;
  }
}
```

### Лістинг Б.12 – frontend/vite.config.js

```js
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    allowedHosts: true,
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
      },
    },
  },
});
```

### Лістинг Б.13 – package.json

```json
{
  "name": "pandah4ck-repair-center",
  "private": true,
  "version": "1.0.0",
  "type": "module",
  "workspaces": [
    "backend",
    "frontend"
  ],
  "scripts": {
    "dev": "concurrently -k -n backend,frontend -c blue,green \"npm:dev --workspace backend\" \"npm:dev --workspace frontend\"",
    "build": "npm run build --workspace frontend",
    "db:reset": "npm run db:reset --workspace backend",
    "test": "npm test --workspace backend"
  },
  "devDependencies": {
    "concurrently": "^9.1.2"
  }
}
```

### Лістинг Б.14 – backend/package.json

```json
{
  "name": "pandah4ck-repair-center-backend",
  "private": true,
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "dev": "node --watch src/server.js",
    "start": "node src/server.js",
    "db:reset": "node src/reset-db.js",
    "test": "node --test"
  },
  "dependencies": {
    "better-sqlite3": "^12.2.0",
    "cors": "^2.8.5",
    "express": "^5.1.0"
  }
}
```

### Лістинг Б.15 – frontend/package.json

```json
{
  "name": "pandah4ck-repair-center-frontend",
  "private": true,
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "dev": "vite --host 0.0.0.0",
    "build": "vite build",
    "preview": "vite preview --host 0.0.0.0"
  },
  "dependencies": {
    "@vitejs/plugin-react": "^4.3.4",
    "vite": "^6.4.6",
    "react": "^18.3.1",
    "react-dom": "^18.3.1"
  }
}
```

# ДОДАТОК В

## Ілюстративні матеріали інтерфейсу

**Рисунок В.1 – Рольові перевірки API та контур резервного копіювання**

![Рольові перевірки та резервування](figures/fig_6_1_rbac_model.png)

**Рисунок В.2 – Клієнт-серверна архітектура застосунку**

![Архітектура застосунку](figures/fig_7_1_architecture.png)

**Рисунок В.3 – Навігація інтерфейсу за демонстраційними ролями**

![Навігація застосунку](figures/fig_7_2_navigation_usecase.png)

**Рисунок В.4 – Реєстр замовлень у табличному режимі**

![Реєстр замовлень](figures/fig_7_3_ui_orders_table.png)

**Рисунок В.5 – Реєстр замовлень у режимі канбан-дошки**

![Канбан-дошка](figures/fig_7_4_ui_orders_kanban.png)

**Рисунок В.6 – Картка редагування замовлення**

![Картка замовлення](figures/fig_7_5_ui_order_modal.png)

**Рисунок В.7 – Перегляд історії статусу**

![Історія статусу](figures/fig_7_6_ui_order_history.png)

**Рисунок В.8 – Послідовні кроки форми створення замовлення**

![Форма створення замовлення](figures/fig_7_7_ui_new_order_modal.png)

**Рисунок В.9 – Сторінка клієнтів і пристроїв**

![Клієнти та пристрої](figures/fig_7_8_ui_clients.png)

**Рисунок В.10 – Сторінка складських позицій**

![Склад запчастин](figures/fig_7_9_ui_parts.png)

**Рисунок В.11 – Сторінка майстрів і звітних показників**

![Майстри та звіти](figures/fig_7_10_ui_masters.png)

**Рисунок В.12 – Налаштування підключення та резервних копій**

![Налаштування](figures/fig_7_11_ui_settings.png)

**Рисунок В.13 – Попередній перегляд друкованого акта**

![Друкований акт](figures/fig_7_12_ui_print_act.png)

**Рисунок В.14 – Інтерфейс у ролі приймальника**

![Роль приймальника](figures/fig_7_13_ui_role_reception.png)

## Відомість файлів електронної частини курсової роботи

| Шлях | Призначення |
|---|---|
| `backend/sql/01_schema.sql` | DDL tables, constraints and indexes |
| `backend/sql/02_views_triggers.sql` | Views and triggers |
| `backend/sql/03_seed.sql` | Optional test data |
| `backend/sql/04_queries_and_explain.sql` | Example queries and plans |
| `backend/sql/05_tests.sql` | SQL verification queries |
| `backend/src/database.js` | Database connection, initialization, functions and restore |
| `backend/src/workshop-service.js` | Transactional service procedures |
| `backend/src/server.js` | Express API and route checks |
| `backend/src/reset-db.js` | Local database reset |
| `backend/test/database.test.js` | Automated database tests |
| `frontend/src/api.js` | HTTP client |
| `frontend/src/data.js` | UI data normalization and formatting |
| `frontend/src/main.jsx` | React entry point |
| `frontend/src/App.jsx` | Application pages and components |
| `frontend/src/App.module.css` | Component styles |
| `frontend/src/global.css` | Global styles |
| `frontend/vite.config.js` | Development and API proxy configuration |
| `backend/package.json` | Backend scripts and dependencies |
| `frontend/package.json` | Frontend scripts and dependencies |
| `package.json` | Workspaces and shared scripts |

