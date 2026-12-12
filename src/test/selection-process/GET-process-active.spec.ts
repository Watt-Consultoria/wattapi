import orchestrator from '../orchestrator';

const BASE_URL = 'http://localhost:3001/selection-process';
const DAY_MS = 24 * 60 * 60 * 1000;

beforeAll(async () => {
  await orchestrator.waitForAllServices();
  await orchestrator.database.clear();
});

// ─── GET /selection-process/active ───────────────────────────────────────────

describe('GET /selection-process/active', () => {
  describe('Unauthenticated user', () => {
    test('Returns 404 when no process is active', async () => {
      const response = await fetch(`${BASE_URL}/active`);

      expect(response.status).toBe(404);
    });

    test('Returns the active process with its edital link', async () => {
      const admin = await orchestrator.database.seed.createUser({
        username: 'Assessor GET Active Process',
        email: `ps.get.active.${Date.now()}@watt-test.com`,
        password: '',
        role: 'assessor',
        sector: 'institucional',
      });
      const now = Date.now();
      const createRes = await fetch(BASE_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${admin.token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          title: 'PS Ativo',
          starts_at: new Date(now - DAY_MS).toISOString(),
          ends_at: new Date(now + DAY_MS).toISOString(),
          edital_url: 'https://example.com/edital-ativo.pdf',
        }),
      });
      const created = (await createRes.json()) as { id: string };
      expect(createRes.status).toBe(201);

      const response = await fetch(`${BASE_URL}/active`);
      const body = (await response.json()) as {
        id: string;
        title: string;
        edital_url: string | null;
      };

      expect(response.status).toBe(200);
      expect(body.id).toBe(created.id);
      expect(body.title).toBe('PS Ativo');
      expect(body.edital_url).toBe('https://example.com/edital-ativo.pdf');
    });
  });
});
