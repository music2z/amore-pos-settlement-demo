import type { PayMethod } from "./types";

/** VAN 건당 수수료(원). 승인·취소 모두 건별 부과. 가상의 요율표. */
export const VAN_FEE_TABLE: Record<PayMethod, { approve: number; cancel: number }> = {
  CARD: { approve: 110, cancel: 110 },
  EASY_PAY: { approve: 90, cancel: 90 },
  CASH_RECEIPT: { approve: 30, cancel: 30 },
  CASH: { approve: 0, cancel: 0 },
};

export interface VanTx {
  payMethod: PayMethod;
  kind: "APPROVE" | "CANCEL";
}

export function calcVanFee(tx: VanTx): number {
  const row = VAN_FEE_TABLE[tx.payMethod];
  if (!row) throw new Error(`알 수 없는 결제수단: ${tx.payMethod}`);
  return tx.kind === "APPROVE" ? row.approve : row.cancel;
}

export function sumVanFees(txs: VanTx[]): number {
  return txs.reduce((s, t) => s + calcVanFee(t), 0);
}
