-- V1: Initial schema for MVP E2E milestone
-- Farmer registration → OTP → profile → listing → buyer search → enquiry

CREATE EXTENSION IF NOT EXISTS "pgcrypto";   -- gen_random_uuid()

-- ─── users ────────────────────────────────────────────────────────────────────
-- One identity per mobile number, role determines capabilities.
CREATE TABLE users (
    id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    mobile      VARCHAR(15) NOT NULL UNIQUE,
    name        VARCHAR(255),
    role        VARCHAR(20) NOT NULL DEFAULT 'buyer'   -- farmer | buyer | admin
                CHECK (role IN ('farmer', 'buyer', 'admin')),
    state       VARCHAR(100),
    district    VARCHAR(100),
    village     VARCHAR(200),
    is_verified BOOLEAN     NOT NULL DEFAULT FALSE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ─── otp_requests ─────────────────────────────────────────────────────────────
-- One active OTP per mobile (upsert by mobile).
CREATE TABLE otp_requests (
    id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    mobile        VARCHAR(15) NOT NULL,
    otp_hash      VARCHAR(255) NOT NULL,       -- BCrypt hash of the 6-digit OTP
    channel       VARCHAR(10)  NOT NULL DEFAULT 'sms'   -- sms | whatsapp
                  CHECK (channel IN ('sms', 'whatsapp')),
    expires_at    TIMESTAMPTZ NOT NULL,
    verified      BOOLEAN     NOT NULL DEFAULT FALSE,
    attempt_count INT         NOT NULL DEFAULT 0,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX otp_requests_mobile_uniq ON otp_requests (mobile)
    WHERE NOT verified;    -- one pending OTP per number at a time

-- ─── farmer_profiles ──────────────────────────────────────────────────────────
CREATE TABLE farmer_profiles (
    user_id               UUID        PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    farm_name             VARCHAR(255),
    farm_size_acres       NUMERIC(10, 2),
    farming_exp_years     INT,
    crops                 TEXT[]      DEFAULT '{}',
    livestock_types       TEXT[]      DEFAULT '{}',
    bio                   TEXT,
    aadhaar_last4         CHAR(4),               -- last 4 digits for display only
    kyc_verified          BOOLEAN     NOT NULL DEFAULT FALSE,
    created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ─── listings ─────────────────────────────────────────────────────────────────
CREATE TABLE listings (
    id               UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
    seller_id        UUID          NOT NULL REFERENCES users(id),
    title            VARCHAR(200)  NOT NULL,
    description      TEXT,
    category         VARCHAR(50)   NOT NULL DEFAULT 'livestock'
                     CHECK (category IN ('livestock', 'produce', 'equipment')),
    price            NUMERIC(14,2) NOT NULL,
    price_negotiable BOOLEAN       NOT NULL DEFAULT FALSE,

    -- livestock specifics (nullable for non-livestock categories)
    animal_type      VARCHAR(50),    -- cow | buffalo | goat | sheep | poultry | other
    breed            VARCHAR(100),
    age_months       INT,
    weight_kg        NUMERIC(8, 2),
    milk_yield_ltr   NUMERIC(6, 2),
    sex              CHAR(1)         CHECK (sex IN ('M', 'F', 'U')),
    pregnant         BOOLEAN,
    lactation_no     INT,

    images           TEXT[]         NOT NULL DEFAULT '{}',
    tags             TEXT[]         DEFAULT '{}',
    location_state   VARCHAR(100),
    location_district VARCHAR(100),
    location_village VARCHAR(200),
    status           VARCHAR(20)    NOT NULL DEFAULT 'pending'
                     CHECK (status IN ('pending', 'approved', 'rejected', 'archived')),
    featured         BOOLEAN        NOT NULL DEFAULT FALSE,
    view_count       INT            NOT NULL DEFAULT 0,
    created_at       TIMESTAMPTZ    NOT NULL DEFAULT now(),
    updated_at       TIMESTAMPTZ    NOT NULL DEFAULT now()
);

CREATE INDEX listings_status_category_idx ON listings (status, category);
CREATE INDEX listings_seller_idx          ON listings (seller_id);
CREATE INDEX listings_animal_type_idx     ON listings (animal_type) WHERE animal_type IS NOT NULL;

-- ─── enquiries ────────────────────────────────────────────────────────────────
CREATE TABLE enquiries (
    id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    listing_id   UUID        NOT NULL REFERENCES listings(id),
    seller_id    UUID        NOT NULL REFERENCES users(id),
    buyer_id     UUID        REFERENCES users(id),   -- nullable for guest enquiries
    buyer_name   VARCHAR(120) NOT NULL,
    buyer_phone  VARCHAR(20)  NOT NULL,
    message      TEXT,
    buy_within   VARCHAR(10)  CHECK (buy_within IN ('15d', '30d', 'later')),
    source       VARCHAR(20)  NOT NULL DEFAULT 'web'
                 CHECK (source IN ('web', 'whatsapp', 'mela', 'referral', 'social', 'vet')),
    status       VARCHAR(20)  NOT NULL DEFAULT 'new'
                 CHECK (status IN ('new', 'contacted', 'closed')),
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE INDEX enquiries_listing_idx ON enquiries (listing_id);
CREATE INDEX enquiries_seller_idx  ON enquiries (seller_id);
CREATE INDEX enquiries_buyer_idx   ON enquiries (buyer_id) WHERE buyer_id IS NOT NULL;
