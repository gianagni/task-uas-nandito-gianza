begin;

do $seed$
declare
  -- Set this to the email of an existing, empty testing account.
  target_email constant text := 'dosen@example.com';

  demo_zone constant text := 'Asia/Jakarta';
  seed_time constant timestamptz := now();
  today constant date := (seed_time at time zone demo_zone)::date;
  next_midnight constant timestamptz := ((today + 1)::timestamp at time zone demo_zone);
  due_soon constant timestamptz := seed_time + least(interval '90 minutes', (next_midnight - seed_time) / 3);
  due_later constant timestamptz := due_soon + (next_midnight - due_soon) / 2;
  target_user_id uuid;
  category_ids jsonb;
  tasks_with_history integer;
begin
  begin
    select account.id into strict target_user_id
    from auth.users as account
    where lower(account.email) = lower(target_email);
  exception
    when no_data_found then
      raise exception 'Demo seed stopped: no user found for "%". Create the testing account first.', target_email;
    when too_many_rows then
      raise exception 'Demo seed stopped: more than one user matches "%". Use a unique testing email.', target_email;
  end;

  -- Serialize seed runs for this account before checking either table.
  perform pg_advisory_xact_lock(hashtextextended('taskflow-demo:' || target_user_id::text, 0));

  if exists (select 1 from public.tasks where user_id = target_user_id)
    or exists (select 1 from public.categories where user_id = target_user_id) then
    raise exception 'Demo seed stopped: "%" already has tasks or categories. Use an empty testing account.', target_email;
  end if;

  with inserted_categories as (
    insert into public.categories (user_id, name, color, icon)
    values
      (target_user_id, 'Work', '#5B8DEF', 'briefcase'),
      (target_user_id, 'Personal', '#2BB673', 'user'),
      (target_user_id, 'Study', '#9B6DFF', 'book'),
      (target_user_id, 'Shopping', '#F5B841', 'bag')
    returning id, name
  )
  select jsonb_object_agg(name, id) into category_ids
  from inserted_categories;

  with demo_tasks (category_name, title, description, priority, status, due_date) as (
    values
      -- Overdue (2)
      ('Work', 'Kirim laporan mingguan',
       'Ringkas progres sprint dan kirim laporan ke grup tim.', 'high', 'in_progress',
       ((today - 1) + time '17:00') at time zone demo_zone),
      ('Personal', 'Bayar tagihan internet',
       'Bayar tagihan bulanan dan simpan bukti pembayaran.', 'medium', 'done',
       ((today - 2) + time '12:00') at time zone demo_zone),

      -- Today (3). Both future deadlines stay within today, even close to midnight.
      ('Study', 'Selesaikan proyek React Native',
       'Uji alur tambah dan edit tugas, lalu siapkan build demo untuk dosen.', 'high', 'in_progress', due_soon),
      ('Shopping', 'Belanja kebutuhan dapur',
       'Beli telur, beras, sayur, dan buah untuk minggu ini.', 'medium', 'todo', due_later),
      ('Work', 'Rangkum hasil stand-up',
       'Catat keputusan dan bagikan daftar tindak lanjut ke tim.', 'low', 'done', seed_time),

      -- Tomorrow (3)
      ('Work', 'Rapat koordinasi tim',
       'Siapkan agenda, daftar kendala, dan estimasi pekerjaan yang tersisa.', 'medium', 'todo',
       ((today + 1) + time '09:30') at time zone demo_zone),
      ('Study', 'Belajar untuk ujian mobile',
       'Ulangi materi navigasi, state, dan penyimpanan lokal. Kerjakan lima soal latihan.', 'high', 'todo',
       ((today + 1) + time '14:00') at time zone demo_zone),
      ('Personal', 'Ambil paket di lobi',
       'Bawa kode pengambilan dan cek kondisi paket sebelum pulang.', 'low', 'todo',
       ((today + 1) + time '18:00') at time zone demo_zone),

      -- Within the next two weeks (5)
      ('Study', 'Siapkan screenshot demo',
       'Ambil tangkapan layar Home, Tasks, dan Calendar untuk slide presentasi.', 'medium', 'todo',
       ((today + 2) + time '16:00') at time zone demo_zone),
      ('Shopping', 'Beli kabel charger cadangan',
       'Bandingkan harga kabel USB-C dan pilih yang panjangnya dua meter.', 'low', 'todo',
       ((today + 4) + time '19:00') at time zone demo_zone),
      ('Work', 'Dokumentasikan alur login',
       'Tulis langkah login dan daftar pesan error untuk panduan tim.', 'medium', 'in_progress',
       ((today + 6) + time '11:00') at time zone demo_zone),
      ('Personal', 'Jadwalkan servis sepeda motor',
       'Hubungi bengkel, cek slot servis, dan catat perkiraan biaya.', 'low', 'todo',
       ((today + 9) + time '10:00') at time zone demo_zone),
      ('Study', 'Susun ringkasan materi kuliah',
       'Buat satu halaman catatan tentang database, autentikasi, dan akses data.', 'medium', 'todo',
       ((today + 13) + time '15:00') at time zone demo_zone),

      -- Next month (1)
      ('Personal', 'Periksa anggaran bulanan',
       'Cocokkan pengeluaran dengan rencana dan tentukan target tabungan bulan depan.', 'medium', 'todo',
       ((today + interval '1 month')::date + time '14:00') at time zone demo_zone)
  ), inserted_tasks as (
    -- The schema trigger generates history on insert without calling auth.uid().
    insert into public.tasks (user_id, category_id, title, description, priority, status, due_date)
    select target_user_id, (category_ids ->> demo.category_name)::uuid,
           demo.title, demo.description, demo.priority, demo.status, demo.due_date
    from demo_tasks as demo
    returning history
  )
  select count(*) into tasks_with_history
  from inserted_tasks
  where case when jsonb_typeof(history) = 'array' then
    jsonb_array_length(history) = 1
    and history -> 0 ->> 'action' = 'Task created'
    and jsonb_typeof(history -> 0 -> 'id') = 'string'
    and jsonb_typeof(history -> 0 -> 'timestamp') = 'string'
  else false end;

  if tasks_with_history <> 14 then
    raise exception 'Demo seed stopped: expected 14 tasks with creation history, found %. Check that schema.sql and its task history trigger are installed.', tasks_with_history;
  end if;
end;
$seed$;

commit;
