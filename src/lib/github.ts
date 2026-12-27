/**
 * Minimal GitHub REST client for the academic workspace.
 *
 * The site is static: there is no server that can hold a client secret.
 * The user's fine-grained token is kept only in the browser (localStorage)
 * and sent directly to api.github.com. Use a fine-grained token limited to
 * repository contents (read/write). Never commit a token into the repo.
 */

export interface GitSettings {
  token: string;
  owner: string;
  repo: string;
  branch: string;
  basePath: string;
}

export interface GitFile {
  path: string;
  sha: string;
  content: string;
}

export class GitHubError extends Error {
  status: number;
  constructor(message: string, status = 0) {
    super(message);
    this.status = status;
  }
}

const API = 'https://api.github.com';

async function request<T>(url: string, token: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'X-GitHub-Api-Version': '2022-11-28',
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init.headers ?? {}),
    },
  });
  if (!res.ok) {
    let message = `GitHub request failed (${res.status}).`;
    try {
      const data = (await res.json()) as { message?: string };
      if (data.message) message = data.message;
    } catch {
      /* keep default message */
    }
    throw new GitHubError(message, res.status);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export function encodeBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
}

export function decodeBase64(b64: string): string {
  const binary = atob(b64.replace(/\s/g, ''));
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export async function getViewer(token: string): Promise<{ login: string }> {
  return request<{ login: string }>(`${API}/user`, token);
}

export async function listRepos(token: string): Promise<{ fullName: string; defaultBranch: string; private: boolean }[]> {
  const repos = await request<{ full_name: string; default_branch: string; private: boolean }[]>(
    `${API}/user/repos?sort=updated&per_page=100&affiliation=owner,collaborator`,
    token,
  );
  return repos.map((r) => ({ fullName: r.full_name, defaultBranch: r.default_branch, private: r.private }));
}

export async function createRepo(token: string, name: string, isPrivate = true): Promise<{ fullName: string; defaultBranch: string }> {
  const clean = name.trim();
  if (!/^[A-Za-z0-9._-]{1,100}$/.test(clean)) throw new GitHubError('Use a valid repository name.');
  const repo = await request<{ full_name: string; default_branch: string }>(`${API}/user/repos`, token, {
    method: 'POST',
    body: JSON.stringify({ name: clean, private: isPrivate, auto_init: true, description: 'Academic workspace' }),
  });
  return { fullName: repo.full_name, defaultBranch: repo.default_branch };
}

/** Read a file. Returns null when it does not exist. */
export async function getFile(settings: GitSettings, path: string): Promise<GitFile | null> {
  const url = `${API}/repos/${settings.owner}/${settings.repo}/contents/${encodeURIComponent(path).replace(/%2F/g, '/')}?ref=${encodeURIComponent(settings.branch)}`;
  try {
    const data = await request<{ content?: string; sha: string; encoding?: string }>(url, settings.token);
    if (Array.isArray(data)) throw new GitHubError('Path is a directory.');
    return { path, sha: data.sha, content: data.content ? decodeBase64(data.content) : '' };
  } catch (err) {
    if (err instanceof GitHubError && err.status === 404) return null;
    throw err;
  }
}

/**
 * Create or update a file. If expectedSha is provided and the file on GitHub
 * has a different sha, the write is refused so newer content is never
 * silently overwritten.
 */
export async function saveFile(
  settings: GitSettings,
  path: string,
  content: string,
  message: string,
  expectedSha?: string | null,
): Promise<{ sha: string; commitUrl: string }> {
  const current = await getFile(settings, path);
  if (expectedSha === undefined) {
    // Fresh write must not overwrite an existing file the user has not loaded.
    if (current) throw new GitHubError('A file already exists at this path. Load it first, then save.', 409);
  } else if (expectedSha === null) {
    if (current) throw new GitHubError('A file already exists at this path. Reload before saving.', 409);
  } else if (current && current.sha !== expectedSha) {
    throw new GitHubError('The GitHub file changed since you loaded it. Pull the newer version before saving.', 409);
  }
  const data = await request<{ content: { sha: string }; commit: { html_url: string } }>(
    `${API}/repos/${settings.owner}/${settings.repo}/contents/${encodeURIComponent(path).replace(/%2F/g, '/')}`,
    settings.token,
    {
      method: 'PUT',
      body: JSON.stringify({
        message,
        content: encodeBase64(content),
        branch: settings.branch,
        ...(current ? { sha: current.sha } : {}),
      }),
    },
  );
  return { sha: data.content.sha, commitUrl: data.commit.html_url };
}

/** Delete a file (used when unpublishing a page from content/portfolio). */
export async function deleteFile(settings: GitSettings, path: string, message: string, sha: string): Promise<void> {
  await request<void>(`${API}/repos/${settings.owner}/${settings.repo}/contents/${encodeURIComponent(path).replace(/%2F/g, '/')}`, settings.token, {
    method: 'DELETE',
    body: JSON.stringify({ message, sha, branch: settings.branch }),
  });
}

export async function recentCommits(settings: GitSettings, path: string, limit = 5): Promise<{ sha: string; message: string; date: string }[]> {
  const commits = await request<{ sha: string; commit: { message: string; author: { date: string } } }[]>(
    `${API}/repos/${settings.owner}/${settings.repo}/commits?path=${encodeURIComponent(path)}&sha=${encodeURIComponent(settings.branch)}&per_page=${limit}`,
    settings.token,
  );
  return commits.map((c) => ({ sha: c.sha.slice(0, 7), message: c.commit.message.split('\n')[0], date: c.commit.author.date }));
}
