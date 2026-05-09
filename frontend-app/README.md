# Iron Forge — Gym App (Member/Staff)

Angular 18 + Material + Tailwind 4. Bold, gym-floor confident UI.

## Run

```bash
npm install
npm start
# → http://localhost:4200
```

Backend must be running on http://localhost:8080.

## Demo login

- `owner@iron-forge.demo` / `ChangeMe!2024`

## Stack

- Angular 18 standalone components, signal-based state
- Material 18 (azure-blue prebuilt theme, customized)
- Tailwind 4 (PostCSS plugin)
- JWT auth with auto-refresh on 401

## Structure

```
src/app/
├── core/
│   ├── auth/           AuthService (signals)
│   ├── interceptors/   JWT + error handling
│   ├── guards/         authGuard, roleGuard
│   ├── services/       API clients
│   └── models/
└── features/
    ├── login/          Split-screen hero + form
    ├── layout/         Shell with sidebar
    ├── dashboard/      Stat tiles + quick actions
    ├── members/        List, detail, create dialog
    ├── plans/          Pricing cards
    └── checkins/       Front-desk search + check-in
```
