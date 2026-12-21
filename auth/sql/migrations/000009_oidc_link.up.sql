begin;

alter table keibi.oidc_login add column user_id uuid;

commit;
