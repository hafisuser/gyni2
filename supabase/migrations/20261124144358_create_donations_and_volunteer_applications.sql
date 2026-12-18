/*
# Create donations and volunteer applications tables (single-tenant, no auth)

1. New Tables
- `donations`: intent records from visitors who used the "Donate now" button in the hero.
  - `id` (uuid, primary key)
  - `full_name` (text, not null) — donor name entered in the modal
  - `email` (text, not null) — donor email entered in the modal
  - `amount` (numeric, not null) — chosen donation amount
  - `created_at` (timestamp)
- `volunteer_applications`: applications from visitors who used "Join as a volunteer".
  - `id` (uuid, primary key)
  - `full_name` (text, not null)
  - `email` (text, not null)
  - `created_at` (timestamp)
2. Security
- Enable RLS on both tables.
- Grant INSERT to `anon` + `authenticated` (visitors submit forms without signing in).
- No SELECT grant for anon: visitors cannot list other people's submissions.
- Policies allow anon + authenticated INSERT only (public form submissions).
3. Notes
- Single-tenant association site, no sign-in screen: policies target `anon, authenticated`.
- Only INSERT is exposed; nothing is readable, updatable or deletable through the public API.
*/

CREATE TABLE IF NOT EXISTS donations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL,
  email text NOT NULL,
  amount numeric NOT NULL,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS volunteer_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL,
  email text NOT NULL,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE donations ENABLE ROW LEVEL SECURITY;
ALTER TABLE volunteer_applications ENABLE ROW LEVEL SECURITY;

GRANT INSERT ON donations TO anon, authenticated;
GRANT INSERT ON volunteer_applications TO anon, authenticated;

DROP POLICY IF EXISTS "Anyone can submit a donation" ON donations;
CREATE POLICY "Anyone can submit a donation"
ON donations FOR INSERT
TO anon, authenticated
WITH CHECK (true);

DROP POLICY IF EXISTS "Anyone can submit a volunteer application" ON volunteer_applications;
CREATE POLICY "Anyone can submit a volunteer application"
ON volunteer_applications FOR INSERT
TO anon, authenticated
WITH CHECK (true);
