import test from "node:test";
import assert from "node:assert/strict";
import { summarizeRentals } from "./customerSummary.js";
test("dashboard excludes ended contracts and limits upcoming expiry to next seven days", () => {
 const now = Date.parse("2026-12-06T00:00:00Z");
 const rows = [
 {status:"active",endDate:"2026-12-10"},
 {status:"active",endDate:"2027-01-01"},
 {status:"ended",endDate:"2026-12-08"},
 {status:"terminated",endDate:"2026-12-08"},
 {status:"overdue",endDate:"2026-12-01"},
 {status:"pending_payment",endDate:"2026-12-08"},
 ];
 const result=summarizeRentals(rows,now);
 assert.equal(result.current.length,3);
 assert.equal(result.expiring.length,1);
 assert.deepEqual(summarizeRentals([],now),{current:[],expiring:[]});
});
