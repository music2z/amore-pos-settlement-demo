export interface SetlRecord {
  storeId: string;
  businessDate: string;
  netSales: number;
}

export interface ReconcileResult {
  storeId: string;
  businessDate: string;
  posNetSales: number;
  setlNetSales: number;
  /** SETL − POS. 음수면 POS 가 더 많이 잡힘 */
  diff: number;
  matched: boolean;
}

export interface TxMismatch {
  txId: string;
  pos: number;
  setl: number;
  diff: number;
}

/** POS 마감 순매출과 본사 정산(SETL) 순매출 대사. */
export function reconcile(
  pos: { storeId: string; businessDate: string; netSales: number },
  setl: SetlRecord,
  tolerance = 0,
): ReconcileResult {
  if (pos.storeId !== setl.storeId || pos.businessDate !== setl.businessDate) {
    throw new Error(`대사 대상 불일치: ${pos.storeId}/${pos.businessDate} vs ${setl.storeId}/${setl.businessDate}`);
  }
  const diff = setl.netSales - pos.netSales;
  return {
    storeId: pos.storeId,
    businessDate: pos.businessDate,
    posNetSales: pos.netSales,
    setlNetSales: setl.netSales,
    diff,
    matched: Math.abs(diff) <= tolerance,
  };
}

/** 거래별 금액을 비교해 어긋난 거래만 돌려준다. 한쪽에만 있는 거래는 0원으로 본다. */
export function findMismatchedTx(pos: Record<string, number>, setl: Record<string, number>): TxMismatch[] {
  const ids = [...new Set([...Object.keys(pos), ...Object.keys(setl)])].sort();
  return ids
    .map((txId) => ({ txId, pos: pos[txId] ?? 0, setl: setl[txId] ?? 0 }))
    .map((r) => ({ ...r, diff: r.setl - r.pos }))
    .filter((r) => r.diff !== 0);
}
