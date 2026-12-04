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
