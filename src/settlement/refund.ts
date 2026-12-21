/**
 * 환불 금액 계산.
 *
 * 호출 경로: POST /api/refunds → RefundService.partial() → calcRefundAmount()
 * 금액 단위는 원(KRW), 정수.
 * 할인은 주문 단위(Order.discountTotal)로만 저장된다.
 */

import type { Order, RefundLine } from "./types";

/**
 * 환불 금액 = 환불 라인 금액 합계 − 안분된 주문 할인
 * 안분액 = discountTotal × refundGross / gross (Math.round, 원 단위 정수)
 */
export function calcRefundAmount(order: Order, lines: RefundLine[]): number {
  const refundGross = lines.reduce((sum, l) => {
    const item = order.items.find((i) => i.sku === l.sku)!;
    return sum + item.unitPrice * l.qty;
  }, 0);
  const gross = order.items.reduce((sum, i) => sum + i.unitPrice * i.qty, 0);
  if (gross === 0) return 0;
  // 전액환불은 반올림 없이 할인 전체를 차감 (결제금액과 일치)
  const share =
    refundGross === gross
      ? order.discountTotal
      : Math.round((order.discountTotal * refundGross) / gross);
  return refundGross - share;
}
