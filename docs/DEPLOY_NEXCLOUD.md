# NexCloud deployment guide

This application is packaged for **NexCloud.in Node.js / Pterodactyl** hosting:

- Persistent Node.js process
- File manager or SFTP upload
- Startup Main File
- Environment variables
- Panel MySQL database

Do not assume root access, Docker control, Nginx, or HTTPS on the raw allocation port.

## Hosting capability checklist

Confirm these in the NexCloud panel before go-live:

| Requirement | Expected for this app | Notes |
| --- | --- | --- |
| Node.js 20+ | Required | Prefer Node.js 22 or 24 |
| Persistent process | Required | Pterodactyl keeps the process running |
| npm install | Required | The egg runs `npm install` when `package.json` is present |
| MySQL | Required | The panel database on port 3306 is MySQL |
| Environment variables | Required | Set them in the panel or upload `.env` privately |
| File storage | Required | `uploads/` and `backups/` must be writable |
| SSL / custom domain | Strongly recommended | Raw `IP:port` allocations are often HTTP only |
| Background jobs | In-process | Reminder checks run inside the Node process |

Recommended plan: at least **2 GB RAM and 4 GB disk**. A 512 MB / 1 GB instance is too small for Node, Prisma, PDF export, and receipts.

## Database check

1. Open the server **Databases** tab.
2. Create a database.
3. Confirm the engine is MySQL. Port `3306` and a `jdbc:mysql://` connection string mean MySQL.
4. Copy host, port, database name, username, and password into `DATABASE_URL`.

Example:

```text
DATABASE_URL=mysql://USER:URL_ENCODED_PASSWORD@n2.nexcloud.in:3306/DATABASE_NAME
```

Use the host and port from the panel. Do not assume `localhost`.

If the password contains special characters, URL-encode them. For example, `@` becomes `%40`.

On many Pterodactyl panels the database name matches the username. Confirm the actual database name in the panel before deploying.

Rotate the database password if it has been shared in a screenshot, chat, or ticket.

## Upload steps

1. On your computer, install, migrate is **not** required before upload, then build:

```bash
npm run install:all
npm run build
```

2. Upload the project files. Include:
   - `index.js`
   - `package.json`
   - `.env` created from `.env.example` (never commit this file)
   - `backend/dist`
   - `backend/prisma`
   - `backend/package.json`
   - `backend/node_modules` **or** run install on the server
   - `frontend/dist`
   - `frontend/package.json` if present
   - `uploads/` and `backups/`
3. In Startup:
   - Enable **User Uploaded Files** if you uploaded the built app yourself
   - Docker image: Node.js 22 or 24
   - Main File: `index.js`
4. Set environment variables:
   - `NODE_ENV=production`
   - `DATABASE_URL`
   - `SESSION_SECRET`
   - `CSRF_SECRET`
   - `APP_URL` (`https://your-domain` if HTTPS is available)
   - `SETUP_TOKEN`
   - `ZY_EMAIL`, `ZY_USERNAME`, `ZY_PASSWORD`
   - `ICY_EMAIL`, `ICY_USERNAME`, `ICY_PASSWORD`
   - Optional SMTP values
5. Start the server. The console should print:

```text
ZY & ICY savings server listening on 0.0.0.0:<port>
```

6. Open the allocated address. If the host assigned a high port, the URL is usually `http://HOST:PORT`.

## First-run database commands

From the panel console, if a shell is available:

```bash
npm run prisma:deploy --prefix backend
npm run db:seed
npm run setup
```

If the console cannot run npm scripts, run those commands locally against the production `DATABASE_URL` before first login, then remove the setup passwords from any shared notes.

The NexCloud MySQL host must allow connections from the Node server. The panel currently shows connections from `%`, which allows remote connections.

## HTTPS

Session cookies are marked `Secure` only when `APP_URL` starts with `https://` or `COOKIE_SECURE=true`.

If NexCloud only exposes HTTP on the allocation port, put a domain and TLS terminator in front of the app before using it for real financial records.

## Nginx

Nginx is optional and only available if your plan or a VPS provides it. This package does not require Nginx. The Node process serves both the API and the built React app.

## Alternative if Node cannot stay running

If the host cannot keep a Node process alive, do not deploy this stack there. Use a VPS or another host that supports a persistent Node.js process and MySQL.

## After deploy

Verify:

- Login and logout
- Deposit create and verify
- Withdrawal request and approval
- Receipt download requires login
- Dashboard figures come from the database
- HTTPS, if claimed
