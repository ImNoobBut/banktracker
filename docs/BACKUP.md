# Backup and restore

## Backup

From the project root:

```bash
npm run backup
```

This requires `mysqldump` on the machine PATH. The command writes:

- `backups/zyicy-<timestamp>.sql`
- `backups/uploads-<timestamp>/`

Keep backups off the public web root. Receipt files are private financial documents.

## Restore

1. Stop the Node process.
2. Restore the database:

```bash
mysql -h HOST -P 3306 -u USER -p DATABASE_NAME < backups/zyicy-<timestamp>.sql
```

3. Replace the `uploads/` folder with the matching uploads backup.
4. Start the Node process and sign in to confirm balances and receipts.

## Hosting note

NexCloud panel backups, if available, should include both the database and the uploaded files. A file-only backup is not enough.
