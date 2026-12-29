delete from scanner.requests where kind = 'collection';
alter type scanner.request_kind rename to request_kind_old;
create type scanner.request_kind as enum(
	'episode',
	'movie'
);
alter table scanner.requests alter column kind type scanner.request_kind using kind::text::scanner.request_kind;
drop type scanner.request_kind_old;
