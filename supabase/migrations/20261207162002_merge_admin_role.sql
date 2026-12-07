-- The admin role was merged into staff (staff now has admin's permissions).
-- Applied after the code that reads 'admin' as 'staff' was deployed.
update auth.users
set raw_app_meta_data = jsonb_set(raw_app_meta_data, '{role}', '"staff"')
where raw_app_meta_data->>'role' = 'admin';
