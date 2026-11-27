const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const env = require('../src/config/env');
const Account = require('../src/models/Account');
const Category = require('../src/models/Category');

describe('Authentication & Route Security', () => {
  const validUser = {
    name: 'Alice Johnson',
    email: 'alice@example.com',
    password: 'Password123!',
    currency: 'USD',
  };

  it('registers a new user, returns JWT, and seeds default accounts & categories', async () => {
    const res = await request(app).post('/api/auth/register').send(validUser);

    expect(res.statusCode).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.token).toBeDefined();
    expect(res.body.user.email).toBe('alice@example.com');
    expect(res.body.user.password).toBeUndefined();

    const accounts = await Account.find({ user: res.body.user.id });
    const categories = await Category.find({ user: res.body.user.id });
    expect(accounts.length).toBe(5);
    expect(categories.length).toBe(16);
  });

  it('rejects duplicate email registration with 409', async () => {
    await request(app).post('/api/auth/register').send(validUser);
    const dupRes = await request(app).post('/api/auth/register').send(validUser);

    expect(dupRes.statusCode).toBe(409);
    expect(dupRes.body.success).toBe(false);
  });

  it('logs in with valid credentials and rejects wrong password', async () => {
    await request(app).post('/api/auth/register').send(validUser);

    const loginOk = await request(app).post('/api/auth/login').send({
      email: validUser.email,
      password: validUser.password,
    });
    expect(loginOk.statusCode).toBe(200);
    expect(loginOk.body.token).toBeDefined();

    const loginBad = await request(app).post('/api/auth/login').send({
      email: validUser.email,
      password: 'WrongPassword',
    });
    expect(loginBad.statusCode).toBe(401);
  });

  it('blocks protected routes without token, with malformed token, or with expired token', async () => {
    const noToken = await request(app).get('/api/transactions');
    expect(noToken.statusCode).toBe(401);

    const badToken = await request(app)
      .get('/api/dashboard')
      .set('Authorization', 'Bearer invalid.jwt.token');
    expect(badToken.statusCode).toBe(401);

    const expiredToken = jwt.sign(
      { id: '507f1f77bcf86cd799439011' },
      env.jwtSecret,
      { expiresIn: '-10s' }
    );
    const expiredRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${expiredToken}`);
    expect(expiredRes.statusCode).toBe(401);
    expect(expiredRes.body.message).toMatch(/expired/i);
  });

  it('blocks NoSQL operator injection payloads on auth routes', async () => {
    await request(app).post('/api/auth/register').send(validUser);

    const injectionRes = await request(app)
      .post('/api/auth/login')
      .send({
        email: { $gt: '' },
        password: { $ne: null },
      });

    expect(injectionRes.statusCode).toBe(400);
    expect(injectionRes.body.success).toBe(false);
  });
});

