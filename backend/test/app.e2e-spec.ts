// Needs: Postgres running, `npm run db:push`, `npm run seed`, and a .env (npm run setup:env).
import { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { randomUUID } from 'crypto';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configure } from '../src/main';

const PW = process.env.SEED_PASSWORD || 'Demo-Pass-2026!';

describe('Biruh-Enat P1 flow (e2e)', () => {
  let app: INestApplication;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    app = await NestFactory.create(AppModule, { bodyParser: false, logger: false });
    await configure(app);
    await app.init();
  });
  afterAll(async () => app.close());

  const login = async (username: string) =>
    (await http().post('/api/auth/login').send({ username, password: PW }).expect(200)).body.accessToken as string;

  let reference: string;
  let secret: string;
  let reportId: string;
  const key = randomUUID();

  it('TC-REP-007: empty submission is refused', async () => {
    await http()
      .post('/api/reports')
      .set('Idempotency-Key', randomUUID())
      .send({ consentC1: true, acknowledgedAnonymityLimits: true })
      .expect(400);
  });

  it('TC-REP-010: identifying fields are rejected', async () => {
    await http()
      .post('/api/reports')
      .set('Idempotency-Key', randomUUID())
      .send({ consentC1: true, acknowledgedAnonymityLimits: true, categories: ['NOT_SURE'], phone: '0911000000' })
      .expect(400);
  });

  it('TC-REP-005/012: category-only report returns reference and secret once', async () => {
    const res = await http()
      .post('/api/reports')
      .set('Idempotency-Key', key)
      .send({ consentC1: true, acknowledgedAnonymityLimits: true, categories: ['ONLINE_TECH'], stillHappening: 'YES' })
      .expect(201);
    reference = res.body.reference;
    secret = res.body.secret;
    expect(reference).toMatch(/^BE-/);
    expect(secret).toBeDefined();
  });

  it('TC-REP-016: retry with same key does not duplicate and does not re-show the secret', async () => {
    const res = await http()
      .post('/api/reports')
      .set('Idempotency-Key', key)
      .send({ consentC1: true, acknowledgedAnonymityLimits: true, categories: ['ONLINE_TECH'] })
      .expect(201);
    expect(res.body.reference).toBe(reference);
    expect(res.body.secret).toBeUndefined();
    expect(res.body.alreadySubmitted).toBe(true);
  });

  it('TC-TRK-002: wrong reference and wrong secret look identical', async () => {
    const a = await http().post('/api/tracking/login').send({ reference: 'BE-ZZZZ-ZZZZ', secret: 'AAAAA-AAAAA-AAAAA-AAAAA' });
    const b = await http().post('/api/tracking/login').send({ reference, secret: 'AAAAA-AAAAA-AAAAA-AAAAA' });
    expect(a.status).toBe(401);
    expect(b.status).toBe(401);
    expect(a.body.message).toBe(b.body.message);
  });

  it('TC-TRK-001/005: valid login works and hides internal fields', async () => {
    const t = (await http().post('/api/tracking/login').send({ reference, secret }).expect(200)).body.token;
    const me = await http().get('/api/tracking/me').set('Authorization', `Bearer ${t}`).expect(200);
    expect(me.body.status).toBe('Received');
    const text = JSON.stringify(me.body);
    for (const k of ['priority', 'assignedTo', 'flagUserUrgent', 'reporterFlags']) expect(text).not.toContain(k);
  });

  it('TC-CASE-004/002: staff queue shows reporter flag but no automatic priority', async () => {
    const t = await login('screener_demo');
    const q = await http().get('/api/cases').set('Authorization', `Bearer ${t}`).expect(200);
    const row = q.body.find((r: any) => r.reference === reference);
    expect(row).toBeDefined();
    expect(row.priority).toBeNull();
    expect(row.reporterFlags.userReportedUrgent).toBe(true);
    expect(JSON.stringify(row)).not.toMatch(/\bip\b|userAgent/i);
    reportId = row.id;
  });

  it('TC-CASE-003: priority needs a valid reason code', async () => {
    const t = await login('screener_demo');
    await http().post(`/api/cases/${reportId}/priority`).set('Authorization', `Bearer ${t}`).send({ priority: 'URGENT' }).expect(400);
    await http()
      .post(`/api/cases/${reportId}/priority`)
      .set('Authorization', `Bearer ${t}`)
      .send({ priority: 'ELEVATED', reasonCode: 'USER_REPORTED_URGENT' })
      .expect(200);
  });

  it('TC-CASE-007: invalid transitions are refused', async () => {
    const t = await login('screener_demo');
    await http().post(`/api/cases/${reportId}/status`).set('Authorization', `Bearer ${t}`).send({ to: 'RESOLVED' }).expect(400);
    await http().post(`/api/cases/${reportId}/screen`).set('Authorization', `Bearer ${t}`).expect(200);
    await http().post(`/api/cases/${reportId}/status`).set('Authorization', `Bearer ${t}`).send({ to: 'CLOSED' }).expect(400); // reason required
  });

  it('TC-CASE-009/010: unassigned case worker is denied; assignment grants access', async () => {
    const screener = await login('screener_demo');
    const other = await login('caseworker_other_demo');
    const mine = await login('caseworker_demo');
    await http().get(`/api/cases/${reportId}`).set('Authorization', `Bearer ${other}`).expect(403);

    const workers = (await http().get('/api/cases/assignable-staff').set('Authorization', `Bearer ${screener}`).expect(200)).body;
    const me = workers.find((w: any) => w.username === 'caseworker_demo');
    await http().post(`/api/cases/${reportId}/assign`).set('Authorization', `Bearer ${screener}`).send({ staffId: me.id }).expect(200);

    await http().get(`/api/cases/${reportId}`).set('Authorization', `Bearer ${mine}`).expect(200);
    await http().get(`/api/cases/${reportId}`).set('Authorization', `Bearer ${other}`).expect(403);
  });

  it('TC-CASE-013: audit log has events and no content', async () => {
    const t = await login('audit_demo');
    const a = await http().get('/api/audit').set('Authorization', `Bearer ${t}`).expect(200);
    expect(a.body.length).toBeGreaterThan(0);
    expect(JSON.stringify(a.body)).not.toContain('ONLINE_TECH');
  });

  it('TC-SEMA-021: sharing without confirmation is refused', async () => {
    const t = (await http().post('/api/tracking/login').send({ reference, secret }).expect(200)).body.token;
    await http()
      .post('/api/tracking/sema-share')
      .set('Authorization', `Bearer ${t}`)
      .send({ consentC7: true, confirmedAfterPreview: false, metadataChoice: 'REMOVED', items: [{ description: 'x' }] })
      .expect(400);
  });

  it('TC-SUP-005: emergency contacts are never invented', async () => {
    const r = await http().get('/api/safety/emergency-contacts').expect(200);
    expect(r.body.contacts).toEqual([]);
    expect(r.body.message).toMatch(/not been loaded/);
  });

  it('TC-TRK-003: repeated wrong secrets trigger back-off', async () => {
    let got429 = false;
    for (let i = 0; i < 12; i++) {
      const r = await http().post('/api/tracking/login').send({ reference, secret: 'BBBBB-BBBBB-BBBBB-BBBBB' });
      if (r.status === 429) got429 = true;
    }
    expect(got429).toBe(true);
  });
});
