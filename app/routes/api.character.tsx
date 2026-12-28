// app/routes/api.character.tsx
// One model call per request. The model returns a compact draft (new character) or a change
// set (level-up); the server completes it. See specs/004-faster-character-generation/ and, for
// level-ups, specs/008-guided-level-up/contracts/api-character.md.
import type { ActionFunction } from 'react-router';
import type { CharacterData } from '~/types/character';
import { migrateCharacterData } from '~/utils/characterMigration';
import { applyLevelUp, completeDraft } from '~/utils/characterDraft';
import { deriveStats, preserveImpliedBonuses } from '~/utils/characterDerive';
import {
  buildLevelUpSystemPrompt,
  buildLevelUpUserMessage,
  buildNewCharacterSystemPrompt,
} from '~/utils/characterPrompt';
import {
  applyChoices,
  chosenFeats,
  finishLevelUp,
  parseAnswers,
  parseChoices,
  QUESTION_KINDS,
  resolveChoices,
  resolveTarget,
  validateChoices,
  type QuestionKind,
} from '~/utils/levelUpRules';
import { enrichSpells } from '~/utils/spellLookup.server';
import { DEFAULT_MODEL_ID, findModelOption, type ModelOption } from '~/utils/models';

/** One message in the OpenRouter (OpenAI-format) chat. */
interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

/** The model's parsed reply. Unchecked: it comes from the model. */
type ModelReply = Record<string, unknown>;

/** An OpenRouter failure the player can act on; carries the response to send back. */
class PlayerFacingError extends Error {
  constructor(readonly response: Response) {
    super(`OpenRouter answered ${response.status}`);
  }
}

/** Who pays for the call and which models it may use. */
interface CallContext {
  apiKey: string;
  usingPlayerKey: boolean;
  modelOption: ModelOption;
}

/** Turns an OpenRouter error status into the response the player sees, if it has one. */
function playerFacingResponse(status: number, ctx: CallContext): Response | null {
  if (status === 401 || status === 403) {
    return Response.json(
      {
        error: 'Invalid or expired API key',
        details:
          'Your OpenRouter API key was rejected. Please check your key at openrouter.ai/app/keys and try again.',
      },
      { status: 401 },
    );
  }
  if (status === 402) {
    return Response.json(
      {
        error: 'Out of credit',
        details: ctx.usingPlayerKey
          ? 'Your OpenRouter account is out of credit. Add credit at openrouter.ai/settings/credits, or switch to Free models.'
          : 'The shared credit has run out. Switch to Free models, or enter your own OpenRouter API key.',
      },
      { status: 402 },
    );
  }
  if (ctx.modelOption.cost === 'paid' && [404, 502, 503].includes(status)) {
    const modelName = ctx.modelOption.label.replace(/ \(paid\)$/, '');
    return Response.json(
      {
        error: 'Model unavailable',
        details: `${modelName} is unavailable right now. Switch to Free models or try again later.`,
      },
      { status: 503 },
    );
  }
  return null;
}

/** Makes the request's one call to the model and returns the reply text. */
async function callModel(ctx: CallContext, messages: ChatMessage[]): Promise<string> {
  const started = Date.now();
  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${ctx.apiKey}`,
      'HTTP-Referer': 'http://localhost:5173',
      'X-Title': 'D&D Character Generator',
    },
    body: JSON.stringify({
      // OpenRouter tries the next slug if a model is down or rate-limited.
      models: ctx.modelOption.openRouterModels,
      // The draft has no spell write-ups or derived numbers, so this leaves plenty of room.
      max_tokens: 8192,
      // Fewer thinking tokens before the answer, for the free reasoning models (others ignore
      // it). Not sent to the paid model: on Claude it would turn thinking on, not down.
      ...(ctx.modelOption.cost === 'free' ? { reasoning: { effort: 'low' } } : {}),
      response_format: { type: 'json_object' },
      messages,
    }),
  });

  const rawText = await response.text();
  if (!response.ok) {
    const playerFacing = playerFacingResponse(response.status, ctx);
    if (playerFacing) throw new PlayerFacingError(playerFacing);
    throw new Error(`OpenRouter API failed: ${response.status} - ${rawText.substring(0, 200)}`);
  }

  const data = JSON.parse(rawText);
  const usage = data.usage ?? {};
  console.log('⏱️ model call', {
    ms: Date.now() - started,
    model: data.model,
    prompt_tokens: usage.prompt_tokens,
    completion_tokens: usage.completion_tokens,
    reasoning_tokens: usage.completion_tokens_details?.reasoning_tokens,
  });

  const content = data.choices?.[0]?.message?.content;
  if (typeof content !== 'string' || !content.trim()) {
    throw new Error('The model returned an empty reply');
  }
  return content;
}

/** Parses the model's JSON reply, tolerating code fences, extra text and trailing commas. */
export function parseModelReply(content: string): ModelReply {
  const asObject = (value: unknown): ModelReply => {
    if (value && typeof value === 'object' && !Array.isArray(value)) return value as ModelReply;
    throw new Error('reply is not a JSON object');
  };
  try {
    return asObject(JSON.parse(content.trim()));
  } catch {
    // Fall through to the loose extraction.
  }

  let json = content;
  const fenced = json.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
  if (fenced) {
    json = fenced[1];
  } else {
    // No code block: take the first { ... } (outer object).
    const firstBrace = json.indexOf('{');
    if (firstBrace !== -1) {
      let depth = 0;
      for (let i = firstBrace; i < json.length; i++) {
        if (json[i] === '{') depth++;
        else if (json[i] === '}' && --depth === 0) {
          json = json.slice(firstBrace, i + 1);
          break;
        }
      }
    }
  }
  // Fix common invalid JSON from LLMs: trailing commas before } or ]
  json = json.trim().replace(/,(\s*[}\]])/g, '$1');
  try {
    return asObject(JSON.parse(json));
  } catch (error) {
    throw new Error(`Failed to parse character data: ${String(error)}`);
  }
}

const characterResponse = (character: CharacterData) =>
  Response.json({
    choices: [{ message: { content: JSON.stringify(character) } }],
    modelCalls: 1,
  });

/** A level-up question as the browser gets it. */
interface Clarification {
  kind: QuestionKind;
  question: string;
  options: string[];
  context?: string;
}

const clarificationResponse = (clarification: Clarification) =>
  Response.json({
    choices: [
      { message: { content: JSON.stringify({ type: 'clarification', ...clarification }) } },
    ],
    modelCalls: 1,
  });

/** Tidies the AI's question. Free models sometimes leave out the kind. */
function toClarification(reply: ModelReply): Clarification {
  const question =
    typeof reply.question === 'string' && reply.question.trim()
      ? reply.question
      : 'Choose an option:';
  const kind =
    QUESTION_KINDS.find((k) => k === reply.kind) ??
    (/\b(spells?|cantrips?)\b/i.test(question) ? 'spells' : 'other');
  const options = (Array.isArray(reply.options) ? reply.options : []).filter(
    (o): o is string => typeof o === 'string' && !!o.trim(),
  );
  return {
    kind,
    question,
    options: [...new Set(options)],
    ...(typeof reply.context === 'string' ? { context: reply.context } : {}),
  };
}

/** Parses posted JSON, or undefined when it is missing or damaged. */
function parseJson(value: FormDataEntryValue | null): unknown {
  if (typeof value !== 'string') return undefined;
  try {
    return JSON.parse(value);
  } catch {
    return undefined;
  }
}

/** Applies the player's choices, then lets the AI ask a question or fill in the rest. */
async function levelUp(
  ctx: CallContext,
  character: CharacterData,
  formData: FormData,
): Promise<Response> {
  const choices = parseChoices(parseJson(formData.get('choices')));
  if (!choices) {
    return Response.json(
      { error: 'Page out of date', details: 'This page is out of date. Reload it and try again.' },
      { status: 400 },
    );
  }
  const answers = parseAnswers(parseJson(formData.get('answers')));
  const existing = preserveImpliedBonuses(character);
  const resolved = resolveChoices(existing, choices, answers);
  const [problem] = validateChoices(existing, resolved.choices);
  const target = resolveTarget(existing, resolved.choices);
  if (problem || !target) {
    return Response.json(
      { error: 'Invalid level-up', details: problem?.message ?? 'Choose a class.' },
      { status: 400 },
    );
  }

  const applied = applyChoices(existing, resolved);
  const { openFeats, subclassOpen } = resolved;
  const content = await callModel(ctx, [
    { role: 'system', content: buildLevelUpSystemPrompt(choices.edition) },
    {
      role: 'user',
      content: buildLevelUpUserMessage({
        character: deriveStats(applied),
        className: target.name,
        classLevel: target.level,
        feats: chosenFeats(resolved.choices).flatMap((f) => (f.name ? [f.name] : [])),
        subclassOpen,
        openFeats: openFeats.length,
        nextIsEpicBoon: !!openFeats[0]?.epicBoon,
        answers,
        notes: choices.notes,
      }),
    },
  ]);
  const reply = parseModelReply(content);

  if (reply.type === 'clarification') {
    const asked = toClarification(reply);
    // A subclass or feat that is settled already can't be answered again.
    const settled =
      (asked.kind === 'subclass' && !!(target.subclass.trim() || resolved.subclass)) ||
      (asked.kind === 'feat' && openFeats.length === 0);
    return clarificationResponse(settled ? { ...asked, kind: 'other' } : asked);
  }
  if (reply.type !== 'levelUp' && !('set' in reply) && !('add' in reply)) {
    throw new Error('Failed to parse character data: the reply is not a level-up');
  }
  // The AI finished without asking something it had to, so ask it here.
  if (subclassOpen) {
    const question = `Which ${target.name} subclass do you choose?`;
    return clarificationResponse({ kind: 'subclass', question, options: [] });
  }
  if (openFeats.length > 0) {
    const question = `Which ${openFeats[0].epicBoon ? 'Epic Boon' : 'feat'} do you choose?`;
    return clarificationResponse({ kind: 'feat', question, options: [] });
  }

  const { character: merged, addedSpellNames } = applyLevelUp(applied, reply);
  const finished = finishLevelUp(existing, resolved, merged);
  return characterResponse(await enrichSpells(deriveStats(finished), addedSpellNames));
}

export const action: ActionFunction = async ({ request }) => {
  const formData = await request.formData();
  const prompt = String(formData.get('prompt') ?? '');
  // The player's own key wins; otherwise fall back to the server's key, if one is set.
  const userKey = formData.get('apiKey');
  const apiKey =
    typeof userKey === 'string' && userKey.trim()
      ? userKey.trim()
      : process.env.OPENROUTER_API_KEY?.trim();
  const usingPlayerKey = typeof userKey === 'string' && !!userKey.trim();
  const modelRaw = formData.get('model');
  const modelId =
    typeof modelRaw === 'string' && modelRaw.trim() ? modelRaw.trim() : DEFAULT_MODEL_ID;
  const existingCharacterRaw = formData.get('existingCharacter');

  if (!apiKey) {
    return Response.json(
      {
        error: 'Missing API key',
        details: 'Enter your OpenRouter API key to generate a character.',
      },
      { status: 400 },
    );
  }

  // Only models on the list may reach OpenRouter.
  const modelOption = findModelOption(modelId);
  if (!modelOption) {
    return Response.json(
      { error: 'Unknown model', details: 'Choose a model from the list and try again.' },
      { status: 400 },
    );
  }
  const ctx: CallContext = { apiKey, usingPlayerKey, modelOption };

  // A malformed existingCharacter throws here, as before.
  const existingCharacter: CharacterData | null = existingCharacterRaw
    ? migrateCharacterData(
        typeof existingCharacterRaw === 'string'
          ? JSON.parse(existingCharacterRaw)
          : existingCharacterRaw,
      )
    : null;

  console.log('📝 Received Form Data:', {
    promptLength: prompt.length,
    apiKey: usingPlayerKey ? '(player key)' : '(server key)',
    model: modelOption.id,
    levelUp: !!existingCharacter,
  });

  try {
    if (!existingCharacter) {
      const content = await callModel(ctx, [
        { role: 'system', content: buildNewCharacterSystemPrompt() },
        { role: 'user', content: prompt },
      ]);
      const draft = parseModelReply(content);
      // Derive first: spell save DCs and cantrip damage use the final numbers.
      const character = await enrichSpells(deriveStats(completeDraft(draft)));
      return characterResponse(character);
    }

    return await levelUp(ctx, existingCharacter, formData);
  } catch (error) {
    if (error instanceof PlayerFacingError) return error.response;
    console.error('❌ API Error:', error);
    return Response.json(
      { error: 'Failed to generate character', details: String(error) },
      { status: 500 },
    );
  }
};
