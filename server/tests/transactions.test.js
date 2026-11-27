const request = require('supertest');
const app = require('../src/app');

const createAuthenticatedUser = async (name, email) => {
  const regRes = await request(app).post('/api/auth/register').send({
    name,
    email,
    password: 'Password123!',
  });

  const token = regRes.body.token;
  const [catRes, accRes] = await Promise.all([
    request(app).get('/api/categories').set('Authorization', `Bearer ${token}`),
    request(app).get('/api/accounts').set('Authorization', `Bearer ${token}`),
  ]);

  return {
    token,
    user: regRes.body.user,
    categories: catRes.body.data,
    accounts: accRes.body.data,
  };
};

describe('Transactions CRUD, Pagination, Filtering, CSV & User Isolation', () => {
  it('performs full CRUD, backend pagination, combinable filters, and CSV export', async () => {
    const alice = await createAuthenticatedUser('Alice', 'alice@test.com');
    const foodCat = alice.categories.find((c) => c.name === 'Food' && c.type === 'expense');
    const salaryCat = alice.categories.find((c) => c.name === 'Salary' && c.type === 'income');
    const cashAcc = alice.accounts.find((a) => a.name === 'Cash');
    const bankAcc = alice.accounts.find((a) => a.name === 'Bank Account');

    // Create income and expenses
    const tx1 = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${alice.token}`)
      .send({
        type: 'income',
        amount: 2500,
        category: salaryCat._id,
        account: bankAcc._id,
        note: 'Monthly Salary',
        date: '2026-07-02',
      });
    expect(tx1.statusCode).toBe(201);

    const tx2 = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${alice.token}`)
      .send({
        type: 'expense',
        amount: 25,
        category: foodCat._id,
        account: cashAcc._id,
        note: 'Lunch',
        date: '2026-07-01',
      });
    expect(tx2.statusCode).toBe(201);

    const tx3 = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${alice.token}`)
      .send({
        type: 'expense',
        amount: 60,
        category: foodCat._id,
        account: cashAcc._id,
        note: 'Dinner with friends',
        date: '2026-07-03',
      });
    expect(tx3.statusCode).toBe(201);

    // Verify category/type mismatch rejection
    const mismatchRes = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${alice.token}`)
      .send({
        type: 'income',
        amount: 50,
        category: foodCat._id,
        account: cashAcc._id,
      });
    expect(mismatchRes.statusCode).toBe(400);

    // Verify dashboard balance math: 2500 - (25 + 60) = 2415
    const dashRes = await request(app)
      .get('/api/dashboard')
      .set('Authorization', `Bearer ${alice.token}`);
    expect(dashRes.statusCode).toBe(200);
    expect(dashRes.body.data.summary.totalBalance).toBe(2415);

    // Backend pagination (limit=2)
    const page1 = await request(app)
      .get('/api/transactions?page=1&limit=2')
      .set('Authorization', `Bearer ${alice.token}`);
    expect(page1.statusCode).toBe(200);
    expect(page1.body.data).toHaveLength(2);
    expect(page1.body.pagination.total).toBe(3);
    expect(page1.body.pagination.totalPages).toBe(2);
    expect(page1.body.pagination.hasNextPage).toBe(true);

    // Combinable filter + search
    const filtered = await request(app)
      .get(`/api/transactions?type=expense&minAmount=30&search=Dinner`)
      .set('Authorization', `Bearer ${alice.token}`);
    expect(filtered.statusCode).toBe(200);
    expect(filtered.body.data).toHaveLength(1);
    expect(filtered.body.data[0].amount).toBe(60);

    // CSV export with active filter
    const csvRes = await request(app)
      .get('/api/transactions/export/csv?type=expense&maxAmount=30')
      .set('Authorization', `Bearer ${alice.token}`);
    expect(csvRes.statusCode).toBe(200);
    expect(csvRes.headers['content-type']).toMatch(/text\/csv/);
    expect(csvRes.text).toContain('Date,Type,Category,Account,Amount,Note');
    expect(csvRes.text).toContain('2026-07-01,Expense,Food,Cash,25,Lunch');
    expect(csvRes.text).not.toContain('Dinner');

    // Update & Delete
    const updateRes = await request(app)
      .put(`/api/transactions/${tx2.body.data._id}`)
      .set('Authorization', `Bearer ${alice.token}`)
      .send({ amount: 30, note: 'Updated Lunch' });
    expect(updateRes.statusCode).toBe(200);
    expect(updateRes.body.data.amount).toBe(30);

    const deleteRes = await request(app)
      .delete(`/api/transactions/${tx3.body.data._id}`)
      .set('Authorization', `Bearer ${alice.token}`);
    expect(deleteRes.statusCode).toBe(200);
  });

  it('strictly isolates user data so User B cannot read, modify, or delete User A transactions', async () => {
    const alice = await createAuthenticatedUser('Alice', 'alice-iso@test.com');
    const bob = await createAuthenticatedUser('Bob', 'bob-iso@test.com');

    const aliceFood = alice.categories.find((c) => c.name === 'Food');
    const aliceCash = alice.accounts.find((a) => a.name === 'Cash');

    const createRes = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${alice.token}`)
      .send({
        type: 'expense',
        amount: 120,
        category: aliceFood._id,
        account: aliceCash._id,
        note: 'Alice private purchase',
      });
    const aliceTxId = createRes.body.data._id;

    // Bob tries to read Alice's transaction by ID
    const bobGet = await request(app)
      .get(`/api/transactions/${aliceTxId}`)
      .set('Authorization', `Bearer ${bob.token}`);
    expect(bobGet.statusCode).toBe(404);

    // Bob tries to update Alice's transaction by ID
    const bobPut = await request(app)
      .put(`/api/transactions/${aliceTxId}`)
      .set('Authorization', `Bearer ${bob.token}`)
      .send({ amount: 9999 });
    expect(bobPut.statusCode).toBe(404);

    // Bob tries to delete Alice's transaction by ID
    const bobDelete = await request(app)
      .delete(`/api/transactions/${aliceTxId}`)
      .set('Authorization', `Bearer ${bob.token}`);
    expect(bobDelete.statusCode).toBe(404);

    // Verify Alice's transaction is completely unchanged
    const aliceVerify = await request(app)
      .get(`/api/transactions/${aliceTxId}`)
      .set('Authorization', `Bearer ${alice.token}`);
    expect(aliceVerify.statusCode).toBe(200);
    expect(aliceVerify.body.data.amount).toBe(120);
  });
});

