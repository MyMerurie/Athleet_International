-- Shared defaults for the seed scripts (pulled in with \ir). Any -v option you pass still wins.
--   center  -> 'Demo North'        (the center the Cluster Manager / Center Manager / Coach accounts are limited to)
--   domain  -> 'athleet.test'      (test accounts are <handle>@athleet.test)
--   org     -> the primary organization, if there is exactly one; otherwise pass -v org='...'

\if :{?center} \else \set center 'Demo North' \endif
\if :{?domain} \else \set domain 'athleet.test' \endif
\if :{?org} \else
    select (select count(*) from organization where parent_id is null) = 1 as only_one,
           (select name from organization where parent_id is null order by created_at limit 1) as only_name \gset
    \if :only_one
        \set org :'only_name'
    \else
        \echo 'There is not exactly one primary organization in this database: pass -v org=''<name>'''
        \quit
    \endif
\endif
