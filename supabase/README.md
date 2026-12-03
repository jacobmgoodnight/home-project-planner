# Supabase schema (previous version)

`home-project-planner.sql` is the `hpp_*` schema behind the original app's optional household sync. It is still deployed in the shared Supabase project, which other apps also use. Version 2 of the app doesn't use it yet.

Don't change or drop it without the owner's approval, and never touch other apps' tables (`gw_*`, `hdb_*`, …), auth settings or redirect URLs. See `AGENTS.md`.
