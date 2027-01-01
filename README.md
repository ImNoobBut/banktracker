# ZY & ICY – Joint Savings Management System

Private financial management application for Zy and Icy’s shared MariBank savings records.

This application does **not** connect to MariBank. Deposits, withdrawals, interest, and fees are entered and reconciled manually.

## Requirements

- Node.js 20 or newer
- MySQL 8 or newer
- npm

## Local installation

1. Copy `.env.example` to `.env` and set `DATABASE_URL`, secrets, and the two initial passwords.
2. Create a MySQL database.
3. Install dependencies:

```bash
npm run install:all
```

4. Apply migrations, seed configuration, and provision the two users:

```bash
npm run prisma:deploy
npm run db:seed
npm run setup
```

5. Start the API and the Vite frontend in two terminals:

```bash
npm run dev
npm run dev:frontend
```

Open `http://localhost:5173`.

Local development accounts after setup:

- Zy: `zy` / value of `ZY_PASSWORD`
- Icy: `icy` / value of `ICY_PASSWORD`

There is no public registration page.

## Production build

```bash
npm run build
npm start
```

The production server listens on `SERVER_PORT`, then `PORT`, then `4000`, and binds to `0.0.0.0`. On hosted start, `index.js` also installs missing backend packages, applies migrations, seeds configuration, and provisions the two users if needed.

To rebuild the NexCloud upload package:

```bash
npm run build
npm run pack:nexcloud
```

## Tests

```bash
npm test
```

Tests use `backend/.env.test` and the `zyicy_savings_test` database.

## Backup

```bash
npm run backup
```

This writes a `mysqldump` file and a copy of uploaded receipts into `backups/`.

Restore example:

```bash
mysql -h HOST -P 3306 -u USER -p DATABASE_NAME < backups/zyicy-TIMESTAMP.sql
```

Then restore the matching uploads folder copy.

## Documentation

- [NexCloud deployment guide](docs/DEPLOY_NEXCLOUD.md)
- [Backup and restore](docs/BACKUP.md)

## Financial rules

- Only verified deposits count toward confirmed contributions.
- Withdrawal requests and approvals do not change the estimated balance.
- Only a completed withdrawal is posted to the ledger.
- Ownership percentages are recordkeeping calculations and do not independently determine legal ownership.
