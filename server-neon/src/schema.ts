// プレイヤー保存データの形。本体（Muse 環境の server/src/actions.ts）の
// playerStateSchema と完全に同じ定義。ゲームの進行そのものはクライアント
// 側で計算し、結果の状態をここに保存する。検証に失敗したデータは
// 黙って初期化せず、読み込みエラーとして返す（本体と同じ方針）。
import { z } from "zod";

export const playerStateSchema = z.object({
  money: z.number().int().min(0).max(999999999),
  stones: z.number().int().min(0).max(999999999),
  collection: z.record(z.string(), z.number().int().min(0).max(9999)),
  deck: z.object({
    summoners: z.array(z.string()).max(10),
    zone: z.array(z.string()).max(60),
  }),
  usedSummoners: z.array(z.string()).max(10).optional(),
  seenStory: z.array(z.string()).max(200).optional(),
  quests: z.record(z.string(), z.string()).optional(),
  summoners: z.array(z.string()).max(400).optional(),
  merchantStock: z.array(z.string()).max(8).optional(),
  letters: z.array(z.string()).max(100).optional(),
  letterClaimed: z.array(z.string()).max(100).optional(),
  lettersRead: z.array(z.string()).max(100).optional(),
  anomaly: z.object({ oppId: z.string(), locationId: z.string() }).nullable().optional(),
  rift: z.object({ oppId: z.string(), locationId: z.string() }).nullable().optional(),
  drop: z.object({ locationId: z.string() }).nullable().optional(),
  ruin: z.object({ locationId: z.string() }).nullable().optional(),
  encounter: z.object({ summonerId: z.string(), locationId: z.string() }).nullable().optional(),
  wild: z.object({ summonerId: z.string(), locationId: z.string() }).nullable().optional(),
  tourney: z.object({ locationId: z.string(), wins: z.number().int().min(0).max(3) }).nullable().optional(),
  streak: z.object({ locationId: z.string(), wins: z.number().int().min(0).max(99) }).nullable().optional(),
  rareShop: z.object({ locationId: z.string(), stock: z.array(z.string()).max(6) }).nullable().optional(),
  pendingPicks: z.number().int().min(0).max(999).optional(),
  pickChoices: z.array(z.string()).max(3).nullable().optional(),
  titles: z.array(z.string()).max(50).optional(),
  auction: z.object({ cardId: z.string(), price: z.number().int().min(0).max(999999), locationId: z.string() }).nullable().optional(),
  starwish: z.object({ locationId: z.string() }).nullable().optional(),
  duel: z.object({ oppId: z.string(), locationId: z.string() }).nullable().optional(),
  lastRiftOpp: z.string().max(60).optional(),
  lastDuelOpp: z.string().max(60).optional(),
  lastAnomalyOpp: z.string().max(60).optional(),
  blessing: z.number().int().min(0).max(50).optional(),
  storyVer: z.number().int().min(0).max(999).optional(),
  updatedAt: z.number().int().min(0).optional(),
  logs: z.array(z.record(z.string(), z.unknown())).max(30).optional(),
  battle: z.record(z.string(), z.unknown()).nullable().optional(),
  cleared: z.array(z.string()).max(100),
});

export type PlayerState = z.infer<typeof playerStateSchema>;
