import { grossOf } from "./order";
import type { Order, PayMethod } from "./types";
import { sumVanFees, type VanTx } from "./van-fee";

export type PosTx =
  | { kind: "SALE"; txId: string; order: Order }
  | {
      kind: "REFUND";
      txId: string;
      orderId: string;
      storeId: string;
      businessDate: string;
      refundType: "FULL" | "PARTIAL";
      amount: number;
      payMethod: PayMethod;
    };

export interface DailyClose {
  storeId: string;
  businessDate: string;
  saleCount: number;
  refundCount: number;
  grossSales: number;
  discountTotal: number;
  refundTotal: number;
  /** 순매출 = 정가 매출 − 할인 − 환불 */
  netSales: number;
  byPayMethod: Record<PayMethod, number>;
  vanFeeTotal: number;
}

const emptyByPay = (): Record<PayMethod, number> => ({ CARD: 0, EASY_PAY: 0, CASH: 0, CASH_RECEIPT: 0 });

function storeOf(tx: PosTx): string {
  return tx.kind === "SALE" ? tx.order.storeId : tx.storeId;
}
function dateOf(tx: PosTx): string {
  return tx.kind === "SALE" ? tx.order.businessDate : tx.businessDate;
}

/** 매장·영업일 단위 마감 집계. 다른 매장·다른 날 거래는 무시한다. */
export function closeDay(storeId: string, businessDate: string, txs: PosTx[]): DailyClose {
  const result: DailyClose = {
    storeId,
    businessDate,
    saleCount: 0,
    refundCount: 0,
    grossSales: 0,
    discountTotal: 0,
    refundTotal: 0,
    netSales: 0,
    byPayMethod: emptyByPay(),
    vanFeeTotal: 0,
  };
  const seen = new Set<string>();
  const van: VanTx[] = [];

  for (const tx of txs) {
    if (storeOf(tx) !== storeId || dateOf(tx) !== businessDate) continue;
    if (seen.has(tx.txId)) throw new Error(`중복 거래: ${tx.txId}`);
    seen.add(tx.txId);

    if (tx.kind === "SALE") {
      result.saleCount += 1;
      result.grossSales += grossOf(tx.order.items);
      result.discountTotal += tx.order.discountTotal;
      result.byPayMethod[tx.order.payMethod] += tx.order.paidTotal;
      van.push({ payMethod: tx.order.payMethod, kind: "APPROVE" });
    } else {
      if (tx.amount < 0) throw new Error(`환불 금액은 음수일 수 없음: ${tx.txId}`);
      result.refundCount += 1;
      result.refundTotal += tx.amount;
      result.byPayMethod[tx.payMethod] -= tx.amount;
      van.push({ payMethod: tx.payMethod, kind: "CANCEL" });
    }
  }

  result.netSales = result.grossSales - result.discountTotal - result.refundTotal;
  result.vanFeeTotal = sumVanFees(van);
  return result;
}
