// Wires the spine together and renders a deliberately ugly demo UI. The point
// is the data flow, not the pixels.
//
// Flow: openDB → LocalDataSource (SSOT) + RemoteDataSource (mock backend) →
// Repository (optimistic writes + reactive stream) → the UI subscribes.

import { openDB } from './db/schema';
import { LocalDataSource } from './data/localDataSource';
import { RemoteDataSource } from './data/remoteDataSource';
import { IssuesRepository } from './data/repository';
import { between } from './data/fractionalIndex';
import { reportBudget, requestDurable } from './storage/eviction';
import { installForegroundFallback, requestBackgroundSync } from './sync/registerSync';
import type { Issue } from './types';

async function main(): Promise<void> {
  const db = await openDB();
  const local = new LocalDataSource(db);
  const remote = new RemoteDataSource();
  const repo = new IssuesRepository(local, remote);

  // Persist so the browser's LRU doesn't evict our queue under pressure.
  await requestDurable();

  // Seed a few issues the first time.
  if ((await local.getIssues()).length === 0) {
    await local.applySnapshot(seed());
  }
  await repo.hydrate();

  // Register the Service Worker (best-effort), then try Background Sync where
  // supported; the foreground fallback covers everywhere else.
  if ('serviceWorker' in navigator) {
    try {
      await navigator.serviceWorker.register(new URL('./sync/sw.ts', import.meta.url), {
        type: 'module',
      });
    } catch {
      /* no SW (e.g. file://) — foreground fallback still works */
    }
  }
  await requestBackgroundSync();
  installForegroundFallback(() => void repo.flush());
  navigator.serviceWorker?.addEventListener('message', (e) => {
    if ((e.data as { type?: string })?.type === 'drain-requested') void repo.flush();
  });

  // ---- UI ----
  const list = document.getElementById('list')!;
  const queueEl = document.getElementById('queue')!;
  const budgetEl = document.getElementById('budget')!;
  const netPill = document.getElementById('net')!;

  repo.issues.subscribe(async (issues) => {
    render(list, issues, repo);
    queueEl.textContent = `queue: ${(await local.pendingMutations()).length} pending`;
    const b = await reportBudget();
    if (b) budgetEl.textContent = `storage: ${(b.usage / 1024).toFixed(0)} KB used`;
  });

  document.getElementById('toggle-net')!.addEventListener('click', () => {
    remote.online = !remote.online;
    netPill.textContent = remote.online ? 'online' : 'offline';
    if (remote.online) void repo.flush(); // drain on reconnect
  });
  document.getElementById('pull')!.addEventListener('click', () => void repo.pull());
}

function render(root: HTMLElement, issues: Issue[], repo: IssuesRepository): void {
  root.innerHTML = '';
  for (const issue of [...issues].sort((a, b) => a.position.localeCompare(b.position))) {
    const row = document.createElement('div');
    row.className = 'row';

    const cycle: Record<Issue['status'], Issue['status']> = {
      todo: 'doing',
      doing: 'done',
      done: 'todo',
    };
    const btn = document.createElement('button');
    btn.textContent = issue.status;
    btn.onclick = () => void repo.updateIssue(issue.id, { status: cycle[issue.status] });

    const title = document.createElement('span');
    title.textContent = issue.title;
    title.style.flex = '1';

    row.append(btn, title);
    root.append(row);
  }
}

function seed(): Issue[] {
  const now = Date.now();
  const titles = [
    'Wire up the mutation queue',
    'Handle the rollback branch',
    'Pick a conflict strategy on purpose',
    'Add the foreground sync fallback',
  ];
  let pos: string | undefined;
  return titles.map((title, i) => {
    pos = between(pos, undefined);
    return {
      id: crypto.randomUUID(),
      title,
      status: 'todo' as const,
      assignee: null,
      position: pos!,
      updatedAt: now + i,
    };
  });
}

void main();
