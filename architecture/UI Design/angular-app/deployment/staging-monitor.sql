-- Read-only aggregate checks for the MySQL database queue template.
SELECT queue, COUNT(*) AS waiting,
       MAX(UNIX_TIMESTAMP() - available_at) AS oldest_ready_seconds
FROM jobs
WHERE reserved_at IS NULL AND available_at <= UNIX_TIMESTAMP()
GROUP BY queue;

SELECT queue, COUNT(*) AS failed_last_hour
FROM failed_jobs
WHERE failed_at >= CURRENT_TIMESTAMP - INTERVAL 1 HOUR
GROUP BY queue;

SELECT 'recovery' AS channel, delivery_status, COUNT(*) AS challenges
FROM password_reset_challenges
WHERE created_at >= CURRENT_TIMESTAMP - INTERVAL 1 HOUR
GROUP BY delivery_status
UNION ALL
SELECT 'account_email', delivery_status, COUNT(*)
FROM account_email_challenges
WHERE created_at >= CURRENT_TIMESTAMP - INTERVAL 1 HOUR
GROUP BY delivery_status;
