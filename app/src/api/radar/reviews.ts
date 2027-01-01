import request from "@/utils/request";
import type { LeadRadarTaskItem } from "@/types/api/radar-admin";

export interface SnapshotBatch {
  key: string;
  visibility: "private" | "public";
  pending: number;
  reviewable: boolean;
}
export interface EvidenceRow {
  shop: string;
  name: string;
  tier: string;
  grade: string;
  intent: string;
  formal: boolean;
  promoted: boolean;
  trial: boolean;
  hold: boolean;
  reason: string;
  facts: { kind: string; value: string; url: string; basis: string }[];
}
export interface Snapshot {
  batch: string;
  can_review: boolean;
  strict: boolean | null;
  goal: string | null;
  eligible: number;
  ungraded: number;
  metrics: {
    net: number;
    recovered: number;
    peers: number;
    upgraded: number;
    trials: number;
    searches?: number;
  };
  unit_cost?: string | null;
  versions: Record<string, string> | null;
  rows: EvidenceRow[];
}
export type ReviewMode = "snapshot_replay" | "pending_review";
export const reviews = {
  list: () =>
    request<unknown, { batches: SnapshotBatch[] }>({
      url: "/radar-admin/snapshots",
      method: "get",
    }),
  detail: (key: string) =>
    request<unknown, Snapshot>({
      url: "/radar-admin/snapshots/" + encodeURIComponent(key),
      method: "get",
    }),
  submit: (task_id: string, mode: ReviewMode, source_batches: string[]) =>
    request<unknown, LeadRadarTaskItem>({
      url: "/radar-admin/reviews",
      method: "post",
      data: { task_id, mode, source_batches },
    }),
};
