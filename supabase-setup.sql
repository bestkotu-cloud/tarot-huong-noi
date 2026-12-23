-- ============================================================
-- Tarot hướng nội — chạy toàn bộ file này 1 lần trong
-- Supabase Dashboard > SQL Editor > New query > Run
-- Sau đó tạo tài khoản admin ở Authentication > Users > Add user,
-- rồi chạy thêm 1 dòng đăng ký email admin (xem README bước 1.4-1.5)
-- và TẮT đăng ký công khai. Chỉ email trong bảng admin_emails mới là
-- admin: người lạ tự đăng ký tài khoản Supabase cũng không xem được
-- dữ liệu khách, ảnh bill hay sửa được bảng giá.
-- ============================================================
create extension if not exists pgcrypto;
create extension if not exists btree_gist;

-- Danh sách email admin: chỉ sửa được trong SQL Editor của chủ project,
-- khách/anon không đọc ghi được qua API.
create table if not exists public.admin_emails (
  email text primary key
);
alter table public.admin_emails enable row level security;
revoke all on public.admin_emails from anon, authenticated;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.admin_emails
    where lower(email) = lower(coalesce(auth.jwt()->>'email',''))
  );
$$;

create table if not exists public.packages (
  id uuid primary key default gen_random_uuid(),
  name text not null, price int not null check (price >= 0),
  description text default '', active boolean default true,
  sort int default 0, created_at timestamptz default now()
);
create table if not exists public.queue_entries (
  id uuid primary key default gen_random_uuid(),
  client_token uuid not null unique,
  type text not null check (type in ('free','paid')),
  status text not null default 'waiting'
    check (status in ('waiting','confirmed','serving','done','skipped')),
  display_name text not null check (char_length(display_name) between 1 and 80),
  partner_name text default '' check (char_length(partner_name) <= 80),
  relationship text not null check (char_length(relationship) between 1 and 160),
  tiktok_name text not null check (char_length(tiktok_name) between 1 and 80),
  -- Ngày sinh để dạng chữ tự do (khách có thể ghi "1998" hoặc "không nhớ"),
  -- không bắt buộc. visitor_id đánh dấu riêng từng trình duyệt khách.
  dob text default '' check (char_length(dob) <= 40),
  partner_dob text default '' check (char_length(partner_dob) <= 40),
  visitor_id text check (visitor_id is null or char_length(visitor_id) <= 64),
  question text not null check (char_length(question) between 1 and 600),
  note text default '' check (char_length(note) <= 400),
  topic text not null default 'other' check (topic in ('love','work','study','other')),
  package_id uuid references public.packages(id),
  bill_path text, created_at timestamptz default now(), confirmed_at timestamptz
);
create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  client_token uuid not null unique,
  status text not null default 'pending'
    check (status in ('pending','confirmed','cancelled','done')),
  date date not null check (date <= current_date + 90),
  window_label text not null check (window_label in ('01:00-04:00','19:00-21:00')),
  start_time text not null check (start_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  duration int not null check (duration in (30,45,60)),
  package_id uuid references public.packages(id),
  display_name text not null check (char_length(display_name) between 1 and 80),
  partner_name text default '' check (char_length(partner_name) <= 80),
  relationship text not null check (char_length(relationship) between 1 and 160),
  tiktok_name text not null check (char_length(tiktok_name) between 1 and 80),
  dob text default '' check (char_length(dob) <= 40),
  partner_dob text default '' check (char_length(partner_dob) <= 40),
  visitor_id text check (visitor_id is null or char_length(visitor_id) <= 64),
  question text not null check (char_length(question) between 1 and 600),
  note text default '' check (char_length(note) <= 400),
  topic text not null default 'other' check (topic in ('love','work','study','other')),
  contact text not null check (char_length(contact) between 9 and 40),
  bill_path text, created_at timestamptz default now()
);
-- Nếu đã chạy bản SQL cũ trước đó, các dòng dưới bổ sung cột mới
-- (chạy lại toàn bộ file vẫn an toàn).
alter table public.queue_entries add column if not exists partner_dob text default '';
alter table public.queue_entries add column if not exists visitor_id text;
alter table public.bookings add column if not exists partner_dob text default '';
alter table public.bookings add column if not exists visitor_id text;
-- Thời điểm xem xong, để quản trị xem lại câu chuyện theo từng ngày.
alter table public.queue_entries add column if not exists done_at timestamptz;
alter table public.bookings add column if not exists done_at timestamptz;
-- Lịch riêng cũng có trạng thái đã xem xong (xuống mục Đã xem của quản trị).
-- Bản final: cột mới (chạy lại an toàn)
alter table public.packages add column if not exists deleted boolean default false;
alter table public.queue_entries add column if not exists price_snapshot int;
alter table public.queue_entries add column if not exists package_name_snapshot text;
alter table public.queue_entries add column if not exists admin_note text default '';
alter table public.queue_entries add column if not exists manual_order int default 0;
alter table public.bookings add column if not exists price_snapshot int;
alter table public.bookings add column if not exists package_name_snapshot text;
alter table public.bookings add column if not exists admin_note text default '';
alter table public.bookings add column if not exists confirmed_at timestamptz;
-- Vấn đề cần xem (17/12/2026): khách chọn tình yêu/công việc/học tập/khác.
-- Chỉ quản trị + chính khách (qua token) thấy; KHÔNG đưa vào public_queue.
alter table public.queue_entries add column if not exists topic text default 'other';
alter table public.bookings add column if not exists topic text default 'other';
-- Mô tả theo vấn đề (công việc/ngành học/vấn đề khác), 21/12/2026.
alter table public.queue_entries add column if not exists detail text default '';
alter table public.bookings add column if not exists detail text default '';
update public.queue_entries set detail='' where detail is null;
update public.bookings set detail='' where detail is null;
update public.queue_entries set topic='other' where topic is null or topic not in ('love','work','study','other');
update public.bookings set topic='other' where topic is null or topic not in ('love','work','study','other');
alter table public.queue_entries alter column topic set default 'other';
alter table public.bookings alter column topic set default 'other';
alter table public.queue_entries drop constraint if exists queue_entries_topic_check;
alter table public.queue_entries add constraint queue_entries_topic_check
  check (topic in ('love','work','study','other'));
alter table public.bookings drop constraint if exists bookings_topic_check;
alter table public.bookings add constraint bookings_topic_check
  check (topic in ('love','work','study','other'));
alter table public.queue_entries drop constraint if exists queue_entries_status_check;
alter table public.queue_entries add constraint queue_entries_status_check
  check (status in ('waiting','confirmed','serving','done','skipped','cancelled'));
alter table public.bookings drop constraint if exists bookings_status_check;
alter table public.bookings add constraint bookings_status_check
  check (status in ('pending','confirmed','cancelled','done'));
do $$ begin
  if exists (select 1 from information_schema.columns
             where table_schema='public' and table_name='queue_entries'
               and column_name='dob' and data_type='date') then
    alter table public.queue_entries alter column dob type text using dob::text;
  end if;
  if exists (select 1 from information_schema.columns
             where table_schema='public' and table_name='bookings'
               and column_name='dob' and data_type='date') then
    alter table public.bookings alter column dob type text using dob::text;
  end if;
end $$;
create table if not exists public.blocked_slots (
  id uuid primary key default gen_random_uuid(),
  date date not null, window_label text, note text default '',
  created_at timestamptz default now()
);
create table if not exists public.settings (
  key text primary key, value jsonb not null
);

-- View công khai: CHỈ tên + loại + trạng thái. Tuyệt đối không đưa
-- visitor_id, client_token, SĐT/Zalo, ngày sinh, câu hỏi ra view này.
create or replace view public.public_queue as
select id, display_name, type, status, created_at, confirmed_at, manual_order
from public.queue_entries
where status in ('serving','confirmed')
   or (status = 'waiting' and type = 'free');
create or replace view public.public_booking_slots as
select date, start_time, duration, status
from public.bookings where status in ('pending','confirmed');

alter table public.packages enable row level security;
alter table public.queue_entries enable row level security;
alter table public.bookings enable row level security;
alter table public.blocked_slots enable row level security;
alter table public.settings enable row level security;

-- Khách (anon): xem bảng giá/cài đặt/khung bận, gửi form. Không đọc được
-- bảng queue_entries/bookings (chứa SĐT, ngày sinh, câu hỏi, bill).
drop policy if exists pkg_read on public.packages;
create policy pkg_read on public.packages for select using (active and not coalesce(deleted,false));
drop policy if exists pkg_admin on public.packages;
create policy pkg_admin on public.packages for all
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists set_read on public.settings;
create policy set_read on public.settings for select using (true);
drop policy if exists set_admin on public.settings;
create policy set_admin on public.settings for all
  using (public.is_admin()) with check (public.is_admin());
-- Upsert cài đặt (hiện/ẩn câu chuyện, đóng/mở hàng) cần cả insert + update:
drop policy if exists set_admin_insert on public.settings;
create policy set_admin_insert on public.settings for insert
  with check (public.is_admin());
drop policy if exists set_admin_update on public.settings;
create policy set_admin_update on public.settings for update
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists block_read on public.blocked_slots;
create policy block_read on public.blocked_slots for select using (public.is_admin());
drop policy if exists block_admin on public.blocked_slots;
create policy block_admin on public.blocked_slots for all
  using (public.is_admin()) with check (public.is_admin());
create or replace function public.visitor_active_queue(p_visitor text)
returns int language sql stable security definer set search_path = public as $$
  select count(*)::int from public.queue_entries
  where visitor_id = p_visitor and status in ('waiting','confirmed','serving');
$$;
create or replace function public.visitor_active_bookings(p_visitor text)
returns int language sql stable security definer set search_path = public as $$
  select count(*)::int from public.bookings
  where visitor_id = p_visitor and status in ('pending','confirmed') and date >= current_date - 1;
$$;
drop policy if exists queue_insert on public.queue_entries;
create policy queue_insert on public.queue_entries for insert
  with check (status = 'waiting' and confirmed_at is null
    and coalesce(admin_note,'') = '' and coalesce(manual_order,0) = 0
    and (visitor_id is null or public.visitor_active_queue(visitor_id) < 1) and (
    (type = 'free' and package_id is null and bill_path is null)
    or (type = 'paid' and package_id is not null
        and bill_path like client_token::text || '/%')));
drop policy if exists queue_admin on public.queue_entries;
create policy queue_admin on public.queue_entries for all
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists booking_insert on public.bookings;
create policy booking_insert on public.bookings for insert
  with check (status = 'pending' and package_id is not null
    and coalesce(admin_note,'') = ''
    and (visitor_id is null or public.visitor_active_bookings(visitor_id) < 3)
    and bill_path like client_token::text || '/%'
    and date >= current_date - 1);
drop policy if exists booking_admin on public.bookings;
create policy booking_admin on public.bookings for all
  using (public.is_admin()) with check (public.is_admin());
create or replace view public.public_blocked_slots as
select date, window_label from public.blocked_slots;
grant select on public.public_queue, public.public_booking_slots, public.public_blocked_slots to anon, authenticated;

-- Snapshot giá/tên gói tại thời điểm mua (server tự điền, khách không sửa được)
create or replace function public.snapshot_queue_package()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.package_id is not null then
    select price, name into new.price_snapshot, new.package_name_snapshot
    from public.packages where id = new.package_id;
  end if;
  return new;
end $$;
drop trigger if exists trg_snapshot_queue on public.queue_entries;
create trigger trg_snapshot_queue before insert on public.queue_entries
  for each row execute function public.snapshot_queue_package();
create or replace function public.snapshot_booking_package()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.package_id is not null then
    select price + 20000, name into new.price_snapshot, new.package_name_snapshot
    from public.packages where id = new.package_id;
  end if;
  return new;
end $$;
drop trigger if exists trg_snapshot_booking on public.bookings;
create trigger trg_snapshot_booking before insert on public.bookings
  for each row execute function public.snapshot_booking_package();
-- Bù snapshot cho lượt cũ chưa có
update public.queue_entries q set price_snapshot = p.price,
  package_name_snapshot = p.name
  from public.packages p
  where q.package_id = p.id and q.price_snapshot is null;
update public.bookings b set price_snapshot = p.price + 20000,
  package_name_snapshot = p.name
  from public.packages p
  where b.package_id = p.id and b.price_snapshot is null;

-- Chống trùng lịch ở tầng database: 2 khách bấm đặt cùng lúc, lịch chồng
-- giờ nhau (kể cả khác giờ bắt đầu) chỉ 1 người đặt được.
do $$ begin
  if not exists (select 1 from pg_constraint where conname='bookings_no_overlap') then
    alter table public.bookings add constraint bookings_no_overlap
      exclude using gist (
        date with =,
        int4range(
          split_part(start_time,':',1)::int*60 + split_part(start_time,':',2)::int,
          split_part(start_time,':',1)::int*60 + split_part(start_time,':',2)::int + duration
        ) with &&
      ) where (status in ('pending','confirmed'));
  end if;
end $$;

-- Khách xem vị trí của chính mình bằng token bí mật (không đoán được).
drop function if exists public.get_my_status(uuid);
create function public.get_my_status(p_token uuid)
returns table(type text, status text, queue_position int)
language sql security definer set search_path = public as $$
  with ordered as (
    select client_token, type, status, manual_order,
      row_number() over (order by
        case when status='serving' then 0
             when type='paid' and status='confirmed' then 1 else 2 end,
        coalesce(manual_order,0), coalesce(confirmed_at, created_at))::int as pos
    from public.queue_entries
    where status in ('serving','confirmed')
       or (status='waiting' and type='free')
  ), mine as (select * from public.queue_entries where client_token = p_token)
  select m.type, m.status, o.pos
  from mine m left join ordered o on o.client_token = m.client_token;
$$;
grant execute on function public.get_my_status(uuid) to anon, authenticated;

-- Khách xem trạng thái lịch riêng của chính mình bằng token bí mật.
drop function if exists public.get_my_booking_status(uuid);
create function public.get_my_booking_status(p_token uuid)
returns table(status text)
language sql security definer set search_path = public as $$
  select status from public.bookings where client_token = p_token;
$$;
grant execute on function public.get_my_booking_status(uuid) to anon, authenticated;

-- Khách tự hủy / sửa lượt của mình bằng token bí mật
create or replace function public.cancel_my_entry(p_token uuid)
returns boolean language plpgsql security definer set search_path = public as $$
declare n int;
begin
  update public.queue_entries set status='cancelled', done_at=now()
  where client_token=p_token and status in ('waiting','confirmed');
  get diagnostics n = row_count; return n > 0;
end $$;
create or replace function public.cancel_my_booking(p_token uuid)
returns boolean language plpgsql security definer set search_path = public as $$
declare n int;
begin
  update public.bookings set status='cancelled', done_at=now()
  where client_token=p_token and status in ('pending','confirmed');
  get diagnostics n = row_count; return n > 0;
end $$;
drop function if exists public.get_my_details(uuid);
create function public.get_my_details(p_token uuid)
returns table(kind text, display_name text, partner_name text, relationship text,
  tiktok_name text, dob text, partner_dob text, question text, note text, contact text, status text, topic text)
language sql security definer set search_path = public as $$
  select 'queue', display_name, partner_name, relationship, tiktok_name, dob,
    partner_dob, question, note, ''::text, status, coalesce(topic,'other')
  from public.queue_entries where client_token=p_token
  union all
  select 'booking', display_name, partner_name, relationship, tiktok_name, dob,
    partner_dob, question, note, contact, status, coalesce(topic,'other')
  from public.bookings where client_token=p_token
  limit 1;
$$;
create or replace function public.edit_my_entry(p_token uuid, p_display_name text,
  p_partner_name text, p_relationship text, p_tiktok_name text, p_dob text,
  p_partner_dob text, p_question text, p_note text)
returns boolean language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if char_length(coalesce(p_display_name,'')) not between 1 and 80
     or char_length(coalesce(p_relationship,'')) not between 1 and 160
     or char_length(coalesce(p_tiktok_name,'')) not between 1 and 80
     or char_length(coalesce(p_question,'')) not between 1 and 600
     or char_length(coalesce(p_partner_name,'')) > 80
     or char_length(coalesce(p_note,'')) > 400
     or char_length(coalesce(p_dob,'')) > 40
     or char_length(coalesce(p_partner_dob,'')) > 40 then
    raise exception 'invalid_input';
  end if;
  update public.queue_entries set display_name=p_display_name,
    partner_name=coalesce(p_partner_name,''), relationship=p_relationship,
    tiktok_name=p_tiktok_name, dob=coalesce(p_dob,''),
    partner_dob=coalesce(p_partner_dob,''), question=p_question,
    note=coalesce(p_note,'')
  where client_token=p_token and status in ('waiting','confirmed');
  get diagnostics n = row_count; return n > 0;
end $$;
create or replace function public.edit_my_booking(p_token uuid, p_display_name text,
  p_partner_name text, p_relationship text, p_tiktok_name text, p_dob text,
  p_partner_dob text, p_question text, p_note text, p_contact text)
returns boolean language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if char_length(coalesce(p_display_name,'')) not between 1 and 80
     or char_length(coalesce(p_relationship,'')) not between 1 and 160
     or char_length(coalesce(p_tiktok_name,'')) not between 1 and 80
     or char_length(coalesce(p_question,'')) not between 1 and 600
     or char_length(coalesce(p_partner_name,'')) > 80
     or char_length(coalesce(p_note,'')) > 400
     or char_length(coalesce(p_dob,'')) > 40
     or char_length(coalesce(p_partner_dob,'')) > 40
     or char_length(regexp_replace(coalesce(p_contact,''),'\D','','g')) < 9 then
    raise exception 'invalid_input';
  end if;
  update public.bookings set display_name=p_display_name,
    partner_name=coalesce(p_partner_name,''), relationship=p_relationship,
    tiktok_name=p_tiktok_name, dob=coalesce(p_dob,''),
    partner_dob=coalesce(p_partner_dob,''), question=p_question,
    note=coalesce(p_note,''), contact=p_contact
  where client_token=p_token and status in ('pending','confirmed');
  get diagnostics n = row_count; return n > 0;
end $$;

-- Bản sửa thông tin kèm vấn đề cần xem (17/12/2026). Giữ bản cũ ở trên
-- để trang khách còn cache cũ vẫn sửa được; bản mới gọi 2 hàm dưới.
create or replace function public.edit_my_entry(p_token uuid, p_display_name text,
  p_partner_name text, p_relationship text, p_tiktok_name text, p_dob text,
  p_partner_dob text, p_question text, p_note text, p_topic text)
returns boolean language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if char_length(coalesce(p_display_name,'')) not between 1 and 80
     or char_length(coalesce(p_relationship,'')) not between 1 and 160
     or char_length(coalesce(p_tiktok_name,'')) not between 1 and 80
     or char_length(coalesce(p_question,'')) not between 1 and 600
     or char_length(coalesce(p_partner_name,'')) > 80
     or char_length(coalesce(p_note,'')) > 400
     or char_length(coalesce(p_dob,'')) > 40
     or char_length(coalesce(p_partner_dob,'')) > 40
     or coalesce(p_topic,'other') not in ('love','work','study','other') then
    raise exception 'invalid_input';
  end if;
  update public.queue_entries set display_name=p_display_name,
    partner_name=coalesce(p_partner_name,''), relationship=p_relationship,
    tiktok_name=p_tiktok_name, dob=coalesce(p_dob,''),
    partner_dob=coalesce(p_partner_dob,''), question=p_question,
    note=coalesce(p_note,''), topic=coalesce(p_topic,'other')
  where client_token=p_token and status in ('waiting','confirmed');
  get diagnostics n = row_count; return n > 0;
end $$;
create or replace function public.edit_my_booking(p_token uuid, p_display_name text,
  p_partner_name text, p_relationship text, p_tiktok_name text, p_dob text,
  p_partner_dob text, p_question text, p_note text, p_contact text, p_topic text)
returns boolean language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if char_length(coalesce(p_display_name,'')) not between 1 and 80
     or char_length(coalesce(p_relationship,'')) not between 1 and 160
     or char_length(coalesce(p_tiktok_name,'')) not between 1 and 80
     or char_length(coalesce(p_question,'')) not between 1 and 600
     or char_length(coalesce(p_partner_name,'')) > 80
     or char_length(coalesce(p_note,'')) > 400
     or char_length(coalesce(p_dob,'')) > 40
     or char_length(coalesce(p_partner_dob,'')) > 40
     or coalesce(p_topic,'other') not in ('love','work','study','other')
     or char_length(regexp_replace(coalesce(p_contact,''),'\D','','g')) < 9 then
    raise exception 'invalid_input';
  end if;
  update public.bookings set display_name=p_display_name,
    partner_name=coalesce(p_partner_name,''), relationship=p_relationship,
    tiktok_name=p_tiktok_name, dob=coalesce(p_dob,''),
    partner_dob=coalesce(p_partner_dob,''), question=p_question,
    note=coalesce(p_note,''), contact=p_contact, topic=coalesce(p_topic,'other')
  where client_token=p_token and status in ('pending','confirmed');
  get diagnostics n = row_count; return n > 0;
end $$;
grant execute on function public.edit_my_entry(uuid,text,text,text,text,text,text,text,text,text) to anon, authenticated;
grant execute on function public.edit_my_booking(uuid,text,text,text,text,text,text,text,text,text,text) to anon, authenticated;

grant execute on function public.cancel_my_entry(uuid) to anon, authenticated;
grant execute on function public.cancel_my_booking(uuid) to anon, authenticated;
grant execute on function public.get_my_details(uuid) to anon, authenticated;
grant execute on function public.edit_my_entry(uuid,text,text,text,text,text,text,text,text) to anon, authenticated;
grant execute on function public.edit_my_booking(uuid,text,text,text,text,text,text,text,text,text) to anon, authenticated;

-- Bucket ảnh bill: riêng tư. Khách chỉ tải lên, admin mới xem được.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('bills','bills',false,5242880,array['image/jpeg','image/png','image/webp'])
on conflict (id) do update
  set public=false, file_size_limit=5242880,
      allowed_mime_types=array['image/jpeg','image/png','image/webp'];
drop policy if exists bills_upload on storage.objects;
create policy bills_upload on storage.objects for insert
  with check (bucket_id = 'bills'
    and name ~ '^[0-9a-fA-F-]{36}/[A-Za-z0-9_.-]+$'
    and lower(storage.extension(name)) in ('jpg','jpeg','png','webp'));
drop policy if exists bills_admin on storage.objects;
create policy bills_admin on storage.objects for all
  using (bucket_id = 'bills' and public.is_admin())
  with check (bucket_id = 'bills' and public.is_admin());


-- ============================================================
-- Bản sửa xóa gói + lịch sử khách quay lại + thống kê truy cập
-- (chạy lại toàn bộ file vẫn an toàn)
-- ============================================================
-- Policy tường minh cho từng thao tác trên packages. Lưu ý: nếu thiếu
-- policy DELETE/UPDATE, PostgREST trả thành công nhưng 0 dòng bị ảnh
-- hưởng (không báo lỗi) nên giao diện tưởng đã xóa mà gói vẫn còn.
drop policy if exists pkg_admin_select on public.packages;
create policy pkg_admin_select on public.packages for select
  using (public.is_admin());
drop policy if exists pkg_admin_insert on public.packages;
create policy pkg_admin_insert on public.packages for insert
  with check (public.is_admin());
drop policy if exists pkg_admin_update on public.packages;
create policy pkg_admin_update on public.packages for update
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists pkg_admin_delete on public.packages;
create policy pkg_admin_delete on public.packages for delete
  using (public.is_admin());
-- Admin xóa hẳn lịch sử (lượt test) khỏi queue_entries/bookings:
drop policy if exists queue_admin_delete on public.queue_entries;
create policy queue_admin_delete on public.queue_entries for delete
  using (public.is_admin());
drop policy if exists booking_admin_delete on public.bookings;
create policy booking_admin_delete on public.bookings for delete
  using (public.is_admin());

-- Đếm số lần khách đã được xem trước đây (chỉ trả về con số, không lộ
-- thông tin khách khác). Khớp visitor_id hoặc tên TikTok (bỏ @).
create or replace function public.get_my_view_count(p_visitor text, p_tiktok text)
returns int language sql stable security definer set search_path = public as $$
  select (
    (select count(*) from public.queue_entries
      where status='done' and (
        (p_visitor is not null and p_visitor <> '' and visitor_id = p_visitor)
        or (coalesce(p_tiktok,'') <> ''
            and lower(regexp_replace(tiktok_name,'^@',''))
              = lower(regexp_replace(p_tiktok,'^@','')))))
    +
    (select count(*) from public.bookings
      where status='done' and (
        (p_visitor is not null and p_visitor <> '' and visitor_id = p_visitor)
        or (coalesce(p_tiktok,'') <> ''
            and lower(regexp_replace(tiktok_name,'^@',''))
              = lower(regexp_replace(p_tiktok,'^@','')))))
  )::int;
$$;
grant execute on function public.get_my_view_count(text,text) to anon, authenticated;

-- Lượt truy cập trang khách: chỉ lưu mã trình duyệt ẩn + thời gian,
-- không lưu IP, không lưu thông tin thiết bị. Khách chỉ ghi, không đọc.
create table if not exists public.page_views (
  id uuid primary key default gen_random_uuid(),
  visitor_id text not null check (char_length(visitor_id) between 8 and 64),
  path text not null default 'customer' check (path in ('customer')),
  created_at timestamptz default now()
);
create index if not exists page_views_created_idx on public.page_views (created_at desc);
alter table public.page_views enable row level security;
drop policy if exists page_views_insert on public.page_views;
create policy page_views_insert on public.page_views for insert
  with check (path = 'customer' and char_length(visitor_id) between 8 and 64);
drop policy if exists page_views_admin on public.page_views;
create policy page_views_admin on public.page_views for select
  using (public.is_admin());
drop policy if exists page_views_admin_delete on public.page_views;
create policy page_views_admin_delete on public.page_views for delete
  using (public.is_admin());

-- Dữ liệu ban đầu
insert into public.packages (name, price, description, sort)
select * from (values
 ('1 câu yes/no',15000,'Câu trả lời dạng yes/no',1),
 ('1 câu chi tiết',30000,'Câu hỏi trả lời chi tiết hơn',2),
 ('2 câu',50000,'Hai câu hỏi',3),
 ('1 vấn đề (dưới 7 câu)',70000,'Đi sâu một vấn đề',4),
 ('30 phút',100000,'Xem trong 30 phút',5),
 ('40 phút',120000,'Xem trong 40 phút',6)
) as seed(name, price, description, sort)
where not exists (select 1 from public.packages);
insert into public.settings (key, value) values
 ('free_open','true'::jsonb), ('paid_open','true'::jsonb),
 ('tiktok_url','"https://www.tiktok.com/@dxt_98257"'::jsonb),
 ('payment_text','"MB Bank: 64505997799\nNội dung chuyển khoản: tên TikTok của bạn"'::jsonb),
 -- Ẩn câu chuyện = story 'false'::jsonb. TUYỆT ĐỐI không lưu SQL NULL vào
 -- cột value (jsonb NOT NULL): bản cũ gửi null khi ẩn nên database từ
 -- chối, khách vẫn thấy câu chuyện và quản trị không ẩn được.
 ('story','false'::jsonb), ('avg_minutes','5'::jsonb)
on conflict (key) do nothing;
-- Dọn giá trị story cũ dạng 'null'::jsonb thành false cho nhất quán.
update public.settings set value='false'::jsonb
 where key='story' and value='null'::jsonb;

-- Realtime cho cài đặt/bảng giá/khung bận (hàng chờ cập nhật bằng polling 5s
-- + view công khai, vì view không phát realtime trực tiếp).
do $$ begin
  alter publication supabase_realtime add table public.settings;
exception when duplicate_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.packages;
exception when duplicate_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.blocked_slots;
exception when duplicate_object then null; end $$;
-- Hàng chờ/lịch: realtime chỉ tới được admin (RLS chặn anon đọc bảng gốc),
-- khách vẫn cập nhật bằng polling thông minh.
do $$ begin
  alter publication supabase_realtime add table public.queue_entries;
exception when duplicate_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.bookings;
exception when duplicate_object then null; end $$;

-- ============================================================
-- Rà soát đông khách 17/12/2026 (chạy lại toàn bộ file vẫn an toàn,
-- BẮT BUỘC chạy lại để các khóa dưới đây có hiệu lực)
-- ============================================================
-- 1) Câu chuyện hiển thị: dọn dữ liệu cũ chỉ giữ phần đã tích chọn
--    (bảng settings khách đọc được qua API, không lưu phần riêng).
update public.settings set value = jsonb_build_object(
  'name', case when coalesce((value->'fields'->>'name')::boolean,true) then coalesce(value->>'name','') else '' end,
  'relationship', case when coalesce((value->'fields'->>'relationship')::boolean,true) then coalesce(value->>'relationship','') else '' end,
  'question', case when coalesce((value->'fields'->>'question')::boolean,true) then coalesce(value->>'question','') else '' end,
  'note', case when coalesce((value->'fields'->>'note')::boolean,false) then coalesce(value->>'note','') else '' end,
  'fields', coalesce(value->'fields','{"name":true,"relationship":true,"question":true,"note":false}'::jsonb))
where key='story' and jsonb_typeof(value)='object';
-- Khách chỉ đọc được các khóa cài đặt công khai, không đọc khóa lạ.
drop policy if exists set_read on public.settings;
create policy set_read on public.settings for select
  using (key in ('free_open','paid_open','tiktok_url','payment_text','story','avg_minutes')
         or public.is_admin());

-- 2) Khóa phía server: hàng đóng / gói ngừng bán / khung bận / giờ đã qua
--    đều bị chặn ở database, không chỉ ở giao diện (tab cũ, gọi API thẳng).
create or replace function public.setting_open(p_key text)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select (value)::boolean from public.settings where key=p_key), true);
$$;
create or replace function public.package_available(p_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.packages
    where id=p_id and active and not coalesce(deleted,false));
$$;
create or replace function public.booking_slot_ok(p_date date, p_window text,
  p_start text, p_duration int)
returns boolean language sql stable security definer set search_path = public as $$
  select
    -- giờ bắt đầu + thời lượng nằm trong khung đã chọn
    (split_part(p_start,':',1)::int*60 + split_part(p_start,':',2)::int
       >= split_part(split_part(p_window,'-',1),':',1)::int*60
          + split_part(split_part(p_window,'-',1),':',2)::int)
    and (split_part(p_start,':',1)::int*60 + split_part(p_start,':',2)::int + p_duration
       <= split_part(split_part(p_window,'-',2),':',1)::int*60
          + split_part(split_part(p_window,'-',2),':',2)::int)
    -- không trùng khung chủ kênh đã chặn bận
    and not exists (select 1 from public.blocked_slots b
      where b.date=p_date and (b.window_label is null or b.window_label=p_window))
    -- chưa qua giờ theo giờ Việt Nam (cho phép lệch 5 phút lúc tải bill)
    and ((p_date + p_start::time) at time zone 'Asia/Ho_Chi_Minh'
         > now() - interval '5 minutes')
    and p_date <= (now() at time zone 'Asia/Ho_Chi_Minh')::date + 90;
$$;

drop policy if exists queue_insert on public.queue_entries;
create policy queue_insert on public.queue_entries for insert
  with check (status = 'waiting' and confirmed_at is null
    and coalesce(admin_note,'') = '' and coalesce(manual_order,0) = 0
    and visitor_id is not null and char_length(visitor_id) between 8 and 64
    and public.visitor_active_queue(visitor_id) < 1
    and public.visitor_active_bookings(visitor_id) < 1
    and ((type = 'free' and package_id is null and bill_path is null
          and public.setting_open('free_open'))
      or (type = 'paid' and package_id is not null
          and public.setting_open('paid_open')
          and public.package_available(package_id)
          and bill_path like client_token::text || '/%')));
drop policy if exists booking_insert on public.bookings;
create policy booking_insert on public.bookings for insert
  with check (status = 'pending' and package_id is not null
    and coalesce(admin_note,'') = ''
    and visitor_id is not null and char_length(visitor_id) between 8 and 64
    and public.visitor_active_bookings(visitor_id) < 1
    and public.visitor_active_queue(visitor_id) < 1
    and public.package_available(package_id)
    and public.booking_slot_ok(date, window_label, start_time, duration)
    and bill_path like client_token::text || '/%');

-- 3) Chống 2 tab cùng lúc tạo 2 lượt active cho 1 trình duyệt.
--    Nếu dữ liệu cũ đã có trùng, bỏ qua index thay vì làm hỏng cả file SQL.
do $$ begin
  create unique index if not exists queue_one_active_per_visitor
    on public.queue_entries (visitor_id)
    where visitor_id is not null and status in ('waiting','confirmed','serving');
exception when others then
  raise notice 'Bo qua index queue_one_active_per_visitor: %', sqlerrm;
end $$;
do $$ begin
  create unique index if not exists booking_one_active_per_visitor
    on public.bookings (visitor_id)
    where visitor_id is not null and status in ('pending','confirmed');
exception when others then
  raise notice 'Bo qua index booking_one_active_per_visitor: %', sqlerrm;
end $$;

-- 4) Khách không tự khai được thời gian/snapshot (chống nhảy hàng, bóp méo
--    thống kê): server ép created_at=now(), xóa done/confirmed/snapshot
--    tự khai; snapshot gói do trigger snapshot_* điền lại sau đó.
create or replace function public.force_customer_insert_fields()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.created_at := now();
  new.done_at := null;
  if tg_table_name = 'queue_entries' then
    new.confirmed_at := null;
    new.price_snapshot := null;
    new.package_name_snapshot := null;
  end if;
  if tg_table_name = 'bookings' then
    new.confirmed_at := null;
    new.price_snapshot := null;
    new.package_name_snapshot := null;
  end if;
  return new;
end $$;
-- Trigger tên đứng trước trg_snapshot_* theo thứ tự alphabet để snapshot
-- được điền sau khi đã xóa giá trị tự khai.
drop trigger if exists trg_a_force_fields on public.queue_entries;
create trigger trg_a_force_fields before insert on public.queue_entries
  for each row execute function public.force_customer_insert_fields();
drop trigger if exists trg_a_force_fields on public.bookings;
create trigger trg_a_force_fields before insert on public.bookings
  for each row execute function public.force_customer_insert_fields();
create or replace function public.force_page_view_time()
returns trigger language plpgsql security definer set search_path = public as $$
begin new.created_at := now(); return new; end $$;
drop trigger if exists trg_force_page_view_time on public.page_views;
create trigger trg_force_page_view_time before insert on public.page_views
  for each row execute function public.force_page_view_time();

-- 5) Chặn giờ không trùng lặp + index cho truy vấn quản trị đông khách.
do $$ begin
  create unique index if not exists blocked_slots_unique_day_window
    on public.blocked_slots (date, coalesce(window_label,''));
exception when others then
  raise notice 'Bo qua index blocked_slots_unique_day_window: %', sqlerrm;
end $$;
create index if not exists queue_entries_status_created_idx
  on public.queue_entries (status, created_at);
create index if not exists bookings_status_date_idx
  on public.bookings (status, date, start_time);
create index if not exists blocked_slots_date_idx
  on public.blocked_slots (date);


-- ============================================================
-- Form theo vấn đề + mô tả detail (21/12/2026, chạy lại an toàn)
-- relationship = tình trạng theo vấn đề; detail = mô tả công việc/
-- ngành học/vấn đề; partner_* chỉ dùng cho tình yêu.
-- ============================================================
alter table public.queue_entries add column if not exists detail text default '';
alter table public.bookings add column if not exists detail text default '';
update public.queue_entries set detail='' where detail is null;
update public.bookings set detail='' where detail is null;
do $$ begin
  if not exists (select 1 from pg_constraint where conname='queue_detail_len') then
    alter table public.queue_entries add constraint queue_detail_len
      check (char_length(coalesce(detail,'')) <= 400);
  end if;
  if not exists (select 1 from pg_constraint where conname='booking_detail_len') then
    alter table public.bookings add constraint booking_detail_len
      check (char_length(coalesce(detail,'')) <= 400);
  end if;
end $$;
-- Lượt cũ không phải tình yêu mà còn dữ liệu người ấy do form cũ:
-- giữ nguyên để không mất dữ liệu, giao diện mới không hiện nữa.
drop function if exists public.get_my_details(uuid);
create function public.get_my_details(p_token uuid)
returns table(kind text, display_name text, partner_name text, relationship text,
  tiktok_name text, dob text, partner_dob text, question text, note text,
  contact text, status text, topic text, detail text)
language sql security definer set search_path = public as $$
  select 'queue', display_name, partner_name, relationship, tiktok_name, dob,
    partner_dob, question, note, ''::text, status, coalesce(topic,'other'),
    coalesce(detail,'')
  from public.queue_entries where client_token = p_token
  union all
  select 'booking', display_name, partner_name, relationship, tiktok_name, dob,
    partner_dob, question, note, contact, status, coalesce(topic,'other'),
    coalesce(detail,'')
  from public.bookings where client_token = p_token
  limit 1;
$$;
create or replace function public.edit_my_entry(p_token uuid, p_display_name text,
  p_partner_name text, p_relationship text, p_tiktok_name text, p_dob text,
  p_partner_dob text, p_question text, p_note text, p_topic text, p_detail text)
returns boolean language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if char_length(coalesce(p_display_name,'')) not between 1 and 80
     or char_length(coalesce(p_relationship,'')) not between 1 and 160
     or char_length(coalesce(p_tiktok_name,'')) not between 1 and 80
     or char_length(coalesce(p_question,'')) not between 1 and 600
     or char_length(coalesce(p_partner_name,'')) > 80
     or char_length(coalesce(p_note,'')) > 400
     or char_length(coalesce(p_detail,'')) > 400
     or char_length(coalesce(p_dob,'')) > 40
     or char_length(coalesce(p_partner_dob,'')) > 40
     or coalesce(p_topic,'other') not in ('love','work','study','other') then
    raise exception 'invalid_input';
  end if;
  update public.queue_entries set display_name=p_display_name,
    partner_name=case when coalesce(p_topic,'other')='love' then coalesce(p_partner_name,'') else '' end,
    relationship=p_relationship,
    tiktok_name=p_tiktok_name, dob=coalesce(p_dob,''),
    partner_dob=case when coalesce(p_topic,'other')='love' then coalesce(p_partner_dob,'') else '' end,
    question=p_question, note=coalesce(p_note,''),
    topic=coalesce(p_topic,'other'),
    detail=case when coalesce(p_topic,'other')='love' then '' else coalesce(p_detail,'') end
  where client_token = p_token and status in ('waiting','confirmed');
  get diagnostics n = row_count; return n > 0;
end $$;
create or replace function public.edit_my_booking(p_token uuid, p_display_name text,
  p_partner_name text, p_relationship text, p_tiktok_name text, p_dob text,
  p_partner_dob text, p_question text, p_note text, p_contact text,
  p_topic text, p_detail text)
returns boolean language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if char_length(coalesce(p_display_name,'')) not between 1 and 80
     or char_length(coalesce(p_relationship,'')) not between 1 and 160
     or char_length(coalesce(p_tiktok_name,'')) not between 1 and 80
     or char_length(coalesce(p_question,'')) not between 1 and 600
     or char_length(coalesce(p_partner_name,'')) > 80
     or char_length(coalesce(p_note,'')) > 400
     or char_length(coalesce(p_detail,'')) > 400
     or char_length(coalesce(p_dob,'')) > 40
     or char_length(coalesce(p_partner_dob,'')) > 40
     or coalesce(p_topic,'other') not in ('love','work','study','other')
     or char_length(regexp_replace(coalesce(p_contact,''),'\D','','g')) < 9 then
    raise exception 'invalid_input';
  end if;
  update public.bookings set display_name=p_display_name,
    partner_name=case when coalesce(p_topic,'other')='love' then coalesce(p_partner_name,'') else '' end,
    relationship=p_relationship,
    tiktok_name=p_tiktok_name, dob=coalesce(p_dob,''),
    partner_dob=case when coalesce(p_topic,'other')='love' then coalesce(p_partner_dob,'') else '' end,
    question=p_question, note=coalesce(p_note,''), contact=p_contact,
    topic=coalesce(p_topic,'other'),
    detail=case when coalesce(p_topic,'other')='love' then '' else coalesce(p_detail,'') end
  where client_token = p_token and status in ('pending','confirmed');
  get diagnostics n = row_count; return n > 0;
end $$;
grant execute on function public.get_my_details(uuid) to anon, authenticated;
grant execute on function public.edit_my_entry(uuid,text,text,text,text,text,text,text,text,text,text) to anon, authenticated;
grant execute on function public.edit_my_booking(uuid,text,text,text,text,text,text,text,text,text,text,text) to anon, authenticated;

-- ============================================================
-- Hữu duyên CHỈ 1 LẦN + năn nỉ reader (23/12/2026, chạy lại an toàn,
-- BẮT BUỘC chạy lại toàn bộ file để khóa phía server có hiệu lực)
-- Dấu vết khớp lượt hữu duyên ĐÃ XEM XONG (done) trước đó theo bất kỳ:
-- visitor_id (trình duyệt), device_fp (hash dấu vết thiết bị, chỉ lưu
-- hash), tên TikTok chuẩn hóa (bỏ @, chữ thường), hoặc họ tên chuẩn hóa
-- + ngày sinh. Đổi trình duyệt/máy mà giữ TikTok hoặc tên+ngày sinh
-- vẫn bị chặn; đổi cả TikTok + tên + ngày sinh + thiết bị thì không
-- hệ thống nào nhận ra được (giới hạn thật, xem README).
-- ============================================================
alter table public.queue_entries add column if not exists device_fp text;
alter table public.bookings add column if not exists device_fp text;
create index if not exists queue_free_done_visitor_idx
  on public.queue_entries (visitor_id) where type='free' and status='done';
create index if not exists queue_free_done_fp_idx
  on public.queue_entries (device_fp) where type='free' and status='done';

create or replace function public.norm_tiktok(p text)
returns text language sql immutable as $$
  select regexp_replace(lower(trim(coalesce(p,''))), '^@|\s', '', 'g');
$$;
create or replace function public.norm_name_dob(p_name text, p_dob text)
returns text language sql immutable as $$
  select case when length(regexp_replace(coalesce(p_dob,''), '\D', '', 'g')) >= 4
    and trim(coalesce(p_name,'')) <> ''
  then regexp_replace(
         translate(lower(trim(p_name)),
           'àáâãèéêìíòóôõùúýăđơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ',
           'aaaaeeeiioooouuyadouaaaaaaaaaaaaeeeeeeeeiioooooooooooouuuuuuuyyyy'),
         '[^a-z0-9]+', ' ', 'g')
       || '|' || regexp_replace(p_dob, '\D', '', 'g')
  else '' end;
$$;

-- Lượt cho phép hữu duyên lại (admin bấm "Cho hữu duyên lại" hoặc chấp
-- nhận năn nỉ): mỗi dòng chỉ dùng được đúng 1 lần rồi bị tiêu thụ.
create table if not exists public.free_allowances (
  id uuid primary key default gen_random_uuid(),
  visitor_id text, device_fp text, tiktok_norm text default '',
  name_dob_key text default '', display_name text default '',
  created_at timestamptz default now(), consumed_at timestamptz
);
alter table public.free_allowances enable row level security;
drop policy if exists free_allow_admin on public.free_allowances;
create policy free_allow_admin on public.free_allowances for all
  using (public.is_admin()) with check (public.is_admin());

-- Yêu cầu năn nỉ reader của khách bị chặn hữu duyên lần 2.
create table if not exists public.free_plea_requests (
  id uuid primary key default gen_random_uuid(),
  plea_token uuid not null unique,
  visitor_id text not null, device_fp text,
  display_name text not null check (char_length(display_name) between 1 and 80),
  tiktok_name text not null check (char_length(tiktok_name) between 1 and 80),
  dob text default '' check (char_length(coalesce(dob,'')) <= 40),
  message text not null check (char_length(message) between 3 and 300),
  status text not null default 'pending'
    check (status in ('pending','accepted','rejected')),
  created_at timestamptz default now(), decided_at timestamptz
);
alter table public.free_plea_requests enable row level security;
drop policy if exists plea_admin on public.free_plea_requests;
create policy plea_admin on public.free_plea_requests for all
  using (public.is_admin()) with check (public.is_admin());
-- Khách KHÔNG insert/select trực tiếp bảng này; chỉ qua RPC bên dưới
-- (submit kiểm tra thật sự bị chặn + chống spam 1 pending/danh tính,
-- status chỉ xem bằng token bí mật của chính mình).

create or replace function public.free_identity_blocked(
  p_visitor text, p_fp text, p_tiktok text, p_name text, p_dob text)
returns text language sql stable security definer set search_path = public as $$
  select case
    when exists (select 1 from public.queue_entries q
      where q.type='free' and q.status='done' and (
        (coalesce(p_visitor,'') <> '' and q.visitor_id = p_visitor)
        or (coalesce(p_fp,'') <> '' and q.device_fp = p_fp)
        or (public.norm_tiktok(p_tiktok) <> ''
            and public.norm_tiktok(q.tiktok_name) = public.norm_tiktok(p_tiktok))
        or (public.norm_name_dob(p_name,p_dob) <> ''
            and public.norm_name_dob(q.display_name,q.dob)
              = public.norm_name_dob(p_name,p_dob))))
      then 'done'
    when exists (select 1 from public.queue_entries q
      where q.type='free' and q.status in ('waiting','serving') and (
        (coalesce(p_visitor,'') <> '' and q.visitor_id = p_visitor)
        or (coalesce(p_fp,'') <> '' and q.device_fp = p_fp)
        or (public.norm_tiktok(p_tiktok) <> ''
            and public.norm_tiktok(q.tiktok_name) = public.norm_tiktok(p_tiktok))
        or (public.norm_name_dob(p_name,p_dob) <> ''
            and public.norm_name_dob(q.display_name,q.dob)
              = public.norm_name_dob(p_name,p_dob))))
      then 'active'
    else '' end;
$$;

create or replace function public.enforce_free_once()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_block text; v_allow uuid;
begin
  if new.type <> 'free' or public.is_admin() then return new; end if;
  -- Khóa theo từng dấu vết để 2 tab/trình duyệt gửi cùng lúc không lách được
  perform pg_advisory_xact_lock(hashtext('free:' || coalesce(new.visitor_id,'')));
  perform pg_advisory_xact_lock(hashtext('free:' || coalesce(new.device_fp,'')));
  perform pg_advisory_xact_lock(hashtext('free:' || public.norm_tiktok(new.tiktok_name)));
  perform pg_advisory_xact_lock(hashtext('free:' || public.norm_name_dob(new.display_name,new.dob)));
  select id into v_allow from public.free_allowances a
   where a.consumed_at is null and (
     (coalesce(new.visitor_id,'') <> '' and a.visitor_id = new.visitor_id)
     or (coalesce(new.device_fp,'') <> '' and a.device_fp = new.device_fp)
     or (public.norm_tiktok(new.tiktok_name) <> '' and a.tiktok_norm = public.norm_tiktok(new.tiktok_name))
     or (public.norm_name_dob(new.display_name,new.dob) <> ''
         and a.name_dob_key = public.norm_name_dob(new.display_name,new.dob)))
   order by created_at limit 1 for update;
  if v_allow is not null then
    update public.free_allowances set consumed_at = now() where id = v_allow;
    return new;
  end if;
  v_block := public.free_identity_blocked(new.visitor_id, new.device_fp,
    new.tiktok_name, new.display_name, new.dob);
  if v_block = 'done' then
    raise exception 'free_once_used'
      using hint = 'bạn đã được hữu duyên rồi hãy năn nỉ reader hoặc chuyển sang xem mất phí nhé';
  elsif v_block = 'active' then
    raise exception 'free_already_active';
  end if;
  return new;
end $$;
drop trigger if exists trg_enforce_free_once on public.queue_entries;
create trigger trg_enforce_free_once before insert on public.queue_entries
  for each row execute function public.enforce_free_once();

-- Bắt buộc có dấu vết thiết bị khi xếp hàng (trang mới luôn gửi hash;
-- trang cũ còn cache không gửi sẽ bị từ chối thay vì lách khóa).
drop policy if exists queue_insert on public.queue_entries;
create policy queue_insert on public.queue_entries for insert
  with check (status = 'waiting' and confirmed_at is null
    and coalesce(admin_note,'') = '' and coalesce(manual_order,0) = 0
    and visitor_id is not null and char_length(visitor_id) between 8 and 64
    and device_fp is not null and char_length(device_fp) between 16 and 128
    and public.visitor_active_queue(visitor_id) < 1
    and public.visitor_active_bookings(visitor_id) < 1
    and ((type = 'free' and package_id is null and bill_path is null
          and public.setting_open('free_open'))
      or (type = 'paid' and package_id is not null
          and public.setting_open('paid_open')
          and public.package_available(package_id)
          and bill_path like client_token::text || '/%')));

-- Admin cho 1 khách hữu duyên lại 1 lần (từ thẻ hàng chờ/lịch sử).
create or replace function public.admin_allow_free_again(p_entry_id uuid)
returns boolean language plpgsql security definer set search_path = public as $$
declare r record;
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  select visitor_id, device_fp, display_name, tiktok_name, dob into r
    from public.queue_entries where id = p_entry_id;
  if not found then
    select visitor_id, device_fp, display_name, tiktok_name, dob into r
      from public.bookings where id = p_entry_id;
  end if;
  if not found then return false; end if;
  insert into public.free_allowances
    (visitor_id, device_fp, tiktok_norm, name_dob_key, display_name)
  values (r.visitor_id, r.device_fp, public.norm_tiktok(r.tiktok_name),
    public.norm_name_dob(r.display_name, r.dob), r.display_name);
  return true;
end $$;
grant execute on function public.admin_allow_free_again(uuid) to authenticated;

-- Khách gửi năn nỉ: chỉ khi thật sự đã hữu duyên xong (bị chặn),
-- chống spam: 1 yêu cầu pending cho mỗi danh tính dấu vết.
create or replace function public.submit_free_plea(
  p_token uuid, p_visitor text, p_device_fp text, p_display_name text,
  p_tiktok text, p_dob text, p_message text)
returns text language plpgsql security definer set search_path = public as $$
declare v_status text;
begin
  if char_length(coalesce(p_message,'')) not between 3 and 300
     or char_length(coalesce(p_display_name,'')) not between 1 and 80
     or char_length(coalesce(p_tiktok,'')) not between 1 and 80
     or char_length(coalesce(p_visitor,'')) not between 8 and 64
     or char_length(coalesce(p_device_fp,'')) not between 16 and 128 then
    raise exception 'invalid_input';
  end if;
  perform pg_advisory_xact_lock(hashtext('plea:' || p_visitor));
  perform pg_advisory_xact_lock(hashtext('plea:' || coalesce(p_device_fp,'')));
  perform pg_advisory_xact_lock(hashtext('plea:' || public.norm_tiktok(p_tiktok)));
  select status into v_status from public.free_plea_requests
   where plea_token = p_token;
  if found then return v_status; end if;
  -- Đã được cho phép lại rồi thì báo accepted, không tạo yêu cầu thừa
  if exists (select 1 from public.free_allowances a
      where a.consumed_at is null and (
        a.visitor_id = p_visitor or a.device_fp = p_device_fp
        or a.tiktok_norm = public.norm_tiktok(p_tiktok)
        or (public.norm_name_dob(p_display_name,p_dob) <> ''
            and a.name_dob_key = public.norm_name_dob(p_display_name,p_dob)))) then
    return 'accepted';
  end if;
  if public.free_identity_blocked(p_visitor,p_device_fp,p_tiktok,p_display_name,p_dob) <> 'done' then
    raise exception 'free_not_blocked';
  end if;
  select status into v_status from public.free_plea_requests p
   where p.status='pending' and (
     p.visitor_id = p_visitor or p.device_fp = p_device_fp
     or public.norm_tiktok(p.tiktok_name) = public.norm_tiktok(p_tiktok)
     or (public.norm_name_dob(p_display_name,p_dob) <> ''
         and public.norm_name_dob(p.display_name,p.dob)
           = public.norm_name_dob(p_display_name,p_dob)))
   order by created_at limit 1;
  if found then return 'pending'; end if;
  -- Bị từ chối thì 7 ngày sau mới năn nỉ lại được (chống spam năn nỉ)
  if exists (select 1 from public.free_plea_requests p
      where p.status='rejected'
        and coalesce(p.decided_at,p.created_at) > now() - interval '7 days'
        and (p.visitor_id = p_visitor or p.device_fp = p_device_fp
          or public.norm_tiktok(p.tiktok_name) = public.norm_tiktok(p_tiktok)
          or (public.norm_name_dob(p_display_name,p_dob) <> ''
              and public.norm_name_dob(p.display_name,p.dob)
                = public.norm_name_dob(p_display_name,p_dob)))) then
    return 'rejected';
  end if;
  insert into public.free_plea_requests
    (plea_token, visitor_id, device_fp, display_name, tiktok_name, dob, message)
  values (p_token, p_visitor, p_device_fp, p_display_name, p_tiktok,
    coalesce(p_dob,''), p_message);
  return 'pending';
end $$;
grant execute on function public.submit_free_plea(uuid,text,text,text,text,text,text)
  to anon, authenticated;

create or replace function public.get_free_plea_status(p_token uuid)
returns text language sql stable security definer set search_path = public as $$
  select status from public.free_plea_requests where plea_token = p_token;
$$;
grant execute on function public.get_free_plea_status(uuid) to anon, authenticated;

-- Admin duyệt năn nỉ: chấp nhận = cấp đúng 1 lượt hữu duyên lại
-- cho danh tính dấu vết của yêu cầu; từ chối = vẫn bị chặn.
create or replace function public.admin_decide_free_plea(p_id uuid, p_accept boolean)
returns boolean language plpgsql security definer set search_path = public as $$
declare r record; n int;
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  update public.free_plea_requests
     set status = case when p_accept then 'accepted' else 'rejected' end,
         decided_at = now()
   where id = p_id and status = 'pending'
   returning visitor_id, device_fp, display_name, tiktok_name, dob into r;
  get diagnostics n = row_count;
  if n = 0 then return false; end if;
  if p_accept then
    insert into public.free_allowances
      (visitor_id, device_fp, tiktok_norm, name_dob_key, display_name)
    values (r.visitor_id, r.device_fp, public.norm_tiktok(r.tiktok_name),
      public.norm_name_dob(r.display_name, r.dob), r.display_name);
  end if;
  return true;
end $$;
grant execute on function public.admin_decide_free_plea(uuid,boolean) to authenticated;

do $$ begin
  alter publication supabase_realtime add table public.free_plea_requests;
exception when duplicate_object then null; end $$;

-- ============================================================
-- RÀ SOÁT DÙNG NHIỀU 23/12/2026 (chạy lại an toàn, BẮT BUỘC chạy
-- lại toàn bộ file): vá lách chuẩn hóa + khóa view/RPC.
-- ============================================================
-- 1) Chuẩn hóa TikTok chặt hơn: bỏ mọi @ đầu, chỉ giữ chữ/số/./_
create or replace function public.norm_tiktok(p text)
returns text language sql immutable as $$
  select regexp_replace(regexp_replace(lower(trim(coalesce(p,''))), '^@+', ''),
                        '[^a-z0-9._]', '', 'g');
$$;
-- 2) Ngày sinh chuẩn hóa mọi định dạng: 12/03/1998 = 1998-03-12 =
--    12.3.98; chỉ năm 1998 = 'y1998'. Trước đây so chuỗi số thô nên
--    đổi định dạng ngày sinh là lách được khớp tên+ngày sinh.
create or replace function public.norm_dob_key(p text)
returns text language plpgsql immutable as $$
declare nums text[]; a int; b int; c int; y int; m int; d int; yr text;
begin
  select array_agg(x[1]) into nums
    from regexp_matches(coalesce(p,''), '\d+', 'g') as x;
  if nums is not null and array_length(nums,1) >= 3 then
    a := nums[1]::int; b := nums[2]::int; c := nums[3]::int;
    if length(nums[1]) = 4 or a > 31 then y:=a; m:=b; d:=c;
    else d:=a; m:=b; y:=case when c < 100 then (case when c > 30 then 1900+c else 2000+c end) else c end;
    end if;
    if y between 1900 and 2100 and m between 1 and 12 and d between 1 and 31 then
      return y::text || '-' || lpad(m::text,2,'0') || '-' || lpad(d::text,2,'0');
    end if;
  end if;
  select x into yr from unnest(coalesce(nums,'{}')) as x
   where length(x)=4 and x::int between 1900 and 2100 limit 1;
  if yr is not null then return 'y' || yr; end if;
  return '';
end $$;
create or replace function public.norm_name_dob(p_name text, p_dob text)
returns text language sql immutable as $$
  select case when public.norm_dob_key(p_dob) <> ''
    and trim(coalesce(p_name,'')) <> ''
  then btrim(regexp_replace(
         translate(lower(trim(p_name)),
           'àáâãèéêìíòóôõùúýăđơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ',
           'aaaaeeeiioooouuyadouaaaaaaaaaaaaeeeeeeeeiioooooooooooouuuuuuuyyyy'),
         '[^a-z0-9]+', ' ', 'g'))
       || '|' || public.norm_dob_key(p_dob)
  else '' end;
$$;
-- 3) View công khai chỉ đọc: thu hồi quyền ghi (view đơn giản có thể
--    ghi xuyên xuống bảng gốc nếu được cấp quyền ghi).
revoke insert, update, delete, truncate, references, trigger
  on public.public_queue, public.public_booking_slots,
     public.public_blocked_slots from anon, authenticated, public;
grant select on public.public_queue, public.public_booking_slots,
  public.public_blocked_slots to anon, authenticated;
-- 4) Hàm kiểm tra dấu vết không cho khách gọi trực tiếp để dò danh tính.
revoke execute on function
  public.free_identity_blocked(text,text,text,text,text)
  from public, anon, authenticated;
-- 5) Cho hữu duyên lại: bấm đúp / 2 máy cùng bấm không cấp thừa lượt.
create or replace function public.admin_allow_free_again(p_entry_id uuid)
returns boolean language plpgsql security definer set search_path = public as $$
declare r record;
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  select visitor_id, device_fp, display_name, tiktok_name, dob into r
    from public.queue_entries where id = p_entry_id;
  if not found then
    select visitor_id, device_fp, display_name, tiktok_name, dob into r
      from public.bookings where id = p_entry_id;
  end if;
  if not found then return false; end if;
  perform pg_advisory_xact_lock(hashtext('allow:' || coalesce(r.visitor_id,'')));
  perform pg_advisory_xact_lock(hashtext('allow:' || coalesce(r.device_fp,'')));
  perform pg_advisory_xact_lock(hashtext('allow:' || public.norm_tiktok(r.tiktok_name)));
  if exists (select 1 from public.free_allowances a
      where a.consumed_at is null and (
        (coalesce(r.visitor_id,'') <> '' and a.visitor_id = r.visitor_id)
        or (coalesce(r.device_fp,'') <> '' and a.device_fp = r.device_fp)
        or (public.norm_tiktok(r.tiktok_name) <> ''
            and a.tiktok_norm = public.norm_tiktok(r.tiktok_name))
        or (public.norm_name_dob(r.display_name,r.dob) <> ''
            and a.name_dob_key = public.norm_name_dob(r.display_name,r.dob)))) then
    return true; -- đã có lượt cho phép chưa dùng, không cấp thêm
  end if;
  insert into public.free_allowances
    (visitor_id, device_fp, tiktok_norm, name_dob_key, display_name)
  values (r.visitor_id, r.device_fp, public.norm_tiktok(r.tiktok_name),
    public.norm_name_dob(r.display_name, r.dob), r.display_name);
  return true;
end $$;
grant execute on function public.admin_allow_free_again(uuid) to authenticated;
-- 6) Năn nỉ: token cũ bị từ chối quá 7 ngày thì năn nỉ lại được;
--    đang pending gửi lại thì cập nhật lời năn nỉ mới nhất;
--    tiktok rỗng không khớp nhầm allowance trống.
create or replace function public.submit_free_plea(
  p_token uuid, p_visitor text, p_device_fp text, p_display_name text,
  p_tiktok text, p_dob text, p_message text)
returns text language plpgsql security definer set search_path = public as $$
declare v_status text; v_decided timestamptz;
begin
  if char_length(coalesce(p_message,'')) not between 3 and 300
     or char_length(coalesce(p_display_name,'')) not between 1 and 80
     or char_length(coalesce(p_tiktok,'')) not between 1 and 80
     or public.norm_tiktok(p_tiktok) = ''
     or char_length(coalesce(p_visitor,'')) not between 8 and 64
     or char_length(coalesce(p_device_fp,'')) not between 16 and 128 then
    raise exception 'invalid_input';
  end if;
  perform pg_advisory_xact_lock(hashtext('plea:' || p_visitor));
  perform pg_advisory_xact_lock(hashtext('plea:' || coalesce(p_device_fp,'')));
  perform pg_advisory_xact_lock(hashtext('plea:' || public.norm_tiktok(p_tiktok)));
  select status, decided_at into v_status, v_decided
    from public.free_plea_requests where plea_token = p_token;
  if found then
    if v_status = 'pending' then
      update public.free_plea_requests
         set message = p_message, display_name = p_display_name,
             tiktok_name = p_tiktok, dob = coalesce(p_dob,'')
       where plea_token = p_token;
      return 'pending';
    elsif v_status = 'accepted' then
      return 'accepted';
    elsif coalesce(v_decided, now()) > now() - interval '7 days' then
      return 'rejected';
    else
      delete from public.free_plea_requests where plea_token = p_token;
    end if;
  end if;
  if exists (select 1 from public.free_allowances a
      where a.consumed_at is null and (
        a.visitor_id = p_visitor or a.device_fp = p_device_fp
        or (public.norm_tiktok(p_tiktok) <> ''
            and a.tiktok_norm = public.norm_tiktok(p_tiktok))
        or (public.norm_name_dob(p_display_name,p_dob) <> ''
            and a.name_dob_key = public.norm_name_dob(p_display_name,p_dob)))) then
    return 'accepted';
  end if;
  if public.free_identity_blocked(p_visitor,p_device_fp,p_tiktok,p_display_name,p_dob) <> 'done' then
    raise exception 'free_not_blocked';
  end if;
  select status into v_status from public.free_plea_requests p
   where p.status='pending' and (
     p.visitor_id = p_visitor or p.device_fp = p_device_fp
     or public.norm_tiktok(p.tiktok_name) = public.norm_tiktok(p_tiktok)
     or (public.norm_name_dob(p_display_name,p_dob) <> ''
         and public.norm_name_dob(p.display_name,p.dob)
           = public.norm_name_dob(p_display_name,p_dob)))
   order by created_at limit 1;
  if found then return 'pending'; end if;
  if exists (select 1 from public.free_plea_requests p
      where p.status='rejected'
        and coalesce(p.decided_at,p.created_at) > now() - interval '7 days'
        and (p.visitor_id = p_visitor or p.device_fp = p_device_fp
          or public.norm_tiktok(p.tiktok_name) = public.norm_tiktok(p_tiktok)
          or (public.norm_name_dob(p_display_name,p_dob) <> ''
              and public.norm_name_dob(p.display_name,p.dob)
                = public.norm_name_dob(p_display_name,p_dob)))) then
    return 'rejected';
  end if;
  insert into public.free_plea_requests
    (plea_token, visitor_id, device_fp, display_name, tiktok_name, dob, message)
  values (p_token, p_visitor, p_device_fp, p_display_name, p_tiktok,
    coalesce(p_dob,''), p_message);
  return 'pending';
end $$;
grant execute on function public.submit_free_plea(uuid,text,text,text,text,text,text)
  to anon, authenticated;

-- Vá tiếp từ audit SQL: sửa danh tính khi edit, thứ tự tiêu thụ
-- lượt cho phép, trạng thái confirmed, khóa plea, booking fingerprint.
create or replace function public.free_identity_blocked(
  p_visitor text, p_fp text, p_tiktok text, p_name text, p_dob text)
returns text language sql stable security definer set search_path = public as $$
  select case
    when exists (select 1 from public.queue_entries q
      where q.type='free' and q.status='done' and (
        (coalesce(p_visitor,'') <> '' and q.visitor_id = p_visitor)
        or (coalesce(p_fp,'') <> '' and q.device_fp = p_fp)
        or (public.norm_tiktok(p_tiktok) <> ''
            and public.norm_tiktok(q.tiktok_name) = public.norm_tiktok(p_tiktok))
        or (public.norm_name_dob(p_name,p_dob) <> ''
            and public.norm_name_dob(q.display_name,q.dob)
              = public.norm_name_dob(p_name,p_dob))))
      then 'done'
    when exists (select 1 from public.queue_entries q
      where q.type='free' and q.status in ('waiting','confirmed','serving') and (
        (coalesce(p_visitor,'') <> '' and q.visitor_id = p_visitor)
        or (coalesce(p_fp,'') <> '' and q.device_fp = p_fp)
        or (public.norm_tiktok(p_tiktok) <> ''
            and public.norm_tiktok(q.tiktok_name) = public.norm_tiktok(p_tiktok))
        or (public.norm_name_dob(p_name,p_dob) <> ''
            and public.norm_name_dob(q.display_name,q.dob)
              = public.norm_name_dob(p_name,p_dob))))
      then 'active'
    else '' end;
$$;
revoke execute on function public.free_identity_blocked(text,text,text,text,text)
  from public, anon, authenticated;
revoke execute on function public.admin_allow_free_again(uuid),
  public.admin_decide_free_plea(uuid,boolean) from public, anon;
grant execute on function public.admin_allow_free_again(uuid),
  public.admin_decide_free_plea(uuid,boolean) to authenticated;

-- Thứ tự đúng: đang có lượt active -> chặn (không tiêu thụ allowance);
-- đã done -> bắt buộc có allowance mới qua và tiêu thụ đúng 1;
-- chưa từng hữu duyên -> qua, KHÔNG tiêu thụ allowance dành cho sau này.
create or replace function public.enforce_free_once()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_block text; v_allow uuid;
begin
  if new.type <> 'free' or public.is_admin() then return new; end if;
  perform pg_advisory_xact_lock(hashtextextended('free:v:' || coalesce(new.visitor_id,''),0));
  perform pg_advisory_xact_lock(hashtextextended('free:f:' || coalesce(new.device_fp,''),0));
  perform pg_advisory_xact_lock(hashtextextended('free:t:' || public.norm_tiktok(new.tiktok_name),0));
  perform pg_advisory_xact_lock(hashtextextended('free:n:' || public.norm_name_dob(new.display_name,new.dob),0));
  v_block := public.free_identity_blocked(new.visitor_id, new.device_fp,
    new.tiktok_name, new.display_name, new.dob);
  if v_block = 'active' then
    raise exception 'free_already_active';
  elsif v_block = 'done' then
    select id into v_allow from public.free_allowances a
     where a.consumed_at is null and (
       (coalesce(new.visitor_id,'') <> '' and a.visitor_id = new.visitor_id)
       or (coalesce(new.device_fp,'') <> '' and a.device_fp = new.device_fp)
       or (public.norm_tiktok(new.tiktok_name) <> '' and a.tiktok_norm = public.norm_tiktok(new.tiktok_name))
       or (public.norm_name_dob(new.display_name,new.dob) <> ''
           and a.name_dob_key = public.norm_name_dob(new.display_name,new.dob)))
     order by created_at limit 1 for update;
    if v_allow is null then
      raise exception 'free_once_used'
        using hint = 'bạn đã được hữu duyên rồi hãy năn nỉ reader hoặc chuyển sang xem mất phí nhé';
    end if;
    update public.free_allowances set consumed_at = now() where id = v_allow;
  end if;
  return new;
end $$;

-- Chặn lách qua sửa thông tin: khách sửa tên/TikTok/ngày sinh của lượt
-- hữu duyên đang chờ thành danh tính đã hữu duyên xong thì bị chặn.
create or replace function public.guard_free_identity_edit()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_admin() or new.type <> 'free' then return new; end if;
  if new.visitor_id is distinct from old.visitor_id
     or new.device_fp is distinct from old.device_fp then
    raise exception 'free_identity_frozen';
  end if;
  if (new.display_name is distinct from old.display_name
      or new.tiktok_name is distinct from old.tiktok_name
      or new.dob is distinct from old.dob)
     and old.status in ('waiting','confirmed') then
    if exists (select 1 from public.queue_entries q
        where q.id <> old.id and q.type='free' and q.status='done' and (
          (coalesce(new.visitor_id,'') <> '' and q.visitor_id = new.visitor_id)
          or (coalesce(new.device_fp,'') <> '' and q.device_fp = new.device_fp)
          or (public.norm_tiktok(new.tiktok_name) <> ''
              and public.norm_tiktok(q.tiktok_name) = public.norm_tiktok(new.tiktok_name))
          or (public.norm_name_dob(new.display_name,new.dob) <> ''
              and public.norm_name_dob(q.display_name,q.dob)
                = public.norm_name_dob(new.display_name,new.dob))))
       and not exists (select 1 from public.free_allowances a
        where a.consumed_at is null and (
          a.visitor_id = new.visitor_id or a.device_fp = new.device_fp
          or (public.norm_tiktok(new.tiktok_name) <> ''
              and a.tiktok_norm = public.norm_tiktok(new.tiktok_name))
          or (public.norm_name_dob(new.display_name,new.dob) <> ''
              and a.name_dob_key = public.norm_name_dob(new.display_name,new.dob)))) then
      raise exception 'free_once_used'
        using hint = 'bạn đã được hữu duyên rồi hãy năn nỉ reader hoặc chuyển sang xem mất phí nhé';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists trg_guard_free_identity_edit on public.queue_entries;
create trigger trg_guard_free_identity_edit before update on public.queue_entries
  for each row execute function public.guard_free_identity_edit();

-- Đặt lịch riêng cũng bắt buộc dấu vết thiết bị như hàng chờ.
drop policy if exists booking_insert on public.bookings;
create policy booking_insert on public.bookings for insert
  with check (status = 'pending' and package_id is not null
    and coalesce(admin_note,'') = ''
    and visitor_id is not null and char_length(visitor_id) between 8 and 64
    and device_fp is not null and char_length(device_fp) between 16 and 128
    and public.visitor_active_bookings(visitor_id) < 1
    and public.visitor_active_queue(visitor_id) < 1
    and public.package_available(package_id)
    and public.booking_slot_ok(date, window_label, start_time, duration)
    and bill_path like client_token::text || '/%');
