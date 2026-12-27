/** True when the server has its own OpenRouter key, so players may leave theirs blank. */
export function hasServerApiKey(): boolean {
  return !!process.env.OPENROUTER_API_KEY?.trim();
}
