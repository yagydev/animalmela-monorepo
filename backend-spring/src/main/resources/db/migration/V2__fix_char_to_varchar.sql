-- V1 used CHAR (bpchar) for short fixed-length columns; Hibernate maps
-- Java String fields to VARCHAR, so schema validation fails.
ALTER TABLE farmer_profiles ALTER COLUMN aadhaar_last4 TYPE VARCHAR(4);
ALTER TABLE listings       ALTER COLUMN sex            TYPE VARCHAR(1);
