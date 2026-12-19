-- ============================================================
-- CHAAT STALL: final schema (SQLite)
-- Run on a new database file.
-- ============================================================

-- ============================================================
-- 1. Shop settings (exactly one row)
-- ============================================================
CREATE TABLE shop_settings (
    id                   INTEGER PRIMARY KEY CHECK (id = 1),
    shop_name            TEXT    NOT NULL CHECK (length(trim(shop_name)) BETWEEN 1 AND 100),
    currency_code        TEXT    NOT NULL DEFAULT 'INR' CHECK (length(currency_code) = 3),
    timezone             TEXT    NOT NULL DEFAULT 'Asia/Kolkata',
    upi_id               TEXT,
    upi_payee_name       TEXT,
    parcel_charge_minor  INTEGER NOT NULL DEFAULT 1000 CHECK (parcel_charge_minor >= 0),
    updated_at           TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- ============================================================
-- 2. Admin users and sessions
-- ============================================================
CREATE TABLE admin_users (
    id              INTEGER PRIMARY KEY,
    username        TEXT    NOT NULL UNIQUE COLLATE NOCASE
                            CHECK (length(trim(username)) BETWEEN 3 AND 40),
    password_hash   TEXT    NOT NULL,              -- argon2/bcrypt hash; never plain text
    full_name       TEXT,
    is_active       INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
    created_at      TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE admin_sessions (
    id              INTEGER PRIMARY KEY,
    admin_id        INTEGER NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
    token_hash      TEXT    NOT NULL UNIQUE,       -- hash of the cookie token, never the token
    remember_me     INTEGER NOT NULL DEFAULT 0 CHECK (remember_me IN (0, 1)),
    created_at      TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    expires_at      TEXT    NOT NULL,              -- ~30 days if remember_me, ~1 day otherwise
    last_seen_at    TEXT
);

-- ============================================================
-- 3. Menu
-- ============================================================
CREATE TABLE categories (
    id          INTEGER PRIMARY KEY,
    name        TEXT    NOT NULL UNIQUE CHECK (length(trim(name)) BETWEEN 1 AND 60),
    sort_order  INTEGER NOT NULL DEFAULT 0,
    is_active   INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1))
);

CREATE TABLE menu_items (
    id            INTEGER PRIMARY KEY,
    category_id   INTEGER NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
    name          TEXT    NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 80),
    description   TEXT,
    is_available  INTEGER NOT NULL DEFAULT 1 CHECK (is_available IN (0, 1)),
    is_quick_add  INTEGER NOT NULL DEFAULT 0 CHECK (is_quick_add IN (0, 1)),  -- e.g. Water Bottle
    sort_order    INTEGER NOT NULL DEFAULT 0,
    created_at    TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at    TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- Every sellable thing has at least one portion. Single-price items use "Regular".
CREATE TABLE menu_portions (
    id            INTEGER PRIMARY KEY,
    menu_item_id  INTEGER NOT NULL REFERENCES menu_items(id) ON DELETE CASCADE,
    name          TEXT    NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 40),
    price_minor   INTEGER NOT NULL CHECK (price_minor >= 0),
    is_available  INTEGER NOT NULL DEFAULT 1 CHECK (is_available IN (0, 1)),
    sort_order    INTEGER NOT NULL DEFAULT 0,
    UNIQUE (menu_item_id, name)
);

-- ============================================================
-- 4. Bills (orders)
-- ============================================================
CREATE TABLE orders (
    id                INTEGER PRIMARY KEY,
    bill_token        TEXT    NOT NULL UNIQUE,          -- random, URL-safe, 24+ bytes, made by the app
    channel           TEXT    NOT NULL DEFAULT 'COUNTER' CHECK (channel IN ('SELF', 'COUNTER')),
    customer_name     TEXT    NOT NULL CHECK (length(trim(customer_name)) BETWEEN 1 AND 60),
    customer_phone    TEXT    CHECK (customer_phone IS NULL OR (
                          length(customer_phone) BETWEEN 10 AND 15
                          AND customer_phone NOT GLOB '*[^0-9+]*')),
    is_parcel         INTEGER NOT NULL DEFAULT 0 CHECK (is_parcel IN (0, 1)),
    status            TEXT    NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'CLOSED', 'CANCELLED')),
    notes             TEXT    CHECK (notes IS NULL OR length(notes) <= 300),
    business_date     TEXT    NOT NULL DEFAULT (date('now', '+5 hours', '+30 minutes')),  -- IST day
    created_at        TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    created_by        INTEGER REFERENCES admin_users(id) ON DELETE SET NULL,   -- null = self order
    closed_at         TEXT,
    closed_by         INTEGER REFERENCES admin_users(id) ON DELETE SET NULL,
    updated_at        TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    -- Self orders from the phone must have a number. Counter orders may not.
    CHECK (channel = 'COUNTER' OR customer_phone IS NOT NULL),
    -- A closed bill records who closed it and when.
    CHECK (status <> 'CLOSED' OR (closed_at IS NOT NULL AND closed_by IS NOT NULL))
);

-- Lines: food items, quick-adds (bottle), and charges (parcel). Copied at the time of adding.
CREATE TABLE order_items (
    id                INTEGER PRIMARY KEY,
    order_id          INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    line_kind         TEXT    NOT NULL DEFAULT 'ITEM' CHECK (line_kind IN ('ITEM', 'CHARGE')),
    menu_item_id      INTEGER REFERENCES menu_items(id) ON DELETE SET NULL,
    portion_id        INTEGER REFERENCES menu_portions(id) ON DELETE SET NULL,
    item_name         TEXT    NOT NULL,
    portion_name      TEXT,
    unit_price_minor  INTEGER NOT NULL CHECK (unit_price_minor >= 0),
    quantity          INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 50),
    line_total_minor  INTEGER GENERATED ALWAYS AS (unit_price_minor * quantity) STORED,
    line_status       TEXT    NOT NULL DEFAULT 'PENDING' CHECK (line_status IN ('PENDING', 'SERVED')),
    added_at          TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    added_by          INTEGER REFERENCES admin_users(id) ON DELETE SET NULL,   -- null = self order
    served_at         TEXT,
    CHECK (
        (line_kind = 'ITEM'   AND menu_item_id IS NOT NULL)
        OR
        (line_kind = 'CHARGE' AND menu_item_id IS NULL AND portion_id IS NULL)
    ),
    CHECK (line_status <> 'SERVED' OR served_at IS NOT NULL)
);

-- Audit log for bill-level events: opened, closed, reopened, cancelled, parcel changed, etc.
CREATE TABLE order_events (
    id            INTEGER PRIMARY KEY,
    order_id      INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    event_type    TEXT    NOT NULL CHECK (event_type IN (
                      'OPENED', 'CLOSED', 'REOPENED', 'CANCELLED',
                      'PARCEL_ON', 'PARCEL_OFF', 'PARCEL_CHARGE_CHANGED', 'NOTE')),
    reason        TEXT    CHECK (reason IS NULL OR length(reason) <= 200),
    changed_by    INTEGER REFERENCES admin_users(id) ON DELETE SET NULL,
    changed_at    TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- ============================================================
-- 5. Payments (immutable; a bill can take several payments, e.g. after a bottle is added)
-- ============================================================
CREATE TABLE payments (
    id             INTEGER PRIMARY KEY,
    order_id       INTEGER NOT NULL REFERENCES orders(id) ON DELETE RESTRICT,
    method         TEXT    NOT NULL CHECK (method IN ('CASH', 'UPI')),
    amount_minor   INTEGER NOT NULL CHECK (amount_minor > 0),
    reference      TEXT    CHECK (reference IS NULL OR length(reference) <= 60),  -- UTR, optional
    recorded_by    INTEGER REFERENCES admin_users(id) ON DELETE SET NULL,
    business_date  TEXT    NOT NULL DEFAULT (date('now', '+5 hours', '+30 minutes')),
    created_at     TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- ============================================================
-- 6. Indexes
-- ============================================================
CREATE INDEX idx_menu_items_category   ON menu_items(category_id, sort_order);
CREATE INDEX idx_menu_portions_item    ON menu_portions(menu_item_id);
CREATE INDEX idx_orders_business_date  ON orders(business_date);
CREATE INDEX idx_orders_status         ON orders(status);
CREATE INDEX idx_order_items_order     ON order_items(order_id);
CREATE INDEX idx_order_items_item      ON order_items(menu_item_id);
CREATE INDEX idx_order_events_order    ON order_events(order_id);
CREATE INDEX idx_payments_order        ON payments(order_id);
CREATE INDEX idx_payments_date         ON payments(business_date);
CREATE INDEX idx_sessions_admin        ON admin_sessions(admin_id);

-- ============================================================
-- 7. Triggers: rules enforced no matter which screen writes
-- ============================================================

-- Lines can be added, changed, or removed only while the bill is OPEN
CREATE TRIGGER trg_items_insert_only_open
BEFORE INSERT ON order_items
WHEN (SELECT status FROM orders WHERE id = NEW.order_id) <> 'OPEN'
BEGIN SELECT RAISE(ABORT, 'bill is not open'); END;

CREATE TRIGGER trg_items_update_only_open
BEFORE UPDATE ON order_items
WHEN (SELECT status FROM orders WHERE id = OLD.order_id) <> 'OPEN'
BEGIN SELECT RAISE(ABORT, 'bill is not open'); END;

CREATE TRIGGER trg_items_delete_only_open
BEFORE DELETE ON order_items
WHEN (SELECT status FROM orders WHERE id = OLD.order_id) <> 'OPEN'
BEGIN SELECT RAISE(ABORT, 'bill is not open'); END;

-- A served line cannot be removed (a mistake is corrected by adding a line, with a reason)
CREATE TRIGGER trg_items_no_delete_served
BEFORE DELETE ON order_items
WHEN OLD.line_status = 'SERVED'
BEGIN SELECT RAISE(ABORT, 'served item cannot be removed'); END;

-- A served line cannot go back to pending, and its quantity and price are locked
CREATE TRIGGER trg_items_no_unserve
BEFORE UPDATE OF line_status ON order_items
WHEN OLD.line_status = 'SERVED' AND NEW.line_status <> 'SERVED'
BEGIN SELECT RAISE(ABORT, 'served item cannot be unserved'); END;

CREATE TRIGGER trg_items_served_locked
BEFORE UPDATE OF quantity, unit_price_minor, menu_item_id, portion_id ON order_items
WHEN OLD.line_status = 'SERVED'
BEGIN SELECT RAISE(ABORT, 'served item is locked'); END;

-- Lowering a total below what was already paid is blocked
CREATE TRIGGER trg_total_not_below_paid_after_delete
AFTER DELETE ON order_items
WHEN (SELECT COALESCE(SUM(line_total_minor), 0) FROM order_items WHERE order_id = OLD.order_id)
   < (SELECT COALESCE(SUM(amount_minor), 0) FROM payments WHERE order_id = OLD.order_id)
BEGIN SELECT RAISE(ABORT, 'total would fall below amount already paid'); END;

CREATE TRIGGER trg_total_not_below_paid_after_update
AFTER UPDATE ON order_items
WHEN (SELECT COALESCE(SUM(line_total_minor), 0) FROM order_items WHERE order_id = NEW.order_id)
   < (SELECT COALESCE(SUM(amount_minor), 0) FROM payments WHERE order_id = NEW.order_id)
BEGIN SELECT RAISE(ABORT, 'total would fall below amount already paid'); END;

-- Payments: only on open bills, never above the balance
CREATE TRIGGER trg_payment_only_open
BEFORE INSERT ON payments
WHEN (SELECT status FROM orders WHERE id = NEW.order_id) <> 'OPEN'
BEGIN SELECT RAISE(ABORT, 'bill is not open'); END;

CREATE TRIGGER trg_payment_not_over_balance
BEFORE INSERT ON payments
WHEN NEW.amount_minor >
     ((SELECT COALESCE(SUM(line_total_minor), 0) FROM order_items WHERE order_id = NEW.order_id)
    - (SELECT COALESCE(SUM(amount_minor), 0)     FROM payments    WHERE order_id = NEW.order_id))
BEGIN SELECT RAISE(ABORT, 'payment exceeds balance due'); END;

-- Payments are an immutable audit record
CREATE TRIGGER trg_payments_no_update
BEFORE UPDATE ON payments
BEGIN SELECT RAISE(ABORT, 'payments are immutable'); END;

CREATE TRIGGER trg_payments_no_delete
BEFORE DELETE ON payments
BEGIN SELECT RAISE(ABORT, 'payments are immutable'); END;

-- A bill can be closed only when fully paid
CREATE TRIGGER trg_close_only_when_paid
BEFORE UPDATE OF status ON orders
WHEN NEW.status = 'CLOSED'
 AND (SELECT COALESCE(SUM(line_total_minor), 0) FROM order_items WHERE order_id = NEW.id)
   > (SELECT COALESCE(SUM(amount_minor), 0)     FROM payments    WHERE order_id = NEW.id)
BEGIN SELECT RAISE(ABORT, 'bill has an unpaid balance'); END;

-- A bill with payments cannot be cancelled (refund it through a correction instead)
CREATE TRIGGER trg_cancel_only_unpaid
BEFORE UPDATE OF status ON orders
WHEN NEW.status = 'CANCELLED'
 AND EXISTS (SELECT 1 FROM payments WHERE order_id = NEW.id)
BEGIN SELECT RAISE(ABORT, 'bill with payments cannot be cancelled'); END;

-- Closed and cancelled bills stay closed/cancelled unless reopened through the app
-- (the app writes a REOPENED event with a reason in the same transaction)
CREATE TRIGGER trg_status_no_change_from_cancelled
BEFORE UPDATE OF status ON orders
WHEN OLD.status = 'CANCELLED' AND NEW.status <> 'CANCELLED'
BEGIN SELECT RAISE(ABORT, 'cancelled bill cannot be reopened'); END;

-- ============================================================
-- 8. Views: totals and bill status are calculated, never stored
-- ============================================================
CREATE VIEW order_summary AS
SELECT
    o.id,
    o.bill_token,
    o.channel,
    o.customer_name,
    o.customer_phone,
    o.is_parcel,
    o.status,
    o.business_date,
    o.created_at,
    COALESCE(t.total_minor, 0)                               AS total_minor,
    COALESCE(p.paid_minor, 0)                                AS paid_minor,
    COALESCE(t.total_minor, 0) - COALESCE(p.paid_minor, 0)   AS balance_minor,
    CASE
        WHEN o.status = 'CANCELLED'                                         THEN 'CANCELLED'
        WHEN COALESCE(t.total_minor, 0) = 0                                 THEN 'EMPTY'
        WHEN COALESCE(p.paid_minor, 0) = 0                                  THEN 'UNPAID'
        WHEN COALESCE(t.total_minor, 0) - COALESCE(p.paid_minor, 0) <= 0    THEN 'PAID'
        ELSE 'PARTIAL'
    END AS bill_status
FROM orders o
LEFT JOIN (
    SELECT order_id, SUM(line_total_minor) AS total_minor FROM order_items GROUP BY order_id
) t ON t.order_id = o.id
LEFT JOIN (
    SELECT order_id, SUM(amount_minor) AS paid_minor FROM payments GROUP BY order_id
) p ON p.order_id = o.id;

-- Lines waiting to be served (kitchen-side list for the admin board)
CREATE VIEW open_pending_lines AS
SELECT oi.id AS line_id, oi.order_id, o.customer_name, oi.item_name,
       oi.portion_name, oi.quantity, oi.added_at
FROM order_items oi
JOIN orders o ON o.id = oi.order_id
WHERE o.status = 'OPEN' AND oi.line_status = 'PENDING';

-- Daily sales: food and parcel, excluding cancelled bills
CREATE VIEW report_sales_by_day AS
SELECT
    o.business_date,
    COUNT(DISTINCT o.id)                                                              AS orders_count,
    COALESCE(SUM(CASE WHEN oi.line_kind = 'ITEM'   THEN oi.line_total_minor END), 0)  AS food_sales_minor,
    COALESCE(SUM(CASE WHEN oi.line_kind = 'CHARGE' THEN oi.line_total_minor END), 0)  AS parcel_sales_minor,
    COALESCE(SUM(oi.line_total_minor), 0)                                             AS total_sales_minor
FROM orders o
LEFT JOIN order_items oi ON oi.order_id = o.id
WHERE o.status <> 'CANCELLED'
GROUP BY o.business_date;

-- Income by day: money actually received, by payment date (includes bottles added after payment)
CREATE VIEW report_income_by_day AS
SELECT
    business_date,
    COALESCE(SUM(CASE WHEN method = 'CASH' THEN amount_minor END), 0) AS cash_minor,
    COALESCE(SUM(CASE WHEN method = 'UPI'  THEN amount_minor END), 0) AS upi_minor,
    SUM(amount_minor)                                                  AS total_income_minor
FROM payments
GROUP BY business_date;

-- Best sellers: food items by quantity and revenue, excluding cancelled bills
CREATE VIEW report_best_sellers AS
SELECT
    oi.item_name,
    oi.portion_name,
    SUM(oi.quantity)         AS units_sold,
    SUM(oi.line_total_minor) AS revenue_minor
FROM order_items oi
JOIN orders o ON o.id = oi.order_id
WHERE oi.line_kind = 'ITEM' AND o.status <> 'CANCELLED'
GROUP BY oi.item_name, oi.portion_name
ORDER BY units_sold DESC;

-- ============================================================
-- 9. Seed data
-- ============================================================
INSERT INTO shop_settings (id, shop_name, upi_id, upi_payee_name, parcel_charge_minor)
VALUES (1, 'Your Chaat Stall', 'yourname@bank', 'Your Name', 1000);

INSERT INTO categories (name, sort_order) VALUES
    ('Chaat', 1),
    ('Drinks', 2),
    ('Extras', 3);

INSERT INTO menu_items (category_id, name, is_quick_add, sort_order) VALUES
    (1, 'Pani Puri',    0, 1),
    (1, 'Sev Puri',     0, 2),
    (1, 'Samosa Chaat', 0, 3),
    (2, 'Masala Chai',  0, 1),
    (3, 'Water Bottle', 1, 1);

INSERT INTO menu_portions (menu_item_id, name, price_minor, sort_order) VALUES
    (1, 'Half', 2000, 1),
    (1, 'Full', 4000, 2),
    (2, 'Half', 2500, 1),
    (2, 'Full', 5000, 2),
    (3, 'Half', 2500, 1),
    (3, 'Full', 5000, 2),
    (4, 'Regular', 1500, 1),
    (5, 'Regular', 2000, 1);