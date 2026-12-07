import orchestrator from '../../../orchestrator';

const BASE_URL = 'http://localhost:3001/selection-process/interviews/slots';

type SlotResponse = { id: string; consultant_id: string };

beforeAll(async () => {
  await orchestrator.waitForAllServices();
  await orchestrator.database.clear();
});

async function createConsultant(label: string) {
  return orchestrator.database.seed.createUser({
    username: `Consultor DELETE Slot ${label}`,
    email: `psel.slots.delete.${label}.${Date.now()}@watt-test.com`,
    password: '',
    role: 'consultor',
    sector: 'projetos',
  });
}

// ─── DELETE /selection-process/interviews/slots/:slotId ───────────────────────

describe('DELETE /selection-process/interviews/slots/:slotId', () => {
  describe('Anonymous user', () => {
    test('Returns 401', async () => {
      const response = await fetch(
        `${BASE_URL}/3fa85f64-5717-4562-b3fc-2c963f66afa6`,
        { method: 'DELETE' },
      );
      expect(response.status).toBe(401);
    });
  });

  describe('Authenticated CONSULTOR', () => {
    test('Removes own free slot', async () => {
      await orchestrator.database.clear();

      const cons = await createConsultant('own');
      const process = await orchestrator.database.seed.createSelectionProcess();
      const slot = await orchestrator.database.seed.createInterviewSlot({
        selection_process_id: process.id,
        consultant_id: cons.id,
        starts_at: '2027-04-01T11:00:00Z',
      });

      const response = await fetch(`${BASE_URL}/${slot.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${cons.token}` },
      });
      expect(response.status).toBe(204);

      const listResponse = await fetch(BASE_URL, {
        headers: { Authorization: `Bearer ${cons.token}` },
      });
      const list = (await listResponse.json()) as SlotResponse[];
      expect(list.some((s) => s.id === slot.id)).toBe(false);
    });

    test("Cannot remove another consultant's slot", async () => {
      await orchestrator.database.clear();

      const [consA, consB] = await Promise.all([
        createConsultant('a'),
        createConsultant('b'),
      ]);
      const process = await orchestrator.database.seed.createSelectionProcess();
      const slot = await orchestrator.database.seed.createInterviewSlot({
        selection_process_id: process.id,
        consultant_id: consB.id,
        starts_at: '2027-04-02T11:00:00Z',
      });

      const response = await fetch(`${BASE_URL}/${slot.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${consA.token}` },
      });
      expect(response.status).toBe(403);
    });

    test('Cannot remove a slot with a scheduled interview', async () => {
      await orchestrator.database.clear();

      const cons = await createConsultant('booked');
      const process = await orchestrator.database.seed.createSelectionProcess();
      const stage = await orchestrator.database.seed.createProcessStage({
        selection_process_id: process.id,
      });
      const candidate = await orchestrator.database.seed.createCandidate({
        selection_process_id: process.id,
        stage_id: stage.id,
        name: 'Candidato Slot Agendado',
      });
      const booking = await orchestrator.database.seed.createInterviewBooking({
        selection_process_id: process.id,
        candidate_id: candidate.id,
        starts_at: '2027-04-03T11:00:00Z',
      });
      const slot = await orchestrator.database.seed.createInterviewSlot({
        selection_process_id: process.id,
        consultant_id: cons.id,
        starts_at: '2027-04-03T11:00:00Z',
        booking_id: booking.id,
      });

      const response = await fetch(`${BASE_URL}/${slot.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${cons.token}` },
      });
      expect(response.status).toBe(409);

      const listResponse = await fetch(BASE_URL, {
        headers: { Authorization: `Bearer ${cons.token}` },
      });
      const list = (await listResponse.json()) as SlotResponse[];
      expect(list.some((s) => s.id === slot.id)).toBe(true);
    });

    test('Returns 404 for a non-existent slot', async () => {
      const cons = await createConsultant('missing');

      const response = await fetch(
        `${BASE_URL}/3fa85f64-5717-4562-b3fc-2c963f66afa6`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${cons.token}` },
        },
      );
      expect(response.status).toBe(404);
    });

    test('Returns 404 for an invalid id', async () => {
      const cons = await createConsultant('invalid');

      const response = await fetch(`${BASE_URL}/not-a-uuid`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${cons.token}` },
      });
      expect(response.status).toBe(404);
    });
  });
});
