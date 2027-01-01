-- Prevent duplicate active deposits that reuse the same bank reference.
CREATE UNIQUE INDEX "Deposit_jointAccountId_transactionReference_active_key"
ON "Deposit" ("jointAccountId", "transactionReference")
WHERE "transactionReference" IS NOT NULL
  AND "transactionReference" <> ''
  AND "status" <> 'REVERSED';
