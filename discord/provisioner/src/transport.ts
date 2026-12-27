import type { GuildChannel, GuildRole, GuildSnapshot } from './plan.ts';

export interface Logger {
  info(event: string, fields?: Record<string, unknown>): void;
  warn(event: string, fields?: Record<string, unknown>): void;
  error(event: string, fields?: Record<string, unknown>): void;
  debug?(event: string, fields?: Record<string, unknown>): void;
}

export class DiscordApiError extends Error {
  status: number;
  code: number | undefined;
  constructor(message: string, status: number, code?: number) {
    super(message);
    this.name = 'DiscordApiError';
    this.status = status;
    this.code = code;
  }
}

export interface Transport {
  getGuild(guildId: string): Promise<{ id: string; name: string; features: string[] }>;
  getCurrentUser(): Promise<{ id: string }>;
  getGuildMember(guildId: string, userId: string): Promise<{ roles: string[] }>;
  listRoles(guildId: string): Promise<GuildRole[]>;
  listChannels(guildId: string): Promise<GuildChannel[]>;
  createRole(guildId: string, body: Record<string, unknown>): Promise<GuildRole>;
  editRole(guildId: string, roleId: string, body: Record<string, unknown>): Promise<GuildRole>;
  editRolePositions(guildId: string, positions: { id: string; position: number }[]): Promise<GuildRole[]>;
  createChannel(guildId: string, body: Record<string, unknown>): Promise<GuildChannel>;
  editChannel(channelId: string, body: Record<string, unknown>): Promise<GuildChannel>;
  editChannelOverwrite(channelId: string, targetId: string, body: { type: number; allow: string; deny: string }): Promise<void>;
}

export interface FetchLike {
  (input: string, init?: RequestInit): Promise<Response>;
}

export interface HttpTransportOptions {
  token: string;
  baseUrl?: string;
  fetchImpl?: FetchLike;
  sleep?: (ms: number) => Promise<void>;
  logger?: Logger;
  maxRetries?: number;
  timeoutMs?: number;
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Minimal Discord REST v10 client with rate-limit handling and safe retries. */
export class HttpTransport implements Transport {
  private token: string;
  private baseUrl: string;
  private fetchImpl: FetchLike;
  private sleep: (ms: number) => Promise<void>;
  private logger: Logger;
  private maxRetries: number;
  private timeoutMs: number;

  constructor(options: HttpTransportOptions) {
    if (!options.token) throw new Error('Discord bot token is required.');
    this.token = options.token;
    this.baseUrl = (options.baseUrl ?? 'https://discord.com/api/v10').replace(/\/$/, '');
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.sleep = options.sleep ?? defaultSleep;
    this.logger = options.logger ?? { info: () => {}, warn: () => {}, error: () => {} };
    this.maxRetries = options.maxRetries ?? 5;
    this.timeoutMs = options.timeoutMs ?? 15000;
  }

  private async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    let attempt = 0;
    for (;;) {
      const started = Date.now();
      let response: Response;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        response = await this.fetchImpl(`${this.baseUrl}${path}`, {
          method,
          headers: {
            Authorization: `Bot ${this.token}`,
            Accept: 'application/json',
            ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
          },
          ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
          signal: controller.signal,
        });
      } catch (err) {
        clearTimeout(timeout);
        if (attempt < this.maxRetries) {
          const wait = Math.min(8000, 250 * 2 ** attempt);
          attempt += 1;
          this.logger.warn('discord.network-retry', { method, path, attempt, waitMs: wait, error: err instanceof Error ? err.name : 'network' });
          await this.sleep(wait);
          continue;
        }
        throw new DiscordApiError(`Network error calling Discord: ${err instanceof Error ? err.message : 'unknown'}`, 0);
      }
      clearTimeout(timeout);
      const durationMs = Date.now() - started;

      if (response.status === 429) {
        let retryAfterMs = 1000;
        try {
          const data = (await response.json()) as { retry_after?: number };
          if (typeof data.retry_after === 'number') retryAfterMs = Math.ceil(data.retry_after * 1000);
        } catch {
          const header = Number(response.headers.get('retry-after'));
          if (Number.isFinite(header) && header > 0) retryAfterMs = header * 1000;
        }
        retryAfterMs += 50;
        if (attempt >= this.maxRetries) throw new DiscordApiError('Discord rate limit retries exceeded.', 429);
        attempt += 1;
        this.logger.warn('discord.rate-limited', { method, path, attempt, waitMs: retryAfterMs, durationMs });
        await this.sleep(retryAfterMs);
        continue;
      }

      if (response.status >= 500 && attempt < this.maxRetries) {
        const wait = Math.min(8000, 250 * 2 ** attempt);
        attempt += 1;
        this.logger.warn('discord.server-retry', { method, path, status: response.status, attempt, waitMs: wait, durationMs });
        await this.sleep(wait);
        continue;
      }

      if (!response.ok) {
        let message = `Discord API error (${response.status})`;
        let code: number | undefined;
        try {
          const data = (await response.json()) as { message?: string; code?: number };
          if (data.message) message = `${data.message} (${response.status})`;
          if (typeof data.code === 'number') code = data.code;
        } catch {
          // Keep generic message.
        }
        this.logger.error('discord.request-failed', { method, path, status: response.status, durationMs });
        throw new DiscordApiError(message, response.status, code);
      }

      this.logger.debug?.('discord.request-ok', { method, path, status: response.status, durationMs, attempt });
      if (response.status === 204) return undefined as T;
      return (await response.json()) as T;
    }
  }

  async getGuild(guildId: string) {
    return this.request<{ id: string; name: string; features: string[] }>('GET', `/guilds/${guildId}`);
  }

  async getCurrentUser() {
    return this.request<{ id: string }>('GET', '/users/@me');
  }

  async getGuildMember(guildId: string, userId: string) {
    return this.request<{ roles: string[] }>('GET', `/guilds/${guildId}/members/${userId}`);
  }

  async listRoles(guildId: string) {
    return this.request<GuildRole[]>('GET', `/guilds/${guildId}/roles`);
  }

  async listChannels(guildId: string) {
    return this.request<GuildChannel[]>('GET', `/guilds/${guildId}/channels`);
  }

  async createRole(guildId: string, body: Record<string, unknown>) {
    return this.request<GuildRole>('POST', `/guilds/${guildId}/roles`, body);
  }

  async editRole(guildId: string, roleId: string, body: Record<string, unknown>) {
    return this.request<GuildRole>('PATCH', `/guilds/${guildId}/roles/${roleId}`, body);
  }

  async editRolePositions(guildId: string, positions: { id: string; position: number }[]) {
    return this.request<GuildRole[]>('PATCH', `/guilds/${guildId}/roles`, positions);
  }

  async createChannel(guildId: string, body: Record<string, unknown>) {
    return this.request<GuildChannel>('POST', `/guilds/${guildId}/channels`, body);
  }

  async editChannel(channelId: string, body: Record<string, unknown>) {
    return this.request<GuildChannel>('PATCH', `/channels/${channelId}`, body);
  }

  async editChannelOverwrite(channelId: string, targetId: string, body: { type: number; allow: string; deny: string }) {
    await this.request<void>('PUT', `/channels/${channelId}/permissions/${targetId}`, body);
  }
}

export function validateGuildId(guildId: string): void {
  if (!/^\d{17,20}$/.test(guildId)) {
    throw new Error('DISCORD_GUILD_ID must be a numeric Discord server ID (17 to 20 digits).');
  }
}

export async function fetchSnapshot(transport: Transport, guildId: string): Promise<GuildSnapshot> {
  validateGuildId(guildId);
  const [guild, roles, channels, botUser] = await Promise.all([
    transport.getGuild(guildId),
    transport.listRoles(guildId),
    transport.listChannels(guildId),
    transport.getCurrentUser(),
  ]);
  if (guild.id !== guildId) throw new Error('Discord returned a different guild than requested.');
  if (!botUser?.id) throw new Error('Discord did not return the bot user ID from GET /users/@me.');
  let botMember: { roles: string[] };
  try {
    botMember = await transport.getGuildMember(guildId, botUser.id);
  } catch (err) {
    throw new Error(`Could not retrieve the bot guild member record for user ${botUser.id}: ${err instanceof Error ? err.message : 'unknown error'}`);
  }
  if (!Array.isArray(botMember?.roles)) throw new Error('Discord did not return the bot guild member role list.');
  return { guildId, features: guild.features ?? [], roles, channels, botUserId: botUser.id, botRoleIds: botMember.roles };
}
