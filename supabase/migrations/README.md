# NEXUS database migrations

Place reviewed, timestamp-prefixed SQL migration files in this directory (for example `20261207120000_create_nexus_core.sql`).

The GitHub Actions workflow targets only the NEXUS test project `dmgeckkhmrmcnuuovunv`. It previews changes first. Applying migrations requires manually starting the workflow with `apply_migrations=true` and approval through the protected GitHub Environment named `nexus-test`.

Do not commit passwords, access tokens, service-role keys, or other secrets here.
