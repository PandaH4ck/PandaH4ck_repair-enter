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
