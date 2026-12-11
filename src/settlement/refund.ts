/**
 * 환불 금액 계산.
 *
 * 호출 경로: POST /api/refunds → RefundService.partial() → calcRefundAmount()
 * 금액 단위는 원(KRW), 정수.
 * 할인은 주문 단위(Order.discountTotal)로만 저장된다.
 */

import type { Order, RefundLine } from "./types";

/**
 * 환불 금액 = 환불 라인 금액 합계 − 환불 할인 (정산 기준서 4.2).
 * 1) discountTotal 을 주문 전체 라인 금액(unitPrice*qty) 비율로 라인별 안분, 원 단위 ROUND_HALF_UP(정수 연산).
 * 2) 끝전(안분 합 − discountTotal)은 금액이 가장 큰 라인(동률이면 먼저 나온 라인)에 가감.
 * 3) 환불 할인 = 환불 라인별 (라인 할인 × 환불수량 / 라인수량) ROUND_HALF_UP 의 합.
 *    전액환불이면 합이 discountTotal 과 같아 paidTotal 과 일치한다.
 */
export function calcRefundAmount(order: Order, lines: RefundLine[]): number {
  const refundGross = lines.reduce((sum, l) => {
    const item = order.items.find((i) => i.sku === l.sku)!;
    return sum + item.unitPrice * l.qty;
  }, 0);

  const d = order.discountTotal;
  const orderGross = order.items.reduce((sum, i) => sum + i.unitPrice * i.qty, 0);
  if (orderGross === 0 || d === 0) return refundGross;

  const grosses = order.items.map((i) => i.unitPrice * i.qty);
  const lineDisc = grosses.map((g) =>
    Math.floor((2 * d * g + orderGross) / (2 * orderGross)),
  );

  // 끝전 보정: 금액이 가장 큰 라인(동률이면 먼저 나온 라인)
  let maxIdx = 0;
  for (let k = 1; k < grosses.length; k++) {
    if (grosses[k] > grosses[maxIdx]) maxIdx = k;
  }
  lineDisc[maxIdx] += d - lineDisc.reduce((s, v) => s + v, 0);

  const refundDiscount = lines.reduce((sum, l) => {
    const idx = order.items.findIndex((i) => i.sku === l.sku);
    const lineQty = order.items[idx].qty;
    return sum + Math.floor((2 * lineDisc[idx] * l.qty + lineQty) / (2 * lineQty));
  }, 0);

  return refundGross - refundDiscount;
}
