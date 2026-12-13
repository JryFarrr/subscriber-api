-- =============================================================================
-- Q3: Subscriber & Usage SQL Script (PostgreSQL / SQLite Compatible)
-- =============================================================================

-- 0. DDL Tables Setup (for execution and validation)
CREATE TABLE IF NOT EXISTS subscribers (
    id VARCHAR(10) PRIMARY KEY,
    name VARCHAR(50) NOT NULL,
    plan VARCHAR(20) NOT NULL,
    activation_date DATE NOT NULL
);

CREATE TABLE IF NOT EXISTS usage (
    id SERIAL PRIMARY KEY,
    subscriber_id VARCHAR(10) REFERENCES subscribers(id),
    call_minutes INT NOT NULL,
    sms_count INT NOT NULL,
    data_usage_mb INT NOT NULL,
    timestamp TIMESTAMP NOT NULL
);

-- Seed initial reference data
DELETE FROM usage;
DELETE FROM subscribers;

INSERT INTO subscribers (id, name, plan, activation_date) VALUES
('SUB01', 'Amir', 'Basic', '2023-01-12'),
('SUB02', 'Sari', 'Premium', '2022-05-03'),
('SUB03', 'Budi', 'Basic', '2024-09-20'),
('SUB04', 'Dewi', 'Family', '2021-02-15'),
('SUB05', 'Rian', 'Premium', '2023-08-08'),
('SUB06', 'Nia', 'Basic', '2024-11-30');

INSERT INTO usage (subscriber_id, call_minutes, sms_count, data_usage_mb, timestamp) VALUES
('SUB01', 40, 10, 1500, '2025-08-01 08:00:00'),
('SUB01', 35, 8,  1200, '2025-08-01 12:00:00'),
('SUB02', 90, 20, 6000, '2025-08-01 08:00:00'),
('SUB02', 85, 18, 5800, '2025-08-01 12:00:00'),
('SUB03', 20, 5,  500,  '2025-08-01 08:00:00'),
('SUB04', 150, 30, 9000, '2025-08-01 08:00:00'),
('SUB05', 70, 15, 5000, '2025-08-01 08:00:00'),
('SUB06', 25, 6,  700,  '2025-08-01 08:00:00');


-- =============================================================================
-- Q3 Requirements SQL Queries
-- =============================================================================

-- 1. Insert a new subscriber named Fajar, Basic plan, activated 24 January 2024.
INSERT INTO subscribers (id, name, plan, activation_date)
VALUES ('SUB07', 'Fajar', 'Basic', '2024-01-24');


-- 2. Update Fajar's plan to Premium.
UPDATE subscribers
SET plan = 'Premium'
WHERE name = 'Fajar';


-- 3. Calculate the total data usage (sum of dataUsageMB across all snapshots) for all Premium-plan subscribers.
SELECT 
    s.plan,
    SUM(u.data_usage_mb) AS total_data_usage_mb
FROM subscribers s
JOIN usage u ON s.id = u.subscriber_id
WHERE s.plan = 'Premium'
GROUP BY s.plan;


-- 4. Sort and display the top 3 subscribers by total data usage across all snapshots.
SELECT 
    s.id,
    s.name,
    s.plan,
    SUM(u.data_usage_mb) AS total_data_usage_mb
FROM subscribers s
JOIN usage u ON s.id = u.subscriber_id
GROUP BY s.id, s.name, s.plan
ORDER BY total_data_usage_mb DESC
LIMIT 3;


-- 5. Write a subquery to find subscribers whose average call minutes per snapshot is less than or equal to 30.
SELECT 
    s.id,
    s.name,
    s.plan,
    avg_usage.avg_call_minutes
FROM subscribers s
JOIN (
    SELECT 
        subscriber_id,
        AVG(call_minutes) AS avg_call_minutes
    FROM usage
    GROUP BY subscriber_id
    HAVING AVG(call_minutes) <= 30
) avg_usage ON s.id = avg_usage.subscriber_id;
