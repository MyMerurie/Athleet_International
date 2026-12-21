-- The newest "What's new" entry this person has closed, so the pop-up shows each release once per person.
ALTER TABLE app_user ADD COLUMN last_seen_release VARCHAR(20);
