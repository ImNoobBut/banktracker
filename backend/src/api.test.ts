import { beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from './app.js';
import { prisma } from './prisma.js';
import { provisionUsers } from './routes/auth.js';

const app = createApp();

async function login(username: string, password: string) {
  const agent = request.agent(app);
  const response = await agent.post('/api/auth/login').send({ username, password });
  expect(response.status).toBe(200);
  return { agent, csrf: response.body.csrfToken as string };
}

describe('API integration', () => {
  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    await prisma.auditLog.deleteMany();
    await prisma.notification.deleteMany();
    await prisma.receipt.deleteMany();
    await prisma.accountLedgerEntry.deleteMany();
    await prisma.goalAllocation.deleteMany();
    await prisma.savingsGoal.deleteMany();
    await prisma.deposit.deleteMany();
    await prisma.withdrawalApproval.deleteMany();
    await prisma.withdrawal.deleteMany();
    await prisma.accountAdjustment.deleteMany();
    await prisma.bankReconciliation.deleteMany();
    await prisma.quarterlyReview.deleteMany();
    await prisma.approvalRequest.deleteMany();
    await prisma.loginActivity.deleteMany();
    await prisma.passwordResetToken.deleteMany();
    await prisma.session.deleteMany();
    await prisma.accountMembership.deleteMany();
    await prisma.applicationSettings.deleteMany();
    await prisma.jointAccount.deleteMany();
    await prisma.user.deleteMany();

    await provisionUsers({
      zyEmail: 'zy@test.local',
      zyUsername: 'zy',
      zyPassword: 'ZySavings!2027',
      icyEmail: 'icy@test.local',
      icyUsername: 'icy',
      icyPassword: 'IcySavings!2027',
    });
  });

  it('rejects unauthenticated dashboard access', async () => {
    const response = await request(app).get('/api/dashboard');
    expect(response.status).toBe(401);
  });

  it('logs in, records a deposit, and requires the other party to verify it', async () => {
    const zy = await login('zy', 'ZySavings!2027');
    const members = await zy.agent.get('/api/members');
    const zyUser = members.body.items.find((item: { username: string }) => item.username === 'zy');

    const created = await zy.agent
      .post('/api/deposits')
      .set('x-csrf-token', zy.csrf)
      .field('transactionDate', '2027-01-05')
      .field('depositorId', zyUser.id)
      .field('amount', '5000.00')
      .field('method', 'BANK_TRANSFER')
      .field('transactionReference', 'MB-TEST-001');
    expect(created.status).toBe(201);
    expect(created.body.status).toBe('PENDING_VERIFICATION');

    const selfVerify = await zy.agent
      .post(`/api/deposits/${created.body.id}/verify`)
      .set('x-csrf-token', zy.csrf)
      .send({ notes: 'self' });
    expect(selfVerify.status).toBe(403);

    const icy = await login('icy', 'IcySavings!2027');
    const verified = await icy.agent
      .post(`/api/deposits/${created.body.id}/verify`)
      .set('x-csrf-token', icy.csrf)
      .send({ notes: 'ok' });
    expect(verified.status).toBe(200);
    expect(verified.body.status).toBe('VERIFIED');

    const dashboard = await icy.agent.get('/api/dashboard');
    expect(dashboard.body.totals.zy).toBe('5000.00');
    expect(dashboard.body.estimatedBalance).toBe('5000.00');
  });

  it('prevents duplicate transaction references', async () => {
    const zy = await login('zy', 'ZySavings!2027');
    const members = await zy.agent.get('/api/members');
    const zyUser = members.body.items.find((item: { username: string }) => item.username === 'zy');
    const duplicate = await zy.agent
      .post('/api/deposits')
      .set('x-csrf-token', zy.csrf)
      .field('transactionDate', '2027-01-06')
      .field('depositorId', zyUser.id)
      .field('amount', '1000.00')
      .field('method', 'BANK_TRANSFER')
      .field('transactionReference', 'MB-TEST-001');
    expect(duplicate.status).toBe(409);
  });

  it('does not change balance when a withdrawal is requested or approved', async () => {
    const zy = await login('zy', 'ZySavings!2027');
    const created = await zy.agent
      .post('/api/withdrawals')
      .set('x-csrf-token', zy.csrf)
      .field('requestDate', '2027-01-10')
      .field('amount', '1000.00')
      .field('purpose', 'Travel deposit')
      .field('category', 'REUNION_TRAVEL');
    expect(created.status).toBe(201);

    const selfApprove = await zy.agent
      .post(`/api/withdrawals/${created.body.id}/decide`)
      .set('x-csrf-token', zy.csrf)
      .send({ approved: true });
    expect(selfApprove.status).toBe(403);

    const icy = await login('icy', 'IcySavings!2027');
    const approved = await icy.agent
      .post(`/api/withdrawals/${created.body.id}/decide`)
      .set('x-csrf-token', icy.csrf)
      .send({ approved: true, notes: 'ok' });
    expect(approved.status).toBe(200);

    const before = await icy.agent.get('/api/dashboard');
    expect(before.body.estimatedBalance).toBe('5000.00');

    const completed = await icy.agent
      .post(`/api/withdrawals/${created.body.id}/complete`)
      .set('x-csrf-token', icy.csrf)
      .send({ completedDate: '2027-01-12' });
    expect(completed.status).toBe(200);

    const after = await icy.agent.get('/api/dashboard');
    expect(after.body.estimatedBalance).toBe('4000.00');
    expect(after.body.totalWithdrawals).toBe('1000.00');
  });
});
