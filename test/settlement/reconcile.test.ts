import { describe, expect, it } from "vitest";
import { findMismatchedTx, reconcile } from "../../src/settlement/reconcile";

const pos = (netSales: number) => ({ storeId: "ST-1042", businessDate: "2026-11-28", netSales });
const setl = (netSales: number) => ({ storeId: "ST-1042", businessDate: "2026-11-28", netSales });

describe("reconcile", () => {
  it("금액이 같으면 일치", () => {
    const r = reconcile(pos(4812300), setl(4812300));
    expect(r.matched).toBe(true);
    expect(r.diff).toBe(0);
  });

  it("POS 환불 과다면 diff 가 양수 (SETL − POS)", () => {
    const r = reconcile(pos(4809100), setl(4812300));
    expect(r.matched).toBe(false);
    expect(r.diff).toBe(3200);
  });

  it("허용 오차 안이면 일치로 본다", () => {
    expect(reconcile(pos(10000), setl(10001), 1).matched).toBe(true);
  });

  it("매장이나 영업일이 다르면 오류", () => {
    expect(() => reconcile(pos(1), { ...setl(1), storeId: "ST-2001" })).toThrow(/대사 대상/);
  });

  it("거래별로 어긋난 건만 찾는다", () => {
    const m = findMismatchedTx(
      { "R20261128-1042-0087": 24000, "R20261128-1042-0112": 5000, "R20261128-1042-0153": 3000, "R-OK": 1000 },
      { "R20261128-1042-0087": 21600, "R20261128-1042-0112": 4500, "R20261128-1042-0153": 2700, "R-OK": 1000 },
    );
    expect(m.map((x) => x.txId)).toEqual(["R20261128-1042-0087", "R20261128-1042-0112", "R20261128-1042-0153"]);
    expect(m.reduce((s, x) => s + x.diff, 0)).toBe(-3200);
  });

  it("한쪽에만 있는 거래는 0원으로 비교", () => {
    expect(findMismatchedTx({ A: 500 }, {})).toEqual([{ txId: "A", pos: 500, setl: 0, diff: -500 }]);
  });
});
