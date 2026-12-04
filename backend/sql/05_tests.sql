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
