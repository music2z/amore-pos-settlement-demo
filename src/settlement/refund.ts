/**
 * 환불 금액 계산.
 *
 * 호출 경로: POST /api/refunds → RefundService.partial() → calcRefundAmount()
 * 금액 단위는 원(KRW), 정수.
 * 할인은 주문 단위(Order.discountTotal)로만 저장된다.
 */

import type { Order, RefundLine } from "./types";

/**
 * 환불 금액 = 환불 라인 금액 합 − 주문 할인 안분액
 * 안분 = discountTotal × (환불 라인 금액 / 주문 전체 라인 금액), 원 단위 반올림.
 */
export function calcRefundAmount(order: Order, lines: RefundLine[]): number {
  const refundGross = lines.reduce((sum, l) => {
    const item = order.items.find((i) => i.sku === l.sku)!;
    return sum + item.unitPrice * l.qty;
  }, 0);

  const orderGross = order.items.reduce((s, i) => s + i.unitPrice * i.qty, 0);
  if (!order.discountTotal || orderGross <= 0) return refundGross;

  const discountShare = Math.round((order.discountTotal * refundGross) / orderGross);
  return refundGross - discountShare;
}
