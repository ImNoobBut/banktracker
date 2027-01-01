# System architecture

The production process is a single Node.js application.

```text
Browser -> Express
            |-- /api  REST + session cookies + CSRF
            |-- /*    built React SPA
            +-- PostgreSQL via Prisma
            +-- private files in uploads/
```

- Frontend: React, Vite, TypeScript, Tailwind CSS, Recharts
- Backend: Express, Zod, Argon2id, Prisma
- Money: PostgreSQL `NUMERIC(15,2)` and Prisma Decimal
- Timezone for deadlines: Asia/Manila
- Authentication: two provisioned users, HTTP-only session cookie, CSRF token
- Authorization: both users share joint-account data; neither can approve their own normal withdrawal or verify their own deposit

NexCloud production start file: `index.js`
