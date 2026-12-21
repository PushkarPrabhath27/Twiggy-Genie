CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE TABLE IF NOT EXISTS users (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS profiles (
 user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 city text NOT NULL CHECK (city IN ('Bengaluru','Mumbai','Delhi','Hyderabad','Chennai','Pune')),
 address_label text NOT NULL DEFAULT 'Approximate city location', lat double precision NOT NULL, lng double precision NOT NULL,
 diet text NOT NULL CHECK (diet IN ('veg','jain','eggetarian','nonveg')),
 allergens text[] NOT NULL DEFAULT '{}', budget_inr integer CHECK (budget_inr IS NULL OR budget_inr >= 0),
 version integer NOT NULL DEFAULT 1 CHECK(version > 0), updated_at timestamptz NOT NULL DEFAULT now(),
 CHECK(lat BETWEEN -90 AND 90), CHECK(lng BETWEEN -180 AND 180)
);
CREATE TABLE IF NOT EXISTS api_tokens (token_hash bytea PRIMARY KEY, user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE, scope text NOT NULL DEFAULT 'eval', expires_at timestamptz NOT NULL, revoked_at timestamptz, created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS api_tokens_user_active_idx ON api_tokens(user_id, expires_at) WHERE revoked_at IS NULL;
CREATE TABLE IF NOT EXISTS restaurants (id text PRIMARY KEY CHECK(id ~ '^R[0-9]{3}$'), name text NOT NULL, city text NOT NULL, cuisine text NOT NULL, description text NOT NULL, lat double precision NOT NULL CHECK(lat BETWEEN -90 AND 90), lng double precision NOT NULL CHECK(lng BETWEEN -180 AND 180), rating numeric(3,2) NOT NULL CHECK(rating BETWEEN 0 AND 5), open_hours text NOT NULL, is_open boolean NOT NULL, price_band smallint NOT NULL CHECK(price_band BETWEEN 1 AND 4));
CREATE INDEX IF NOT EXISTS restaurants_city_open_idx ON restaurants(city, is_open, rating DESC, id);
CREATE TABLE IF NOT EXISTS dishes (id text PRIMARY KEY CHECK(id ~ '^D[0-9]{4}$'), restaurant_id text NOT NULL REFERENCES restaurants(id), name text NOT NULL, veg_type text NOT NULL CHECK(veg_type IN ('veg','egg','nonveg')), jain_friendly boolean NOT NULL, spice_level smallint CHECK(spice_level BETWEEN 0 AND 5), allergens text[] NOT NULL, price_inr integer NOT NULL CHECK(price_inr >= 0), prep_minutes integer NOT NULL CHECK(prep_minutes >= 0), rating numeric(3,2) NOT NULL CHECK(rating BETWEEN 0 AND 5));
CREATE INDEX IF NOT EXISTS dishes_restaurant_idx ON dishes(restaurant_id, id);
CREATE INDEX IF NOT EXISTS dishes_filter_idx ON dishes(veg_type, price_inr, spice_level);
CREATE TABLE IF NOT EXISTS carts (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES users(id), version integer NOT NULL DEFAULT 1 CHECK(version > 0), status text NOT NULL DEFAULT 'active' CHECK(status IN ('active','ordered')), request_constraints jsonb NOT NULL DEFAULT '{}', updated_at timestamptz NOT NULL DEFAULT now());
CREATE UNIQUE INDEX IF NOT EXISTS carts_one_active_user_idx ON carts(user_id) WHERE status='active';
CREATE TABLE IF NOT EXISTS cart_lines (cart_id uuid NOT NULL REFERENCES carts(id) ON DELETE CASCADE, dish_id text NOT NULL REFERENCES dishes(id), quantity integer NOT NULL CHECK(quantity BETWEEN 1 AND 99), PRIMARY KEY(cart_id,dish_id));
CREATE TABLE IF NOT EXISTS orders (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES users(id), status text NOT NULL CHECK(status IN ('PLACED','ACCEPTED','PREPARING','OUT_FOR_DELIVERY','DELIVERED','CANCELLED')), total_inr integer NOT NULL CHECK(total_inr >= 0), address_snapshot text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), version integer NOT NULL DEFAULT 1);
CREATE INDEX IF NOT EXISTS orders_owner_idx ON orders(user_id,created_at DESC);
CREATE TABLE IF NOT EXISTS order_lines (order_id uuid NOT NULL REFERENCES orders(id), dish_id text NOT NULL, dish_name text NOT NULL, restaurant_id text NOT NULL, quantity integer NOT NULL CHECK(quantity > 0), unit_price_inr integer NOT NULL CHECK(unit_price_inr >= 0), PRIMARY KEY(order_id,dish_id));
CREATE TABLE IF NOT EXISTS order_events (order_id uuid NOT NULL REFERENCES orders(id), sequence integer NOT NULL CHECK(sequence > 0), status text NOT NULL, occurred_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(order_id,sequence));
CREATE TABLE IF NOT EXISTS previews (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES users(id), cart_id uuid NOT NULL REFERENCES carts(id), cart_version integer NOT NULL, snapshot jsonb NOT NULL, expires_at timestamptz NOT NULL, stage smallint NOT NULL DEFAULT 1 CHECK(stage IN (1,2)), consumed_at timestamptz);
CREATE INDEX IF NOT EXISTS previews_owner_active_idx ON previews(user_id,expires_at) WHERE consumed_at IS NULL;
