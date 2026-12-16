/**
 * 환불 금액 계산.
 *
 * 호출 경로: POST /api/refunds → RefundService.partial() → calcRefundAmount()
 * 금액 단위는 원(KRW), 정수.
 * 할인은 주문 단위(Order.discountTotal)로만 저장된다.
 */

import type { Order, RefundLine } from "./types";

/**
 * 환불 금액 = 환불 라인 금액 합계 − 주문 할인 × (환불 라인 합계 / 주문 전체 라인 합계)
 * 반올림은 합계에 한 번(Math.round). 전체 라인 합계가 0이면 안분 0.
 */
export function calcRefundAmount(order: Order, lines: RefundLine[]): number {
  const refundGross = lines.reduce((sum, l) => {
    const item = order.items.find((i) => i.sku === l.sku)!;
    return sum + item.unitPrice * l.qty;
  }, 0);
  const orderGross = order.items.reduce((sum, i) => sum + i.unitPrice * i.qty, 0);
  const allocated =
    orderGross === 0 ? 0 : (order.discountTotal * refundGross) / orderGross;
  return Math.round(refundGross - allocated);
}
