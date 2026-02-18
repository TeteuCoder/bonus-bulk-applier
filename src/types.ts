export type BonusRow = {
  hash: string;
  identifier: string;
};

export type ApplyResult = BonusRow & {
  ok: boolean;
  status: number;
  message: string;
};
