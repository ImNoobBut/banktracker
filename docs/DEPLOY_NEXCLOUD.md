# NexCloud deployment guide

This application is packaged for **NexCloud.in Node.js / Pterodactyl** hosting:

- Persistent Node.js process
- File manager or SFTP upload
- Startup Main File
- Environment variables
- Panel MySQL database

The panel Console is not a Linux shell. Startup already runs `npm install`, then `index.js`. The app install and first-boot scripts handle backend packages, Prisma, migrations, seed, and the two user accounts.

## Hosting capability checklist

Confirm these in the NexCloud panel before go-live:

| Requirement | Expected for this app | Notes |
| --- | --- | --- |
| Node.js 20+ | Required | Prefer Node.js 22 or 24 |
| Persistent process | Required | Pterodactyl keeps the process running |
| npm install | Required | Root `postinstall` installs backend packages and generates Prisma |
| MySQL | Required | The panel database on port 3306 is MySQL |
| Environment variables | Required | Upload a private `.env` in `/home/container` |
| File storage | Required | `uploads/` and `backups/` must be writable |
| SSL / custom domain | Strongly recommended | Raw `IP:port` allocations are often HTTP only |
| Background jobs | In-process | Reminder checks run inside the Node process |

Recommended plan: at least **2 GB RAM and 4 GB disk**. A 256 MB / 1 GB free instance is tight for Node, Prisma, PDF export, and receipts.

## Database check

1. Open the server **Databases** tab.
2. Create a database.
3. Confirm the engine is MySQL. Port `3306` and a `jdbc:mysql://` connection string mean MySQL.
4. Copy host, port, database name, username, and password into `DATABASE_URL`.

The panel often shows a JDBC string such as `jdbc:mysql://HOST:3306/DATABASE_NAME`. Prisma needs this form instead:

```text
DATABASE_URL=mysql://USER:URL_ENCODED_PASSWORD@n2.nexcloud.in:3306/DATABASE_NAME
```

Do not paste the `jdbc:` prefix into `.env`.

Use the host and port from the panel. The Node process and MySQL are often on different hosts, so `localhost` is usually wrong.

If the password contains special characters, URL-encode them. For example, `@` becomes `%40`.

Confirm the actual database name in the panel before deploying. On some panels it matches the username.

Rotate the database password if it has been shared in a screenshot, chat, or ticket.

## Upload steps

1. From the project folder, run `npm run build` and `npm run pack:nexcloud`, then upload `zy-icy-nexcloud-upload.zip`.
2. Unarchive the zip in `/home/container`. `index.js` must sit in that root folder.
3. Create `/home/container/.env` with production values:
   - `NODE_ENV=production`
   - `APP_URL=http://HOST:PORT` or the HTTPS domain
   - `DATABASE_URL`
   - `SESSION_SECRET`, `CSRF_SECRET`, `ACCOUNT_ENCRYPTION_KEY`, `SETUP_TOKEN`
   - `ZY_EMAIL`, `ZY_USERNAME`, `ZY_PASSWORD`
   - `ICY_EMAIL`, `ICY_USERNAME`, `ICY_PASSWORD`
   - `COOKIE_SECURE=false` when the site is HTTP only
4. In Startup:
   - Enable **User Uploaded Files**
   - Docker image: Node.js 22 or 24
   - Main File: `index.js`
   - Leave Git Repo Address empty
5. Start the server. The first start installs backend packages, then prints:

```text
ZY & ICY savings server listening on 0.0.0.0:<port>
```

6. Open the allocated address. If the host assigned a high port, the URL is usually `http://HOST:PORT`. Confirm `GET /api/health` returns `"ok": true` and `"db": true`.

On first successful boot, `index.js` applies migrations, seeds the joint account, and provisions Zy and Icy if those users do not exist yet.

The NexCloud MySQL host must allow connections from the Node server. Connections from `%` allow remote connections.

## HTTPS

Session cookies are marked `Secure` only when `APP_URL` starts with `https://` or `COOKIE_SECURE=true`.

If NexCloud only exposes HTTP on the allocation port, put a domain and TLS terminator in front of the app before using it for real financial records.

## Nginx

Nginx is optional and only available if your plan or a VPS provides it. This package does not require Nginx. The Node process serves both the API and the built React app.

## Keep the process running

The panel **Start** button must be used whenever the server is Offline. After a host restart, start it again and wait for:

```text
ZY & ICY savings server listening on 0.0.0.0:<port>
```

The app retries the MySQL connection on boot, keeps the database connection alive, and removes expired sessions while it runs. Uploaded receipts stay in `uploads/` on the server disk.

This free Node plan is small. Keep receipt files modest, avoid filling the 1 GB disk, and renew the free server on the host schedule so it is not suspended.

## Alternative if Node cannot stay running

If the host cannot keep a Node process alive, use a VPS or another host that supports a persistent Node.js process and MySQL.

## After deploy

Verify:

- Login and logout
- Deposit create and verify
- Withdrawal request and approval
- Receipt download requires login
- Dashboard figures come from the database
- HTTPS, if claimed
