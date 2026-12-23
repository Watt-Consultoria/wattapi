import orchestrator from '../orchestrator';

const BASE_URL = 'http://localhost:3001/selection-process';

const validPayload = {
  title: 'Processo Seletivo 2026.1',
  starts_at: '2026-01-01T00:00:00Z',
  ends_at: '2026-02-01T00:00:00Z',
};

beforeAll(async () => {
  await orchestrator.waitForAllServices();
  await orchestrator.database.clear();
});

// ─── POST /selection-process ──────────────────────────────────────────────────

describe('POST /selection-process', () => {
  describe('Authenticated ASSESSOR', () => {
    test('Creating a selection process', async () => {
      const user = await orchestrator.database.seed.createUser({
        username: 'Assessor POST Process',
        email: `ps.post.assessor.${Date.now()}@watt-test.com`,
        password: '',
        role: 'assessor',
        sector: 'institucional',
      });

      const response = await fetch(BASE_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${user.token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(validPayload),
      });
      const body = (await response.json()) as {
        id: string;
        title: string;
        starts_at: string;
        ends_at: string;
        created_at: string;
      };

      expect(response.status).toBe(201);
      expect(body.id).toBeDefined();
      expect(body.title).toBe('Processo Seletivo 2026.1');
      expect(body.starts_at).toBeDefined();
      expect(body.ends_at).toBeDefined();
    });

    test('Attempting to create a process with ends_at before starts_at', async () => {
      const user = await orchestrator.database.seed.createUser({
        username: 'Assessor POST Process Bad Dates',
        email: `ps.post.assessor.baddates.${Date.now()}@watt-test.com`,
        password: '',
        role: 'assessor',
        sector: 'institucional',
      });

      const response = await fetch(BASE_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${user.token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          title: 'PS Inválido',
          starts_at: '2026-02-01T00:00:00Z',
          ends_at: '2026-01-01T00:00:00Z',
        }),
      });

      expect(response.status).toBe(400);
    });

    test('Attempting to create a process overlapping an existing one', async () => {
      const user = await orchestrator.database.seed.createUser({
        username: 'Assessor POST Process Overlap',
        email: `ps.post.assessor.overlap.${Date.now()}@watt-test.com`,
        password: '',
        role: 'assessor',
        sector: 'institucional',
      });

      await fetch(BASE_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${user.token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          title: 'PS Existente',
          starts_at: '2027-01-01T00:00:00Z',
          ends_at: '2027-02-28T00:00:00Z',
        }),
      });

      const response = await fetch(BASE_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${user.token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          title: 'PS Sobreposto',
          starts_at: '2027-01-15T00:00:00Z',
          ends_at: '2027-03-15T00:00:00Z',
        }),
      });

      expect(response.status).toBe(409);
    });

    test('Creating a process with an edital link', async () => {
      const user = await orchestrator.database.seed.createUser({
        username: 'Assessor POST Process Edital',
        email: `ps.post.assessor.edital.${Date.now()}@watt-test.com`,
        password: '',
        role: 'assessor',
        sector: 'institucional',
      });

      const response = await fetch(BASE_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${user.token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          title: 'PS Com Edital',
          starts_at: '2031-01-01T00:00:00Z',
          ends_at: '2031-02-01T00:00:00Z',
          edital_url: 'https://drive.google.com/file/d/abc123/view',
        }),
      });
      const body = (await response.json()) as { edital_url: string | null };

      expect(response.status).toBe(201);
      expect(body.edital_url).toBe(
        'https://drive.google.com/file/d/abc123/view',
      );
    });

    test('Creating a process without an edital link returns edital_url null', async () => {
      const user = await orchestrator.database.seed.createUser({
        username: 'Assessor POST Process No Edital',
        email: `ps.post.assessor.noedital.${Date.now()}@watt-test.com`,
        password: '',
        role: 'assessor',
        sector: 'institucional',
      });

      const response = await fetch(BASE_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${user.token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          title: 'PS Sem Edital',
          starts_at: '2032-01-01T00:00:00Z',
          ends_at: '2032-02-01T00:00:00Z',
        }),
      });
      const body = (await response.json()) as { edital_url: string | null };

      expect(response.status).toBe(201);
      expect(body.edital_url).toBeNull();
    });

    test('Attempting to create a process with a non-http edital link returns 400', async () => {
      const user = await orchestrator.database.seed.createUser({
        username: 'Assessor POST Process Bad Edital',
        email: `ps.post.assessor.badedital.${Date.now()}@watt-test.com`,
        password: '',
        role: 'assessor',
        sector: 'institucional',
      });

      const response = await fetch(BASE_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${user.token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          title: 'PS Edital Inválido',
          starts_at: '2033-01-01T00:00:00Z',
          ends_at: '2033-02-01T00:00:00Z',
          edital_url: 'javascript:alert(1)',
        }),
      });

      expect(response.status).toBe(400);
    });

    test('Creating a process with a registration deadline', async () => {
      const user = await orchestrator.database.seed.createUser({
        username: 'Assessor POST Process Deadline',
        email: `ps.post.assessor.deadline.${Date.now()}@watt-test.com`,
        password: '',
        role: 'assessor',
        sector: 'institucional',
      });

      const response = await fetch(BASE_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${user.token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          title: 'PS Com Prazo',
          starts_at: '2041-01-01T00:00:00Z',
          ends_at: '2041-02-01T00:00:00Z',
          applications_end_at: '2041-01-15T23:59:59Z',
        }),
      });
      const body = (await response.json()) as {
        applications_end_at: string | null;
        applications_open: boolean;
      };

      expect(response.status).toBe(201);
      expect(body.applications_end_at).toBe('2041-01-15T23:59:59.000Z');
      // The process hasn't started yet
      expect(body.applications_open).toBe(false);
    });

    test('Creating a process without a registration deadline returns applications_end_at null', async () => {
      const user = await orchestrator.database.seed.createUser({
        username: 'Assessor POST Process No Deadline',
        email: `ps.post.assessor.nodeadline.${Date.now()}@watt-test.com`,
        password: '',
        role: 'assessor',
        sector: 'institucional',
      });

      const response = await fetch(BASE_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${user.token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          title: 'PS Sem Prazo',
          starts_at: '2042-01-01T00:00:00Z',
          ends_at: '2042-02-01T00:00:00Z',
        }),
      });
      const body = (await response.json()) as {
        applications_end_at: string | null;
      };

      expect(response.status).toBe(201);
      expect(body.applications_end_at).toBeNull();
    });

    test('Attempting to create a process with a registration deadline outside its period returns 400', async () => {
      const user = await orchestrator.database.seed.createUser({
        username: 'Assessor POST Process Bad Deadline',
        email: `ps.post.assessor.baddeadline.${Date.now()}@watt-test.com`,
        password: '',
        role: 'assessor',
        sector: 'institucional',
      });
      const post = (applications_end_at: string) =>
        fetch(BASE_URL, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${user.token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            title: 'PS Prazo Inválido',
            starts_at: '2043-01-01T00:00:00Z',
            ends_at: '2043-02-01T00:00:00Z',
            applications_end_at,
          }),
        });

      const afterEnd = await post('2043-03-01T00:00:00Z');
      const beforeStart = await post('2042-12-01T00:00:00Z');

      expect(afterEnd.status).toBe(400);
      expect(beforeStart.status).toBe(400);
    });
  });

  describe('Authenticated PRESIDENTE', () => {
    test('Creating a selection process', async () => {
      const user = await orchestrator.database.seed.createUser({
        username: 'Presidente POST Process',
        email: `ps.post.presidente.${Date.now()}@watt-test.com`,
        password: '',
        role: 'presidente',
        sector: 'executivo',
      });

      const response = await fetch(BASE_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${user.token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          title: 'PS Presidente',
          starts_at: '2028-01-01T00:00:00Z',
          ends_at: '2028-02-01T00:00:00Z',
        }),
      });

      expect(response.status).toBe(201);
    });
  });

  describe('Authenticated CONSULTOR', () => {
    test('Attempting to create a selection process', async () => {
      const user = await orchestrator.database.seed.createUser({
        username: 'Consultor POST Process Forbidden',
        email: `ps.post.consultor.${Date.now()}@watt-test.com`,
        password: '',
        role: 'consultor',
        sector: 'comercial',
      });

      const response = await fetch(BASE_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${user.token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(validPayload),
      });

      expect(response.status).toBe(403);
    });
  });

  describe('Authenticated GERENTE', () => {
    test('Attempting to create a selection process', async () => {
      const user = await orchestrator.database.seed.createUser({
        username: 'Gerente POST Process Forbidden',
        email: `ps.post.gerente.${Date.now()}@watt-test.com`,
        password: '',
        role: 'gerente',
        sector: 'projetos',
      });

      const response = await fetch(BASE_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${user.token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(validPayload),
      });

      expect(response.status).toBe(403);
    });
  });

  describe('Authenticated DIRETOR', () => {
    test('Attempting to create a selection process', async () => {
      const user = await orchestrator.database.seed.createUser({
        username: 'Diretor POST Process Forbidden',
        email: `ps.post.diretor.${Date.now()}@watt-test.com`,
        password: '',
        role: 'diretor',
        sector: 'executivo',
      });

      const response = await fetch(BASE_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${user.token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(validPayload),
      });

      expect(response.status).toBe(403);
    });
  });

  describe('Unauthenticated user', () => {
    test('Attempting to create a selection process', async () => {
      const response = await fetch(BASE_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(validPayload),
      });

      expect(response.status).toBe(401);
    });
  });
});
