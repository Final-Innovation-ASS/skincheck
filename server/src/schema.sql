-- SkinCheck database (PostgreSQL). Safe to run more than once.

CREATE TABLE IF NOT EXISTS users (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email          text NOT NULL,
  name           text NOT NULL,
  avatar_url     text,
  password_hash  text,                 -- scrypt hash, never the password. NULL for Google accounts
  google_sub     text UNIQUE,          -- Google's permanent id for this person
  role           text NOT NULL DEFAULT 'free' CHECK (role IN ('free', 'premium', 'admin')),
  status         text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
  is_demo        boolean NOT NULL DEFAULT false,
  created_at     timestamptz NOT NULL DEFAULT now(),
  last_login_at  timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS users_email_key ON users (lower(email));

CREATE TABLE IF NOT EXISTS sessions (
  token_hash  text PRIMARY KEY,        -- SHA-256 of the cookie, so a leaked database cannot be used to sign in
  user_id     uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  created_at  timestamptz NOT NULL DEFAULT now(),
  expires_at  timestamptz NOT NULL     -- the latest moment this session can end
);
-- Added later, so databases made with the first version get it too.
ALTER TABLE sessions ADD COLUMN IF NOT EXISTS last_seen_at timestamptz NOT NULL DEFAULT now();
CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions (user_id);

-- One row each time an admin signs in. Name and email are copied, so the history survives if the account is deleted.
CREATE TABLE IF NOT EXISTS admin_sign_ins (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  session_hash  text NOT NULL UNIQUE,  -- finds the row again when that session ends
  name          text NOT NULL,
  email         text NOT NULL,
  is_demo       boolean NOT NULL,
  signed_in_at  timestamptz NOT NULL DEFAULT now(),
  ended_at      timestamptz,           -- NULL = still signed in
  end_reason    text                   -- signed_out, expired, suspended, deleted or role_changed
);
CREATE INDEX IF NOT EXISTS admin_sign_ins_time_idx ON admin_sign_ins (signed_in_at DESC);

CREATE TABLE IF NOT EXISTS skin_profiles (
  user_id     uuid PRIMARY KEY REFERENCES users ON DELETE CASCADE,
  skin_type   text NOT NULL CHECK (skin_type IN ('oily', 'dry', 'combination', 'normal')),
  concerns    text[] NOT NULL DEFAULT '{}',
  irritants   text[] NOT NULL DEFAULT '{}',
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ingredients (
  id              integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  inci_name       text NOT NULL UNIQUE,
  common_name     text NOT NULL,
  functions       text[] NOT NULL,
  description     text NOT NULL,
  active_group    text,                -- used by compatibility_rules; NULL for supporting ingredients
  concerns        text[] NOT NULL DEFAULT '{}',   -- skin concerns it may help
  caution_for     text[] NOT NULL DEFAULT '{}',   -- skin concerns that need extra care
  precautions     text NOT NULL DEFAULT '',
  source_name     text NOT NULL,
  source_url      text NOT NULL,
  source_checked  boolean NOT NULL DEFAULT false, -- has a team member checked this entry against its source?
  updated_at      timestamptz NOT NULL DEFAULT now()
);

-- One row per spelling: "Vitamin B3", "Nicotinamide" and "Niacinamide" all point to one ingredient.
CREATE TABLE IF NOT EXISTS ingredient_names (
  name_key       text PRIMARY KEY,
  name           text NOT NULL,
  ingredient_id  integer NOT NULL REFERENCES ingredients ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS ingredient_names_ingredient_idx ON ingredient_names (ingredient_id);

-- group_a + group_b: applies when two products contain them. group_b NULL: applies when group_a is present.
CREATE TABLE IF NOT EXISTS compatibility_rules (
  id           integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  group_a      text NOT NULL,
  group_b      text,
  level        text NOT NULL CHECK (level IN ('caution', 'info')),
  title        text NOT NULL,
  explanation  text NOT NULL,
  suggestions  text[] NOT NULL DEFAULT '{}',
  source_name  text NOT NULL,
  source_url   text NOT NULL,
  enabled      boolean NOT NULL DEFAULT true
);
CREATE UNIQUE INDEX IF NOT EXISTS compatibility_rules_pair_key ON compatibility_rules (group_a, coalesce(group_b, ''));

CREATE TABLE IF NOT EXISTS products (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id          uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  name             text NOT NULL,
  brand            text NOT NULL DEFAULT '',
  type             text NOT NULL,
  ingredient_text  text NOT NULL,
  created_at       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS products_user_idx ON products (user_id);

CREATE TABLE IF NOT EXISTS product_ingredients (
  product_id     uuid NOT NULL REFERENCES products ON DELETE CASCADE,
  position       integer NOT NULL,
  raw_name       text NOT NULL,        -- exactly what the user typed
  ingredient_id  integer REFERENCES ingredients ON DELETE SET NULL,  -- NULL = not recognised
  PRIMARY KEY (product_id, position)
);
CREATE INDEX IF NOT EXISTS product_ingredients_ingredient_idx ON product_ingredients (ingredient_id);

CREATE TABLE IF NOT EXISTS analyses (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  product_names  text[] NOT NULL,
  result         jsonb NOT NULL,       -- the full report as it was on that day
  created_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS analyses_user_idx ON analyses (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS routine_steps (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  period       text NOT NULL CHECK (period IN ('morning', 'evening')),
  position     integer NOT NULL,
  product_id   uuid REFERENCES products ON DELETE CASCADE,
  custom_name  text,
  step_type    text NOT NULL,
  frequency    text NOT NULL DEFAULT 'daily' CHECK (frequency IN ('daily', 'alternate_a', 'alternate_b', 'few', 'days')),
  days         smallint[] NOT NULL DEFAULT '{}',   -- 0 = Monday ... 6 = Sunday, only for frequency 'days'
  CHECK (product_id IS NOT NULL OR custom_name IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS routine_steps_user_idx ON routine_steps (user_id, period, position);

CREATE TABLE IF NOT EXISTS reactions (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  occurred_on   date NOT NULL,
  product_id    uuid REFERENCES products ON DELETE SET NULL,
  product_name  text NOT NULL DEFAULT '',
  severity      text NOT NULL CHECK (severity IN ('mild', 'moderate', 'severe')),
  symptoms      text[] NOT NULL,
  note          text NOT NULL DEFAULT '',
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS reactions_user_idx ON reactions (user_id, occurred_on DESC);
