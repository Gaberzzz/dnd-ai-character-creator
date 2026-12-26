import type { LoaderFunction, ActionFunction } from 'react-router';
import { addSharedRoll, getSharedRolls } from '../utils/rollStore.server';
import type { SharedRollResult } from '../utils/diceRoller';

export const loader: LoaderFunction = async ({ request }) => {
  const url = new URL(request.url);
  const since = url.searchParams.get('since') || undefined;
  const rolls = getSharedRolls(since);
  return Response.json({ rolls });
};

const invalidRoll = () => Response.json({ error: 'Invalid roll data' }, { status: 400 });

export const action: ActionFunction = async ({ request }) => {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return invalidRoll();
  }
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return invalidRoll();
  }

  const roll = body as Partial<SharedRollResult>;
  if (!roll.id || !roll.timestamp || roll.total === undefined) {
    return invalidRoll();
  }
  roll.characterName = roll.characterName || 'Unknown';
  addSharedRoll(roll as SharedRollResult);
  return Response.json({ success: true });
};
