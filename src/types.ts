// Domain types shared across the layers.
//
// These are the browser translation of the post's companion data model. The
// `mutations` log is the general-operation-log version of ByteByteGo's
// `UserInteraction` table — same skeleton, re-expressed so it can be *replayed*.

export type IssueStatus = 'todo' | 'doing' | 'done';

export interface Issue {
  /** Client-generated (uuid/ulid) so an issue created OFFLINE has a stable
   *  identity immediately — you never wait for the server to mint an id. */
  id: string;
  title: string;
  status: IssueStatus;
  assignee: string | null;
  /** Fractional index for ordering (see the post's ch. 8 / Figma section).
   *  Insert between two rows by averaging their positions. */
  position: string;
  /** Epoch ms of the last LOCAL mutation. */
  updatedAt: number;
  /** Server revision/version token, set on reconcile. */
  rev?: string;
}

export type MutationOp = 'create' | 'update' | 'delete' | 'reorder';
export type MutationStatus = 'pending' | 'failed' | 'canceled';

export interface Mutation {
  /** autoIncrement key — THIS is what preserves the order operations happened. */
  seq: number;
  entity: 'issue' | 'order';
  entityId: string;
  op: MutationOp;
  /** The change as a replayable operation, NOT a snapshot of the whole row. */
  payload: Record<string, unknown>;
  status: MutationStatus;
  createdAt: number;
  /** Last sync attempt. */
  updatedAt: number;
  failureCount: number;
}
