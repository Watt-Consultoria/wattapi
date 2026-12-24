import orchestrator from '../../../orchestrator';

const BASE_URL = 'http://localhost:3001/selection-process/interviews';

type BookingResponse = {
  id: string;
  completed_at: string | null;
  completed_by: string | null;
};

type SlotResponse = {
  booking_id: string | null;
  interview_completed_at: string | null;
};

let sequence = 0;

function createUser(role = 'consultor') {
  sequence += 1;
  return orchestrator.database.seed.createUser({
    username: `Completion User ${sequence}`,
    email: `psel.completion.${sequence}.${Date.now()}@watt-test.com`,
    password: '',
    role,
    sector: 'projetos',
  });
}

async function createInterview(startsAt: string) {
  const process = await orchestrator.database.seed.createSelectionProcess();
  const stage = await orchestrator.database.seed.createProcessStage({
    selection_process_id: process.id,
  });
  const candidate = await orchestrator.database.seed.createCandidate({
    selection_process_id: process.id,
    stage_id: stage.id,
    name: 'Candidato Completion',
  });
  const interviewers = await Promise.all([createUser(), createUser()]);
  const booking = await orchestrator.database.seed.createInterviewBooking({
    selection_process_id: process.id,
    candidate_id: candidate.id,
    starts_at: startsAt,
  });
  await Promise.all(
    interviewers.map((interviewer) =>
      orchestrator.database.seed.createInterviewSlot({
        selection_process_id: process.id,
        consultant_id: interviewer.id,
        starts_at: startsAt,
        booking_id: booking.id,
      }),
    ),
  );
  return { booking, interviewers };
}

function patchCompletion(bookingId: string, body: unknown, token?: string) {
  return fetch(`${BASE_URL}/${bookingId}/completion`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
}

async function getSlots(token: string) {
  const response = await fetch(`${BASE_URL}/slots`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return (await response.json()) as SlotResponse[];
}

const PAST = '2025-01-01T11:00:00Z';
const FUTURE = '2090-01-01T11:00:00Z';
const UNKNOWN_ID = '00000000-0000-4000-8000-000000000001';

beforeAll(async () => {
  await orchestrator.waitForAllServices();
});

beforeEach(async () => {
  await orchestrator.database.clear();
});

describe('PATCH /selection-process/interviews/:bookingId/completion', () => {
  test('Entrevista passada só consta como realizada após a confirmação', async () => {
    const { booking, interviewers } = await createInterview(PAST);
    const [first, second] = interviewers;
    const assessor = await createUser('assessor');

    const before = await getSlots(first.token);
    expect(before[0].interview_completed_at).toBeNull();

    const response = await patchCompletion(
      booking.id,
      { completed: true },
      first.token,
    );
    const body = (await response.json()) as BookingResponse;

    expect(response.status).toBe(200);
    expect(body.completed_at).not.toBeNull();
    expect(body.completed_by).toBe(first.id);

    for (const token of [first.token, second.token, assessor.token]) {
      const slots = await getSlots(token);
      expect(slots.length).toBeGreaterThan(0);
      for (const slot of slots) {
        expect(slot.interview_completed_at).toBe(body.completed_at);
      }
    }
  });

  test('Segunda confirmação mantém a primeira', async () => {
    const { booking, interviewers } = await createInterview(PAST);
    const [first, second] = interviewers;

    const original = (await (
      await patchCompletion(booking.id, { completed: true }, first.token)
    ).json()) as BookingResponse;
    const response = await patchCompletion(
      booking.id,
      { completed: true },
      second.token,
    );
    const body = (await response.json()) as BookingResponse;

    expect(response.status).toBe(200);
    expect(body.completed_at).toBe(original.completed_at);
    expect(body.completed_by).toBe(first.id);
  });

  test('Entrevistador pode desfazer a marcação', async () => {
    const { booking, interviewers } = await createInterview(PAST);
    const [first] = interviewers;
    await patchCompletion(booking.id, { completed: true }, first.token);

    const response = await patchCompletion(
      booking.id,
      { completed: false },
      first.token,
    );
    const body = (await response.json()) as BookingResponse;

    expect(response.status).toBe(200);
    expect(body.completed_at).toBeNull();
    expect(body.completed_by).toBeNull();
  });

  test('Marcar antes do início da entrevista retorna 400', async () => {
    const { booking, interviewers } = await createInterview(FUTURE);
    const response = await patchCompletion(
      booking.id,
      { completed: true },
      interviewers[0].token,
    );
    expect(response.status).toBe(400);
  });

  test('Body inválido retorna 400', async () => {
    const { booking, interviewers } = await createInterview(PAST);
    const response = await patchCompletion(
      booking.id,
      { completed: 'sim' },
      interviewers[0].token,
    );
    expect(response.status).toBe(400);
  });

  test('Usuário que não é entrevistador do booking retorna 403', async () => {
    const { booking } = await createInterview(PAST);
    const outsider = await createUser('assessor');
    const response = await patchCompletion(
      booking.id,
      { completed: true },
      outsider.token,
    );
    expect(response.status).toBe(403);
  });

  test.each([UNKNOWN_ID, 'nao-e-uuid'])(
    'Booking inexistente (%s) retorna 404',
    async (bookingId) => {
      const user = await createUser();
      const response = await patchCompletion(
        bookingId,
        { completed: true },
        user.token,
      );
      expect(response.status).toBe(404);
    },
  );

  test('Sem token retorna 401', async () => {
    const response = await patchCompletion(UNKNOWN_ID, { completed: true });
    expect(response.status).toBe(401);
  });
});
