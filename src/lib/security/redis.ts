export interface RedisConfig {
  url: string;
  token: string;
}

export function getRedisConfig(): RedisConfig | null {
  const url =
    process.env.KV_REST_API_URL?.trim() ||
    process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token =
    process.env.KV_REST_API_TOKEN?.trim() ||
    process.env.UPSTASH_REDIS_REST_TOKEN?.trim();

  if (!url || !token) return null;
  return { url: url.replace(/\/+$/, ""), token };
}

export async function redisCommand<T = unknown>(
  args: (string | number)[],
  config: RedisConfig | null = getRedisConfig()
): Promise<{ ok: boolean; result: T | null }> {
  if (!config) return { ok: false, result: null };
  const res = await fetch(config.url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(args),
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`Redis HTTP ${res.status}`);
  }
  const json = (await res.json()) as { result?: T | null };
  return { ok: true, result: json.result ?? null };
}

export async function redisPipeline<T = unknown>(
  commands: (string | number)[][],
  config: RedisConfig | null = getRedisConfig()
): Promise<{ ok: boolean; results: ({ result?: T | null } | null)[] }> {
  if (!config) return { ok: false, results: [] };
  const res = await fetch(`${config.url}/pipeline`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(commands),
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`Redis pipeline HTTP ${res.status}`);
  }
  const json = (await res.json()) as ({ result?: T | null } | null)[];
  return { ok: true, results: Array.isArray(json) ? json : [] };
}
