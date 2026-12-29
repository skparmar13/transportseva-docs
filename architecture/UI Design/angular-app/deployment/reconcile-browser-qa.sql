-- MariaDB, synthetic browser QA only. SELECTs only. Amounts in INR.
-- This cross-check covers direct gross bookings without adjudications or offsets.
-- Never treat the raw receipt subtotal as an adjusted balance on other datasets.
START TRANSACTION WITH CONSISTENT SNAPSHOT, READ ONLY;
WITH latest AS (
    SELECT booking_uuid, MAX(version) AS version
    FROM marketplace_booking_terms_versions GROUP BY booking_uuid
), freight AS (
    SELECT booking_uuid, payer_uuid, recipient_uuid,
           SUM(CASE WHEN status='confirmed_received' THEN amount ELSE 0 END) AS received,
           SUM(CASE WHEN status IN ('reported_by_payer','disputed') THEN amount ELSE 0 END) AS reserved,
           COUNT(*) AS reports
    FROM direct_payment_receipts
    GROUP BY booking_uuid, payer_uuid, recipient_uuid
), tokens AS (
    SELECT booking_uuid, party_uuid, party_role,
           SUM(CASE WHEN status='paid' AND currency='INR' THEN amount ELSE 0 END) AS paid
    FROM booking_token_orders WHERE deleted_at IS NULL
    GROUP BY booking_uuid, party_uuid, party_role
), checked AS (
    SELECT b.status,
        CASE WHEN v.agreed_at IS NULL THEN 'no agreement'
             WHEN JSON_VALUE(v.financials,'$.payment_model')='direct_gross'
                  AND JSON_VALUE(v.financials,'$.currency')='INR'
                  AND JSON_VALUE(v.financials,'$.gross_freight')=b.gross_freight
                  AND JSON_VALUE(v.financials,'$.owner_platform_fee')=b.shipper_fee
                  AND JSON_VALUE(v.financials,'$.provider_platform_fee')=b.provider_fee
                  AND NOT EXISTS (SELECT 1 FROM booking_bank_instructions i
                                  WHERE i.booking_uuid=b.uuid AND i.allocation <> 'gross')
                  THEN 'direct gross' ELSE 'review terms' END AS basis,
        b.gross_freight, b.shipper_fee, b.provider_fee,
        COALESCE(f.received,0) AS confirmed, COALESCE(f.reserved,0) AS reserved,
        COALESCE(f.reports,0) AS reports,
        COALESCE(o.paid,0) AS owner_token, COALESCE(p.paid,0) AS provider_token,
        (SELECT COUNT(*) FROM platform_fee_statements s WHERE s.booking_uuid=b.uuid) AS statements
    FROM marketplace_bookings b
    LEFT JOIN latest l ON l.booking_uuid=b.uuid
    LEFT JOIN marketplace_booking_terms_versions v ON v.booking_uuid=l.booking_uuid AND v.version=l.version
    LEFT JOIN freight f ON f.booking_uuid=b.uuid AND f.payer_uuid=b.owner_uuid AND f.recipient_uuid=b.provider_uuid
    LEFT JOIN tokens o ON o.booking_uuid=b.uuid AND o.party_uuid=b.owner_uuid AND o.party_role='owner'
    LEFT JOIN tokens p ON p.booking_uuid=b.uuid AND p.party_uuid=b.provider_uuid AND p.party_role='provider'
    WHERE DATABASE()='ts_release_browser_20261227_test' AND b.deleted_at IS NULL
)
SELECT status, basis, COUNT(*) AS bookings, SUM(gross_freight) AS gross, SUM(reports) AS reports,
       SUM(confirmed) AS confirmed, SUM(reserved) AS reserved,
       CASE WHEN status='completed' AND basis='direct gross'
                 AND NOT EXISTS (SELECT 1 FROM direct_receipt_resolutions)
                 AND NOT EXISTS (SELECT 1 FROM marketplace_cargo_claims)
                 AND MIN(gross_freight-confirmed-reserved)>=0
            THEN SUM(gross_freight-confirmed) END AS completed_unpaid,
       SUM(CASE WHEN confirmed+reserved>gross_freight THEN 1 ELSE 0 END) AS overallocated,
       SUM(CASE WHEN confirmed=0 THEN 1 ELSE 0 END) AS zero_confirmed,
       SUM(shipper_fee) AS poster_fee_snapshot, SUM(provider_fee) AS carrier_fee_snapshot,
       SUM(statements) AS fee_statements, SUM(owner_token) AS poster_paid_tokens,
       SUM(provider_token) AS carrier_paid_tokens
FROM checked GROUP BY status,basis ORDER BY status,basis;

SELECT (SELECT COUNT(*) FROM ledger_entries) AS ledger_entries,
       (SELECT COUNT(*) FROM marketplace_settlements) AS settlements,
       (SELECT COUNT(*) FROM direct_receipt_resolutions) AS receipt_reviews,
       (SELECT COUNT(*) FROM direct_receipt_corrections) AS corrections,
       (SELECT COUNT(*) FROM marketplace_extra_charges) AS extras,
       (SELECT COUNT(*) FROM marketplace_cargo_claims) AS claims,
       (SELECT COUNT(*) FROM compensation_reports) AS compensation_reports,
       (SELECT COUNT(*) FROM platform_fee_adjustments) AS fee_adjustments,
       (SELECT COUNT(*) FROM direct_payment_receipts) AS all_receipts,
       (SELECT COUNT(*) FROM booking_token_orders WHERE deleted_at IS NULL) AS all_tokens
WHERE DATABASE()='ts_release_browser_20261227_test';

-- Detect records excluded from the party-matched totals above.
SELECT COUNT(*) AS unexpected_receipts
FROM direct_payment_receipts r
LEFT JOIN marketplace_bookings b ON b.uuid=r.booking_uuid AND b.deleted_at IS NULL
WHERE DATABASE()='ts_release_browser_20261227_test'
  AND (b.uuid IS NULL OR r.payer_uuid<>b.owner_uuid OR r.recipient_uuid<>b.provider_uuid
       OR r.status NOT IN ('confirmed_received','reported_by_payer','disputed'));

SELECT COUNT(*) AS unexpected_tokens
FROM booking_token_orders t
LEFT JOIN marketplace_bookings b ON b.uuid=t.booking_uuid AND b.deleted_at IS NULL
WHERE DATABASE()='ts_release_browser_20261227_test' AND t.deleted_at IS NULL
  AND (b.uuid IS NULL OR t.currency<>'INR' OR t.status<>'paid'
       OR t.party_role NOT IN ('owner','provider')
       OR t.party_uuid<>IF(t.party_role='owner',b.owner_uuid,b.provider_uuid));
ROLLBACK;
