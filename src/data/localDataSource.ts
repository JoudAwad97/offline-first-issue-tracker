// The Local DataSource owns the object-store access layer and is the SINGLE
// SOURCE OF TRUTH (post ch. 4). Every read the UI sees comes from here — never
// straight from the network.

import { IssuesStore } from './issuesStore';
import { MutationsQueue } from './mutationsQueue';
import type { Issue, Mutation } from '../types';

export class LocalDataSource {
  readonly issues: IssuesStore;
  readonly mutations: MutationsQueue;

  constructor(db: IDBDatabase) {
    this.issues = new IssuesStore(db);
    this.mutations = new MutationsQueue(db);
  }

  getIssues(): Promise<Issue[]> {
    return this.issues.getAll();
  }

  putIssue(issue: Issue): Promise<void> {
    return this.issues.put(issue);
  }

  /** Write a server snapshot to local. Local is observable, so this is what
   *  ultimately refreshes the UI (Backend → Local → UI). */
  applySnapshot(issues: Issue[]): Promise<void> {
    return this.issues.putMany(issues);
  }

  enqueueMutation(m: Omit<Mutation, 'seq'>): Promise<number> {
    return this.mutations.enqueue(m);
  }

  pendingMutations(): Promise<Mutation[]> {
    return this.mutations.pending();
  }
}
