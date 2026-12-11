import { calcRefundAmount } from "./refund";
import type { Order, RefundLine } from "./types";

export interface RefundResult {
  orderId: string;
  refundType: "FULL" | "PARTIAL";
  amount: number;
}

/** 환불 API(POST /api/refunds)가 부르는 서비스. 승인 취소·VAN 연동은 데모라 생략. */
export class RefundService {
  full(order: Order): RefundResult {
    return { orderId: order.orderId, refundType: "FULL", amount: order.paidTotal };
  }

  partial(order: Order, lines: RefundLine[]): RefundResult {
    for (const l of lines) {
      const item = order.items.find((i) => i.sku === l.sku);
      if (!item) throw new Error(`주문에 없는 SKU: ${l.sku}`);
      if (l.qty <= 0 || l.qty > item.qty) throw new Error(`환불 수량 오류: ${l.sku} ${l.qty}`);
    }
    return { orderId: order.orderId, refundType: "PARTIAL", amount: calcRefundAmount(order, lines) };
  }
}
