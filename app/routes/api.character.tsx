// app/routes/api.character.tsx
// One model call per request. The model returns a compact draft (new character) or a change
// set (level-up); the server completes it. See specs/003-faster-character-generation/.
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
import { enrichSpells } from '~/utils/spellLookup.server';

/** One message in the OpenRouter (OpenAI-format) chat. */
interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

/** The model's parsed reply. Unchecked: it comes from the model. */
type ModelReply = Record<string, unknown>;

// Free models; OpenRouter tries the next one if a model is down or rate-limited.
const MODELS = ['z-ai/glm-5.3:free', 'prime-intellect/intellect-4:free', 'openrouter/free'];

/** OpenRouter rejected the key. */
class KeyRejectedError extends Error {}

/** Makes the request's one call to the model and returns the reply text. */
async function callModel(apiKey: string, messages: ChatMessage[]): Promise<string> {
  const started = Date.now();
  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
      'HTTP-Referer': 'http://localhost:5173',
      'X-Title': 'D&D Character Generator',
    },
    body: JSON.stringify({
      models: MODELS,
      // The draft has no spell write-ups or derived numbers, so this leaves plenty of room.
      max_tokens: 8192,
      // Fewer thinking tokens before the answer. Models that don't support it ignore it.
      reasoning: { effort: 'low' },
      response_format: { type: 'json_object' },
      messages,
    }),
  });

  const rawText = await response.text();
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) throw new KeyRejectedError();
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

export const action: ActionFunction = async ({ request }) => {
  const formData = await request.formData();
  const prompt = String(formData.get('prompt') ?? '');
  // The player's own key wins; otherwise fall back to the server's key, if one is set.
  const userKey = formData.get('apiKey');
  const apiKey =
    typeof userKey === 'string' && userKey.trim()
      ? userKey.trim()
      : process.env.OPENROUTER_API_KEY?.trim();
  const existingCharacterRaw = formData.get('existingCharacter');
  const messagesRaw = formData.get('messages');

  if (!apiKey) {
    return Response.json(
      {
        error: 'Missing API key',
        details: 'Enter your OpenRouter API key to generate a character.',
      },
      { status: 400 },
    );
  }

  // A malformed existingCharacter throws here, as before.
  const existingCharacter: CharacterData | null = existingCharacterRaw
    ? migrateCharacterData(
        typeof existingCharacterRaw === 'string'
          ? JSON.parse(existingCharacterRaw)
          : existingCharacterRaw,
      )
    : null;
  let history: ChatMessage[] | null = null;
  if (messagesRaw && typeof messagesRaw === 'string') {
    try {
      const parsed = JSON.parse(messagesRaw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        history = parsed.map((m) => ({
          role: m.role === 'assistant' ? 'assistant' : 'user',
          content: String(m.content ?? ''),
        }));
      }
    } catch {
      // Ignore malformed history and start a new conversation.
    }
  }

  console.log('📝 Received Form Data:', {
    promptLength: prompt.length,
    apiKey: typeof userKey === 'string' && userKey.trim() ? '(player key)' : '(server key)',
    levelUp: !!existingCharacter,
    conversationTurns: history?.length ?? 0,
  });

  try {
    if (!existingCharacter) {
      const content = await callModel(apiKey, [
        { role: 'system', content: buildNewCharacterSystemPrompt() },
        { role: 'user', content: prompt },
      ]);
      const draft = parseModelReply(content);
      // Derive first: spell save DCs and cantrip damage use the final numbers.
      const character = await enrichSpells(deriveStats(completeDraft(draft)));
      return characterResponse(character);
    }

    const content = await callModel(apiKey, [
      { role: 'system', content: buildLevelUpSystemPrompt() },
      ...(history ?? [
        { role: 'user', content: buildLevelUpUserMessage(existingCharacter, prompt) },
      ]),
    ]);
    const reply = parseModelReply(content);

    if (reply.type === 'clarification') {
      return Response.json({
        choices: [{ message: { content: JSON.stringify(reply) } }],
        modelCalls: 1,
      });
    }
    if (reply.type !== 'levelUp' && !('set' in reply)) {
      throw new Error('Failed to parse character data: the reply is not a level-up');
    }

    const { character, addedSpellNames } = applyLevelUp(
      preserveImpliedBonuses(existingCharacter),
      reply,
    );
    const updated = await enrichSpells(deriveStats(character), addedSpellNames);
    return characterResponse(updated);
  } catch (error) {
    if (error instanceof KeyRejectedError) {
      return Response.json(
        {
          error: 'Invalid or expired API key',
          details:
            'Your OpenRouter API key was rejected. Please check your key at openrouter.ai/app/keys and try again.',
        },
        { status: 401 },
      );
    }
    console.error('❌ API Error:', error);
    return Response.json(
      { error: 'Failed to generate character', details: String(error) },
      { status: 500 },
    );
  }
};
