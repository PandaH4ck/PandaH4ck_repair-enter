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
