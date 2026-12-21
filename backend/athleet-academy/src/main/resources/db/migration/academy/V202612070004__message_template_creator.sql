-- Who created each message template. Class and cluster staff may delete only their own.
-- Existing rows stay null, so only head office can delete them.
alter table message_template
    add column created_by uuid references app_user (id);
