CREATE SCHEMA IF NOT EXISTS portal;

CREATE TABLE portal.request (
  id uuid PRIMARY KEY,
  name text NOT NULL,
  company text,
  email text NOT NULL,
  phone text,
  topic text NOT NULL,
  message text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz,
  resolved_by uuid REFERENCES identity.app_user(id),
  CHECK ((resolved_at IS NULL) = (resolved_by IS NULL))
);

CREATE INDEX portal_request_created_idx ON portal.request (created_at DESC, id DESC);
