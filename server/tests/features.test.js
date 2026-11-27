const request = require('supertest');
const app = require('../src/app');

const setupUser = async () => {
  const res = await request(app).post('/api/auth/register').send({
    name: 'Tester',
    email: `tester-${Date.now()}@test.com`,
    password: 'Password123!',
  });
  const token = res.body.token;
  const [catRes, accRes] = await Promise.all([
    request(app).get('/api/categories').set('Authorization', `Bearer ${token}`),
    request(app).get('/api/accounts').set('Authorization', `Bearer ${token}`),
  ]);
  return { token, categories: catRes.body.data, accounts: accRes.body.data };
};

describe('Budgets, Recurring Transactions, Savings Goals & Analytics', () => {
  it('computes budget threshold warnings at 50%, 75%, 90%, and 100%+', async () => {
    const { token, categories, accounts } = await setupUser();
    const food = categories.find((c) => c.name === 'Food' && c.type === 'expense');
    const cash = accounts.find((a) => a.name === 'Cash');
    const now = new Date();
    const month = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;

    await request(app)
      .put('/api/budgets')
      .set('Authorization', `Bearer ${token}`)
      .send({ month, category: null, limit: 1000 });

    await request(app)
      .put('/api/budgets')
      .set('Authorization', `Bearer ${token}`)
      .send({ month, category: food._id, limit: 400 });

    // Spend $525 on Food -> overall 52.5% (>= 50%), Food exceeded by $125 (>= 100%)
    await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        type: 'expense',
        amount: 525,
        category: food._id,
        account: cash._id,
        note: 'Catering',
      });

    const budgetRes = await request(app)
      .get(`/api/budgets?month=${month}`)
      .set('Authorization', `Bearer ${token}`);

    expect(budgetRes.statusCode).toBe(200);
    expect(budgetRes.body.data.overall.warningLevel).toBe(50);
    expect(budgetRes.body.data.categoryBudgets[0].warningLevel).toBe(100);
    expect(budgetRes.body.data.categoryBudgets[0].message).toContain('exceeded by $125');
  });

  it('auto-generates due recurring transactions without duplication', async () => {
    const { token, categories, accounts } = await setupUser();
    const subCat = categories.find((c) => c.name === 'Subscription');
    const bank = accounts.find((a) => a.name === 'Bank Account');

    const today = new Date().toISOString().slice(0, 10);

    const createRule = await request(app)
      .post('/api/recurring')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Netflix',
        type: 'expense',
        amount: 15.99,
        category: subCat._id,
        account: bank._id,
        frequency: 'monthly',
        startDate: today,
      });
    expect(createRule.statusCode).toBe(201);

    // Fetch transactions -> should have 1 materialized Netflix transaction
    const list1 = await request(app)
      .get('/api/transactions')
      .set('Authorization', `Bearer ${token}`);
    expect(list1.body.data).toHaveLength(1);
    expect(list1.body.data[0].isRecurring).toBe(true);

    // Calling process again should NOT duplicate it
    const procAgain = await request(app)
      .post('/api/recurring/process')
      .set('Authorization', `Bearer ${token}`);
    expect(procAgain.body.createdCount).toBe(0);
  });

  it('tracks savings goals and contributions and computes real analytics', async () => {
    const { token, categories, accounts } = await setupUser();
    const salary = categories.find((c) => c.name === 'Salary');
    const bank = accounts.find((a) => a.name === 'Bank Account');

    const goalRes = await request(app)
      .post('/api/goals')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'New Laptop',
        targetAmount: 1500,
        currentAmount: 750,
        targetDate: '2027-01-01',
      });
    expect(goalRes.statusCode).toBe(201);
    expect(goalRes.body.data.progress).toBe(50);

    const contribRes = await request(app)
      .post(`/api/goals/${goalRes.body.data._id}/contribute`)
      .set('Authorization', `Bearer ${token}`)
      .send({ amount: 100 });
    expect(contribRes.statusCode).toBe(200);
    expect(contribRes.body.data.currentAmount).toBe(850);
    expect(contribRes.body.data.progress).toBe(57);

    await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        type: 'income',
        amount: 3000,
        category: salary._id,
        account: bank._id,
        note: 'Paycheck',
      });

    const analyticsRes = await request(app)
      .get('/api/analytics?range=month')
      .set('Authorization', `Bearer ${token}`);
    expect(analyticsRes.statusCode).toBe(200);
    expect(analyticsRes.body.data.periodSummary.income).toBe(3000);
  });
});

