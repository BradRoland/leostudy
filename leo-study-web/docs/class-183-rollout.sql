-- Local draft only. Outside the migrations directory and never run by the app.
-- Requires a separately approved rollout on/after Jan 4 in Fresno.
-- Retain every prior membership, result, message and department.
begin;
do $guard$
begin
  if now() < timestamptz '2027-01-04 00:00:00 America/Los_Angeles' then
    raise exception 'Class 183 has not opened yet';
  end if;
end;
$guard$;

with graduates as (
  update public.academy_classes c
     set status = 'completed', visibility = 'unlisted', join_mode = 'code_only', updated_at = now()
    from public.academies a
   where a.id = c.academy_id
     and lower(trim(a.name)) = 'police academy 180'
     and upper(a.state) = 'CA'
     and lower(trim(c.class_name)) = 'class 181'
  returning c.id
), retire_invites as (
  update public.class_invites set disabled_at = now()
  where disabled_at is null and class_id in (select id from graduates)
)
update public.class_join_requests
set status = 'cancelled', decision_note = 'Class 181 has graduated.', decided_at = now()
where status = 'pending' and class_id in (select id from graduates);

with school as (
  insert into public.academies(name, city, state)
  values ('Fresno State Police Academy','Fresno','CA')
  on conflict (lower(name), lower(city), lower(state)) do update set updated_at = now()
  returning id
), new_class as (
  insert into public.academy_classes(academy_id, class_name, start_date, status, visibility, join_mode)
  select id, 'Class 183', date '2027-01-04', 'active', 'listed', 'open' from school
  on conflict (academy_id, lower(class_name)) do update set updated_at = now()
  returning id
), catalog as (
  select d.name, d.department_type, d.city, d.county, 1 as priority, c.created_at
  from public.class_departments d
  join public.academy_classes c on c.id = d.class_id
  join public.academies a on a.id = c.academy_id
  where lower(trim(c.class_name)) in ('class 180','class 181','class 182')
    and lower(trim(a.name)) in ('police academy 180','fresno state police academy')
    and upper(a.state) = 'CA'
  union all
  select unnest(agencies), 'agency', '', '', 2, null from public.app_settings where id = 'global'
  union all
  select unnest(array[
    'Fresno Police Department','Fresno Sheriffs Office','Madera Police Department',
    'Madera Sheriffs Office','Los Banos Police Department','DMV','Department of Insurance',
    'Clovis PD','Unaffiliated','Mariposa Sheriffs Office','Unassigned'
  ]), 'agency', '', '', 3, null
), cleaned as (
  select regexp_replace(trim(name), '[[:space:]]+', ' ', 'g') as label,
         department_type, city, county, priority, created_at from catalog
), unique_names as (
  select distinct on (lower(label)) label, department_type, city, county
  from cleaned where trim(label) <> ''
  order by lower(label), priority, created_at desc, label
)
insert into public.class_departments(class_id, name, department_type, city, county)
select c.id, d.label, d.department_type, d.city, d.county
from new_class c cross join unique_names d
on conflict (class_id, lower(name)) do nothing;

-- This is the existing gate used by direct joins, invitations and requests.
create or replace function public.is_current_enrollment_class(p_class_id uuid)
returns boolean language sql stable security invoker set search_path = public
as $gate$
  select exists (
    select 1 from public.academy_classes c
    where c.id = p_class_id and c.status = 'active'
      and (lower(trim(c.class_name)) = 'class 182' or (
        lower(trim(c.class_name)) = 'class 183'
        and now() >= timestamptz '2027-01-04 00:00:00 America/Los_Angeles'
        and exists (select 1 from public.academies a where a.id = c.academy_id
                    and lower(a.name) = 'fresno state police academy'
                    and lower(a.city) = 'fresno' and upper(a.state) = 'CA')
      ))
  );
$gate$;

-- Preserve the installed trigger's first-member rule and locking behavior.
create or replace function public.promote_first_current_class_member()
returns trigger language plpgsql security definer set search_path = public
as $promote$
begin
  if new.status <> 'active' or not new.is_active then return new; end if;
  if tg_op = 'UPDATE' then
    if old.status = 'active' and old.is_active then return new; end if;
  end if;
  perform 1 from public.academy_classes where id = new.class_id for update;
  if public.is_current_enrollment_class(new.class_id) and not exists (
    select 1 from public.class_memberships m
    where m.class_id = new.class_id and m.status = 'active'
      and m.is_active and m.id is distinct from new.id
  ) then
    new.role := 'class_admin';
  end if;
  return new;
end;
$promote$;

commit;
