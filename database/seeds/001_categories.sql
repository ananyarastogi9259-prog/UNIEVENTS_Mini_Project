-- Idempotent reference categories. Safe to re-run; contains no user or event records.
insert into public.categories (name, slug, description) values
 ('Technology','technology','Technology, software, computing, and digital innovation events.'),
 ('Arts and Culture','arts-culture','Arts, culture, performance, and creative events.'),
 ('Business','business','Business, entrepreneurship, and career events.'),
 ('Science','science','Science, research, and laboratory events.'),
 ('Sports','sports','Sports, fitness, and recreation events.'),
 ('Community','community','Community service, volunteering, and social impact events.'),
 ('Education','education','Learning, academic, and skill development events.'),
 ('Entertainment','entertainment','Entertainment, festivals, and social events.'),
 ('Health and Wellness','health-wellness','Health, wellbeing, and wellness events.'),
 ('Environment','environment','Sustainability, environment, and climate events.'),
 ('Literature','literature','Reading, writing, poetry, and literary events.'),
 ('Music','music','Music, concerts, and musical performances.'),
 ('Other','other','Events that do not fit another category.')
on conflict (slug) do update set name = excluded.name, description = excluded.description;

