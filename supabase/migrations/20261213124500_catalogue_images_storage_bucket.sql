-- Public, immutable product image CDN bucket. Only anonymous/authenticated reads are allowed.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('catalogue-images','catalogue-images',true,10485760,array['image/webp'])
on conflict(id) do update set public=true,file_size_limit=10485760,allowed_mime_types=array['image/webp'];
do $$ begin
 if not exists(select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='Catalogue images are publicly readable') then
  create policy "Catalogue images are publicly readable" on storage.objects for select to anon,authenticated using(bucket_id='catalogue-images');
 end if;
end $$;