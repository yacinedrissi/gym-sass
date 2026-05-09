# Iron Forge — Control (Super-Admin)

The platform-operator console. Manages every gym (tenant) on the system, onboards new gyms with their initial owner account, and shows cross-tenant metrics.

Aesthetic: dark control-tower / terminal — JetBrains Mono headers, amber/green/red status indicators, dense data panels.

## Run

```bash
npm install
npm start
# → http://localhost:4201
```

Backend must be running on http://localhost:8080.

## Login

Restricted to **SUPER_ADMIN** users. Anyone else is rejected.

- `admin@gymsaas.io` / `ChangeMe!2024`

## Pages

- **/login** — sudo-style auth panel
- **/overview** — KPI tiles (tenants, users, active subs, 30-day revenue), tenant-status breakdown, recent gyms
- **/gyms** — full tenant registry, search, paginate, suspend/reactivate
- **/gyms/:id** — single tenant view: profile, billing relationship, danger zone
- New tenant onboarding: 2-section form provisions gym + initial owner in one transaction
