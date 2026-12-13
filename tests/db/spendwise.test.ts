import { describe, it, expect, beforeAll, beforeEach, afterAll } from "vitest";
import { Pool, type PoolClient } from "pg";
import { randomUUID } from "node:crypto";
import { CURRENCIES } from "../../src/lib/currencies";

const DATABASE_URL =
  process.env.DATABASE_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const pool = new Pool({ connectionString: DATABASE_URL, max: 20 });

/** Runs fn as an authenticated user inside ONE transaction, like a single RPC call. */
async function asUser<T>(uid: string, fn: (c: PoolClient) => Promise<T>): Promise<T> {
  const c = await pool.connect();
  try {
    await c.query("begin");
    await c.query("set local role authenticated");
    await c.query(
      "select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true)",
      [uid, JSON.stringify({ sub: uid, role: "authenticated" })]
    );
    const r = await fn(c);
    await c.query("commit");
    return r;
  } catch (e) {
    await c.query("rollback");
    throw e;
  } finally {
    c.release();
  }
}
const asAnon = async <T,>(fn: (c: PoolClient) => Promise<T>) => {
  const c = await pool.connect();
  try {
    await c.query("begin");
    await c.query("set local role anon");
    const r = await fn(c);
    await c.query("commit");
    return r;
  } catch (e) {
    await c.query("rollback");
    throw e;
  } finally {
    c.release();
  }
};

const newUser = async () => {
  const id = randomUUID();
  await pool.query("insert into auth.users (id, email) values ($1, $2)", [id, `${id}@test.local`]);
  return id;
};

const api = {
  account: (u: string, name: string, type = "bank", cur = "MAD", opening = 0, od = false) =>
    asUser(u, async (c) =>
      (await c.query("select public.create_account($1,$2::account_type,$3,$4::bigint,$5) id", [name, type, cur, opening, od])).rows[0].id as string),
  income: (u: string, acc: string, amt: number, extra: { cat?: string; key?: string } = {}) =>
    asUser(u, async (c) =>
      (await c.query("select public.record_income(p_account_id=>$1::uuid, p_amount=>$2::bigint, p_category_id=>$3::uuid, p_counterparty=>'Employer', p_key=>$4) id", [acc, amt, extra.cat ?? null, extra.key ?? null])).rows[0].id as string),
  expense: (u: string, acc: string, amt: number, extra: { cat?: string; key?: string } = {}) =>
    asUser(u, async (c) =>
      (await c.query("select public.record_expense(p_account_id=>$1::uuid, p_amount=>$2::bigint, p_category_id=>$3::uuid, p_counterparty=>'Shop', p_payment_method=>'card', p_key=>$4) id", [acc, amt, extra.cat ?? null, extra.key ?? null])).rows[0].id as string),
  transfer: (u: string, from: string, to: string, amt: number, extra: { goal?: string; key?: string } = {}) =>
    asUser(u, async (c) =>
      (await c.query("select public.record_transfer(p_from_account=>$1::uuid, p_to_account=>$2::uuid, p_amount=>$3::bigint, p_goal_id=>$4::uuid, p_key=>$5) id", [from, to, amt, extra.goal ?? null, extra.key ?? null])).rows[0].id as string),
  reverse: (u: string, tx: string, key?: string) =>
    asUser(u, async (c) =>
      (await c.query("select public.reverse_transaction($1::uuid, 'test', $2) id", [tx, key ?? null])).rows[0].id as string),
  balance: (u: string, acc: string) =>
    asUser(u, async (c) => Number((await c.query("select current_balance b from accounts where id=$1", [acc])).rows[0].b)),
  count: (u: string, sql: string, params: unknown[] = []) =>
    asUser(u, async (c) => Number((await c.query(sql, params)).rows[0].n)),
  reconcileOk: (u: string) =>
    asUser(u, async (c) => (await c.query("select * from public.reconcile_accounts()")).rows.every((r) => r.ok)),
  category: async (kind: string, name: string) =>
    (await pool.query("select id from categories where user_id is null and kind=$1::category_kind and name=$2", [kind, name])).rows[0].id as string,
};

let A: string, B: string;
beforeAll(async () => {
  A = await newUser();
  B = await newUser();
});
afterAll(async () => {
  await pool.end();
});

describe("income and expenses", () => {
  it("creates an account with the opening balance", async () => {
    const acc = await api.account(A, "Main", "bank", "MAD", 10_000);
    expect(await api.balance(A, acc)).toBe(10_000);
  });
  it("income increases the balance; expense deducts it; ledger reconciles", async () => {
    const acc = await api.account(A, "Wallet", "cash", "MAD", 0);
    await api.income(A, acc, 50_000, { cat: await api.category("income", "Salary") });
    await api.expense(A, acc, 12_345, { cat: await api.category("expense", "Groceries") });
    expect(await api.balance(A, acc)).toBe(37_655);
    expect(await api.reconcileOk(A)).toBe(true);
  });
  it("rejects zero and negative amounts", async () => {
    const acc = await api.account(A, "Neg", "cash", "MAD", 1000);
    for (const bad of [0, -5]) {
      await expect(api.income(A, acc, bad)).rejects.toThrow(/invalid_amount/);
      await expect(api.expense(A, acc, bad)).rejects.toThrow(/invalid_amount/);
      await expect(api.transfer(A, acc, acc, bad)).rejects.toThrow(/invalid_amount/);
    }
  });
  it("blocks overspending by default, allows it on overdraft accounts", async () => {
    const acc = await api.account(A, "Tight", "cash", "MAD", 1000);
    await expect(api.expense(A, acc, 1001)).rejects.toThrow(/insufficient_funds/);
    expect(await api.balance(A, acc)).toBe(1000);
    const od = await api.account(A, "Overdraft", "bank", "MAD", 1000, true);
    await api.expense(A, od, 1500);
    expect(await api.balance(A, od)).toBe(-500);
  });
  it("rejects a category of the wrong kind", async () => {
    const acc = await api.account(A, "Cat", "cash", "MAD", 1000);
    await expect(api.expense(A, acc, 100, { cat: await api.category("income", "Salary") })).rejects.toThrow(/invalid_category/);
  });
  it("has no floating point drift (0.1 + 0.2 style sums)", async () => {
    const acc = await api.account(A, "Float", "cash", "USD", 0);
    for (let i = 0; i < 10; i++) await api.income(A, acc, 10); // ten times 0.10
    expect(await api.balance(A, acc)).toBe(100);
  });
});

describe("transfers and savings", () => {
  it("moves money atomically and does not count as income or expense", async () => {
    const from = await api.account(A, "T-from", "bank", "MAD", 10_000);
    const to = await api.account(A, "T-to", "savings", "MAD", 0);
    await api.transfer(A, from, to, 4_000);
    expect(await api.balance(A, from)).toBe(6_000);
    expect(await api.balance(A, to)).toBe(4_000);
    const n = await api.count(A, "select count(*) n from transactions where account_id in ($1,$2) and type in ('income','expense')", [from, to]);
    expect(n).toBe(0);
    expect(await api.reconcileOk(A)).toBe(true);
  });
  it("rolls back fully when funds are insufficient", async () => {
    const from = await api.account(A, "R-from", "bank", "MAD", 100);
    const to = await api.account(A, "R-to", "bank", "MAD", 0);
    await expect(api.transfer(A, from, to, 101)).rejects.toThrow(/insufficient_funds/);
    expect(await api.balance(A, from)).toBe(100);
    expect(await api.balance(A, to)).toBe(0);
  });
  it("refuses a cross-currency transfer when no exchange rate is stored", async () => {
    const mad = await api.account(A, "C-mad", "bank", "MAD", 1000);
    const usd = await api.account(A, "C-usd", "bank", "USD", 0);
    await pool.query("delete from fx_rates"); // no stored exchange rate, so the conversion cannot be priced
    await expect(api.transfer(A, mad, usd, 100)).rejects.toThrow(/rate_unavailable/);
  });
  it("savings goal progress follows transfers, not income; reversal removes progress", async () => {
    const bank = await api.account(A, "G-bank", "bank", "MAD", 0);
    const sav = await api.account(A, "G-sav", "savings", "MAD", 0);
    await api.income(A, bank, 100_000);
    const goal = await asUser(A, async (c) => (await c.query(
      "insert into savings_goals (user_id,name,target_amount,currency,account_id) values ($1,'Trip',50000,'MAD',$2) returning id", [A, sav])).rows[0].id);
    await api.income(A, sav, 9_999); // income straight into savings is NOT progress
    const tid = await api.transfer(A, bank, sav, 20_000, { goal });
    const prog = async () => asUser(A, async (c) => Number((await c.query("select saved_amount s from goal_progress where goal_id=$1", [goal])).rows[0].s));
    expect(await prog()).toBe(20_000);
    const inLeg = (await pool.query("select id from transactions where transfer_id=$1 and type='transfer_in'", [tid])).rows[0].id;
    await api.reverse(A, inLeg);
    expect(await prog()).toBe(0);
  });
  it("goal contributions require a savings account", async () => {
    const bank = await api.account(A, "GR-bank", "bank", "MAD", 1000);
    const other = await api.account(A, "GR-other", "bank", "MAD", 0);
    const goal = await asUser(A, async (c) => (await c.query(
      "insert into savings_goals (user_id,name,target_amount,currency) values ($1,'X',5000,'MAD') returning id", [A])).rows[0].id);
    await expect(api.transfer(A, bank, other, 100, { goal })).rejects.toThrow(/goal_requires_savings_account/);
  });
});

describe("reversals and audit trail", () => {
  it("reversing income restores the balance and cannot be repeated", async () => {
    const acc = await api.account(A, "Rev1", "bank", "MAD", 0);
    const tx = await api.income(A, acc, 5_000);
    await api.reverse(A, tx);
    expect(await api.balance(A, acc)).toBe(0);
    await expect(api.reverse(A, tx)).rejects.toThrow(/already_reversed/);
    expect(await api.reconcileOk(A)).toBe(true);
  });
  it("reversing a transfer undoes both legs; fails atomically if funds are gone", async () => {
    const a = await api.account(A, "Rev-a", "bank", "MAD", 1_000);
    const b = await api.account(A, "Rev-b", "bank", "MAD", 0);
    const tid = await api.transfer(A, a, b, 1_000);
    const out = (await pool.query("select id from transactions where transfer_id=$1 and type='transfer_out'", [tid])).rows[0].id;
    await api.expense(A, b, 400); // some of the money is already spent
    await expect(api.reverse(A, out)).rejects.toThrow(/insufficient_funds/);
    expect(await api.balance(A, a)).toBe(0);
    expect(await api.balance(A, b)).toBe(600);
    await api.income(A, b, 400);
    await api.reverse(A, out);
    expect(await api.balance(A, a)).toBe(1_000);
    expect(await api.balance(A, b)).toBe(0);
    expect(await api.reconcileOk(A)).toBe(true);
  });
  it("writes audit entries and keeps them append-only", async () => {
    const acc = await api.account(A, "Aud", "bank", "MAD", 1000);
    const tx = await api.expense(A, acc, 100);
    await asUser(A, (c) => c.query("select public.update_transaction_details($1::uuid,'Edited','note',null)", [tx]));
    await api.reverse(A, tx);
    const actions = await asUser(A, async (c) => (await c.query("select action from audit_logs where entity_id=$1 order by created_at", [tx])).rows.map((r) => r.action));
    expect(actions).toEqual(expect.arrayContaining(["transaction.expense", "transaction.edit", "transaction.reverse"]));
    await expect(pool.query("delete from audit_logs where entity_id=$1", [tx])).rejects.toThrow(/audit_immutable/);
    await expect(pool.query("update audit_logs set action='x' where entity_id=$1", [tx])).rejects.toThrow(/audit_immutable/);
  });
  it("ledger rows cannot be deleted or have amounts changed, even by a superuser", async () => {
    const acc = await api.account(A, "Imm", "bank", "MAD", 1000);
    const tx = await api.expense(A, acc, 100);
    await expect(pool.query("delete from transactions where id=$1", [tx])).rejects.toThrow(/ledger_immutable/);
    await expect(pool.query("update transactions set amount=1 where id=$1", [tx])).rejects.toThrow(/ledger_immutable/);
  });
});

describe("duplicate submissions", () => {
  it("the same idempotency key posts once", async () => {
    const acc = await api.account(A, "Idem", "bank", "MAD", 0);
    const key = randomUUID();
    const [x, y] = [await api.income(A, acc, 700, { key }), await api.income(A, acc, 700, { key })];
    expect(x).toBe(y);
    expect(await api.balance(A, acc)).toBe(700);
  });
  it("reusing a key with different data is rejected", async () => {
    const acc = await api.account(A, "Idem2", "bank", "MAD", 0);
    const key = randomUUID();
    await api.income(A, acc, 700, { key });
    await expect(api.income(A, acc, 800, { key })).rejects.toThrow(/idempotency_key_reused/);
  });
  it("10 simultaneous submissions with one key post exactly once", async () => {
    const acc = await api.account(A, "Idem3", "bank", "MAD", 0);
    const key = randomUUID();
    const ids = await Promise.all(Array.from({ length: 10 }, () => api.income(A, acc, 100, { key })));
    expect(new Set(ids).size).toBe(1);
    expect(await api.balance(A, acc)).toBe(100);
  });
});

describe("concurrency", () => {
  it("parallel expenses can never overspend: 10 x 30 against 100 allows exactly 3", async () => {
    const acc = await api.account(A, "Race", "bank", "MAD", 100);
    const res = await Promise.allSettled(Array.from({ length: 10 }, () => api.expense(A, acc, 30)));
    expect(res.filter((r) => r.status === "fulfilled").length).toBe(3);
    expect(await api.balance(A, acc)).toBe(10);
    expect(await api.reconcileOk(A)).toBe(true);
  });
  it("opposite transfers in parallel do not deadlock and keep the total constant", async () => {
    const a = await api.account(A, "Dl-a", "bank", "MAD", 10_000);
    const b = await api.account(A, "Dl-b", "bank", "MAD", 10_000);
    const jobs = Array.from({ length: 30 }, (_, i) => (i % 2 ? api.transfer(A, a, b, 50) : api.transfer(A, b, a, 70)));
    const res = await Promise.allSettled(jobs);
    expect(res.every((r) => r.status === "fulfilled")).toBe(true);
    expect((await api.balance(A, a)) + (await api.balance(A, b))).toBe(20_000);
    expect(await api.reconcileOk(A)).toBe(true);
  });
  it("two simultaneous reversals of the same transaction succeed only once", async () => {
    const acc = await api.account(A, "RevRace", "bank", "MAD", 0);
    const tx = await api.income(A, acc, 1_000);
    const res = await Promise.allSettled([api.reverse(A, tx), api.reverse(A, tx), api.reverse(A, tx)]);
    expect(res.filter((r) => r.status === "fulfilled").length).toBe(1);
    expect(await api.balance(A, acc)).toBe(0);
  });
});

describe("budgets", () => {
  it("tracks spending per category and excludes transfers and reversed expenses", async () => {
    const A = await newUser(); // fresh user so other tests' spending does not leak in
    const acc = await api.account(A, "Bud", "bank", "MAD", 100_000);
    const sav = await api.account(A, "Bud-sav", "savings", "MAD", 0);
    const groceries = await api.category("expense", "Groceries");
    const shopping = await api.category("expense", "Shopping");
    await asUser(A, (c) => c.query("insert into budgets (user_id,category_id,month,currency,limit_amount) values ($1,$2,date_trunc('month',current_date)::date,'MAD',20000)", [A, groceries]));
    await api.expense(A, acc, 7_000, { cat: groceries });
    const gone = await api.expense(A, acc, 3_000, { cat: groceries });
    await api.expense(A, acc, 9_999, { cat: shopping });
    await api.transfer(A, acc, sav, 5_000);
    await api.reverse(A, gone);
    const spent = await asUser(A, async (c) => Number((await c.query(
      "select coalesce(sum(amount),0) n from transactions where user_id=$1 and category_id=$2 and type='expense' and status='posted' and date_trunc('month',occurred_on)=date_trunc('month',current_date)", [A, groceries])).rows[0].n));
    expect(spent).toBe(7_000);
  });
  it("only one budget per category per month", async () => {
    const cat = await api.category("expense", "Transport");
    const ins = () => asUser(A, (c) => c.query("insert into budgets (user_id,category_id,month,currency,limit_amount) values ($1,$2,'2030-01-01','MAD',100)", [A, cat]));
    await ins();
    await expect(ins()).rejects.toThrow(/duplicate key/);
  });
});

describe("RLS isolation: User A vs User B", () => {
  let accA: string, txA: string, budA: string, goalA: string, customCatA: string;
  beforeAll(async () => {
    accA = await api.account(A, "Private", "bank", "MAD", 5_000);
    txA = await api.expense(A, accA, 100);
    customCatA = await asUser(A, async (c) => (await c.query("insert into categories (user_id,name,kind) values ($1,'Secret Cat','expense') returning id", [A])).rows[0].id);
    budA = await asUser(A, async (c) => (await c.query("insert into budgets (user_id,category_id,month,currency,limit_amount) values ($1,$2,'2031-01-01','MAD',100) returning id", [A, customCatA])).rows[0].id);
    goalA = await asUser(A, async (c) => (await c.query("insert into savings_goals (user_id,name,target_amount,currency) values ($1,'G',100,'MAD') returning id", [A])).rows[0].id);
  });
  it("B cannot read any of A's rows", async () => {
    for (const t of ["accounts", "transactions", "budgets", "savings_goals", "goal_contributions", "audit_logs"]) {
      expect(await api.count(B, `select count(*) n from ${t}`), t).toBe(0);
    }
    expect(await api.count(B, "select count(*) n from categories where id=$1", [customCatA])).toBe(0);
    expect(await api.count(B, "select count(*) n from goal_progress where goal_id=$1", [goalA])).toBe(0);
  });
  it("B cannot modify or delete A's rows", async () => {
    const touched = await asUser(B, async (c) => {
      const r1 = await c.query("update budgets set limit_amount=1 where id=$1", [budA]);
      const r2 = await c.query("delete from budgets where id=$1", [budA]);
      const r3 = await c.query("update savings_goals set name='hacked' where id=$1", [goalA]);
      const r4 = await c.query("delete from savings_goals where id=$1", [goalA]);
      const r5 = await c.query("update categories set name='hacked' where id=$1", [customCatA]);
      return [r1.rowCount, r2.rowCount, r3.rowCount, r4.rowCount, r5.rowCount];
    });
    expect(touched).toEqual([0, 0, 0, 0, 0]);
    expect(await api.count(A, "select count(*) n from budgets where id=$1 and limit_amount=100", [budA])).toBe(1);
  });
  it("B cannot spend from, transfer from, or reverse A's records", async () => {
    const accB = await api.account(B, "B-main", "bank", "MAD", 1_000);
    await expect(api.expense(B, accA, 10)).rejects.toThrow(/account_not_found/);
    await expect(api.income(B, accA, 10)).rejects.toThrow(/account_not_found/);
    await expect(api.transfer(B, accA, accB, 10)).rejects.toThrow(/account_not_found/);
    await expect(api.transfer(B, accB, accA, 10)).rejects.toThrow(/account_not_found/);
    await expect(api.reverse(B, txA)).rejects.toThrow(/transaction_not_found/);
    expect(await api.balance(A, accA)).toBe(4_900);
  });
  it("B cannot attach A's category or goal to B's own data", async () => {
    const accB = await api.account(B, "B-two", "bank", "MAD", 1_000);
    await expect(api.expense(B, accB, 10, { cat: customCatA })).rejects.toThrow(/invalid_category/);
    await expect(asUser(B, (c) => c.query("insert into budgets (user_id,category_id,month,currency,limit_amount) values ($1,$2,'2032-01-01','MAD',5)", [B, customCatA]))).rejects.toThrow(/row-level security/);
    const savB = await api.account(B, "B-sav", "savings", "MAD", 0);
    await expect(api.transfer(B, accB, savB, 10, { goal: goalA })).rejects.toThrow(/goal_not_found/);
  });
  it("users cannot write money tables directly, not even their own", async () => {
    await expect(asUser(A, (c) => c.query("update accounts set current_balance = 999999999 where id=$1", [accA]))).rejects.toThrow(/permission denied/);
    await expect(asUser(A, (c) => c.query("insert into transactions (user_id,account_id,type,direction,amount,currency,description) values ($1,$2,'income','credit',100,'MAD','x')", [A, accA]))).rejects.toThrow(/permission denied/);
    await expect(asUser(A, (c) => c.query("delete from transactions where id=$1", [txA]))).rejects.toThrow(/permission denied/);
    await expect(asUser(A, (c) => c.query("delete from audit_logs"))).rejects.toThrow(/permission denied/);
    await expect(asUser(A, (c) => c.query("insert into audit_logs (user_id,action,entity_type) values ($1,'fake','x')", [A]))).rejects.toThrow(/permission denied/);
  });
  it("B cannot link a goal to A's account", async () => {
    await expect(asUser(B, (c) => c.query("insert into savings_goals (user_id,name,target_amount,currency,account_id) values ($1,'x',100,'MAD',$2)", [B, accA]))).rejects.toThrow(/foreign key|violates/i);
  });
  it("A cannot create rows owned by B", async () => {
    await expect(asUser(A, (c) => c.query("insert into savings_goals (user_id,name,target_amount,currency) values ($1,'steal',1,'MAD')", [B]))).rejects.toThrow(/row-level security/);
    await expect(asUser(A, (c) => c.query("update profiles set display_name='x' where id=$1", [B]).then((r) => { if (r.rowCount) throw new Error("modified"); }))).resolves.toBeUndefined();
  });
  it("anonymous callers get nothing and cannot call the functions", async () => {
    await expect(asAnon((c) => c.query("select * from accounts"))).rejects.toThrow(/permission denied/);
    await expect(asAnon((c) => c.query("select public.create_account('x','bank','MAD',0,false)"))).rejects.toThrow(/permission denied/);
  });
  it("internal helper functions are not callable by users", async () => {
    await expect(asUser(A, (c) => c.query("select public._post_single('income',$1::uuid,100,null,null,null,null,null,null,null,null,null)", [accA]))).rejects.toThrow(/permission denied/);
    await expect(asUser(A, (c) => c.query("select public.write_audit($1::uuid,'x','y',null,null,null)", [A]))).rejects.toThrow(/permission denied/);
  });
});


describe("budget_progress function", () => {
  const monthStartSql = "date_trunc('month', current_date)::date";
  const progressFor = (u: string, month = "current_date") =>
    asUser(u, async (c) => (await c.query(`select * from public.budget_progress(${month})`)).rows);

  it("counts only posted expenses of the budget's own currency, in the month", async () => {
    const U = await newUser();
    const mad = await api.account(U, "Main", "bank", "MAD", 100_000);
    const usd = await api.account(U, "Dollars", "bank", "USD", 100_000);
    const sav = await api.account(U, "Save", "savings", "MAD", 0);
    const groceries = await api.category("expense", "Groceries");
    await asUser(U, (c) => c.query(`insert into budgets (user_id,category_id,month,currency,limit_amount) values ($1,$2,${monthStartSql},'MAD',20000)`, [U, groceries]));

    await api.expense(U, mad, 7_000, { cat: groceries });                    // counts
    const gone = await api.expense(U, mad, 3_000, { cat: groceries });       // reversed -> excluded
    await api.reverse(U, gone);
    await api.expense(U, usd, 900, { cat: groceries });                      // other currency -> excluded
    await api.transfer(U, mad, sav, 4_000);                                  // transfer -> excluded
    await api.income(U, mad, 50_000);                                        // income -> excluded
    await asUser(U, (c) => c.query(
      "select public.record_expense(p_account_id=>$1::uuid, p_amount=>5000::bigint, p_category_id=>$2::uuid, p_date=>(date_trunc('month', current_date) - interval '1 day')::date)", [mad, groceries])); // last month -> excluded

    const rows = await progressFor(U);
    expect(rows).toHaveLength(1);
    expect(rows[0].category_name).toBe("Groceries");
    expect(Number(rows[0].limit_amount)).toBe(20_000);
    expect(Number(rows[0].spent_amount)).toBe(7_000);
  });
  it("shows zero spent for a budget with no spending", async () => {
    const U = await newUser();
    const cat = await api.category("expense", "Travel");
    await asUser(U, (c) => c.query(`insert into budgets (user_id,category_id,month,currency,limit_amount) values ($1,$2,${monthStartSql},'MAD',1000)`, [U, cat]));
    const rows = await progressFor(U);
    expect(Number(rows[0].spent_amount)).toBe(0);
  });
  it("returns nothing for other months", async () => {
    const U = await newUser();
    const cat = await api.category("expense", "Health");
    await asUser(U, (c) => c.query(`insert into budgets (user_id,category_id,month,currency,limit_amount) values ($1,$2,${monthStartSql},'MAD',1000)`, [U, cat]));
    expect(await progressFor(U, "(current_date + interval '2 months')::date")).toHaveLength(0);
  });
  it("is isolated per user and closed to anonymous callers", async () => {
    const U = await newUser();
    const V = await newUser();
    const cat = await api.category("expense", "Utilities");
    await asUser(U, (c) => c.query(`insert into budgets (user_id,category_id,month,currency,limit_amount) values ($1,$2,${monthStartSql},'MAD',1000)`, [U, cat]));
    expect(await progressFor(V)).toHaveLength(0);
    await expect(asAnon((c) => c.query("select * from public.budget_progress(current_date)"))).rejects.toThrow(/permission denied/);
  });
});


describe("dashboard aggregates", () => {
  const rpc = (u: string, sql: string, params: unknown[] = []) => asUser(u, async (c) => (await c.query(sql, params)).rows);
  const inMonth = "date_trunc('month', current_date)::date";
  const spend = (u: string, acc: string, amt: number, cat: string | null, dateSql: string) =>
    asUser(u, (c) => c.query(`select public.record_expense(p_account_id=>$1::uuid, p_amount=>$2::bigint, p_category_id=>$3::uuid, p_date=>${dateSql})`, [acc, amt, cat]));
  const earn = (u: string, acc: string, amt: number, dateSql: string) =>
    asUser(u, (c) => c.query(`select public.record_income(p_account_id=>$1::uuid, p_amount=>$2::bigint, p_date=>${dateSql})`, [acc, amt]));

  it("sums income and expenses exactly, excluding transfers, reversals, other currencies and dates", async () => {
    const U = await newUser();
    const mad = await api.account(U, "Main", "bank", "MAD", 0);
    const usd = await api.account(U, "USD", "bank", "USD", 100_000);
    const sav = await api.account(U, "Save", "savings", "MAD", 0);
    const groceries = await api.category("expense", "Groceries");
    await earn(U, mad, 100_000, `${inMonth}`);
    await earn(U, mad, 25_000, `${inMonth} + 1`);
    await spend(U, mad, 7_000, groceries, `${inMonth} + 2`);
    await spend(U, mad, 1_050, null, `${inMonth} + 3`);
    const gone = await api.expense(U, mad, 9_999, { cat: groceries });
    await api.reverse(U, gone);                                  // reversed expense: excluded
    await api.transfer(U, mad, sav, 20_000);                      // transfer: excluded
    await spend(U, usd, 500, groceries, `${inMonth} + 2`);        // other currency: excluded
    await spend(U, mad, 3_333, groceries, `${inMonth} - 1`);      // last month: excluded
    const [s] = await rpc(U, `select * from public.cashflow_summary(${inMonth}, (${inMonth} + interval '1 month - 1 day')::date, 'MAD')`);
    expect(Number(s.income)).toBe(125_000);
    expect(Number(s.expense)).toBe(8_050);
    const cats = await rpc(U, `select * from public.spending_by_category(${inMonth}, (${inMonth} + interval '1 month - 1 day')::date, 'MAD')`);
    expect(cats.map((r) => [r.category_name, Number(r.total)])).toEqual([["Groceries", 7_000], ["Uncategorized", 1_050]]);
  });
  it("the series fills empty days and its totals equal the summary", async () => {
    const U = await newUser();
    const mad = await api.account(U, "Main", "bank", "MAD", 50_000);
    await earn(U, mad, 1_000, `${inMonth} + 4`);
    await spend(U, mad, 400, null, `${inMonth} + 4`);
    await spend(U, mad, 250, null, `${inMonth} + 9`);
    const from = inMonth, to = `(${inMonth} + 14)`;
    const rows = await rpc(U, `select * from public.cashflow_series(${from}, ${to}, 'MAD', 'day')`);
    expect(rows).toHaveLength(15);
    expect(rows.reduce((a, r) => a + Number(r.income), 0)).toBe(1_000);
    expect(rows.reduce((a, r) => a + Number(r.expense), 0)).toBe(650);
    const [s] = await rpc(U, `select * from public.cashflow_summary(${from}, ${to}, 'MAD')`);
    expect(Number(s.income)).toBe(1_000);
    expect(Number(s.expense)).toBe(650);
    const months = await rpc(U, `select * from public.cashflow_series(${from}, ${to}, 'MAD', 'month')`);
    expect(months.length).toBeGreaterThanOrEqual(1);
    expect(months.reduce((a, r) => a + Number(r.expense), 0)).toBe(650);
  });
  it("rejects bad buckets and silly ranges", async () => {
    const U = await newUser();
    await expect(rpc(U, "select * from public.cashflow_series(current_date, current_date, 'MAD', 'year')")).rejects.toThrow(/invalid_bucket/);
    await expect(rpc(U, "select * from public.cashflow_series(current_date, current_date - 1, 'MAD', 'day')")).rejects.toThrow(/invalid_range/);
    await expect(rpc(U, "select * from public.cashflow_series('2000-01-01', current_date, 'MAD', 'day')")).rejects.toThrow(/range_too_large/);
  });
  it("never leaks between users and is closed to anonymous callers", async () => {
    const U = await newUser();
    const V = await newUser();
    const mad = await api.account(U, "Main", "bank", "MAD", 10_000);
    await spend(U, mad, 500, null, "current_date");
    const [s] = await rpc(V, "select * from public.cashflow_summary(current_date - 30, current_date, 'MAD')");
    expect(Number(s.expense)).toBe(0);
    expect(await rpc(V, "select * from public.spending_by_category(current_date - 30, current_date, 'MAD')")).toHaveLength(0);
    await expect(asAnon((c) => c.query("select * from public.cashflow_summary(current_date, current_date, 'MAD')"))).rejects.toThrow(/permission denied/);
  });
});


describe("list_transactions (history)", () => {
  const list = (u: string, args: Record<string, unknown> = {}) =>
    asUser(u, async (c) => {
      const keys = Object.keys(args);
      const named = keys.map((k, i) => `${k} => $${i + 1}`).join(", ");
      return (await c.query(`select * from public.list_transactions(${named})`, keys.map((k) => args[k]))).rows;
    });
  const post = (u: string, sql: string, params: unknown[]) => asUser(u, (c) => c.query(sql, params));

  let U: string, mad: string, usd: string, sav: string, groceries: string, transport: string;
  beforeAll(async () => {
    U = await newUser();
    mad = await api.account(U, "Main", "bank", "MAD", 1_000_000);
    usd = await api.account(U, "Dollars", "bank", "USD", 1_000_000);
    sav = await api.account(U, "Save", "savings", "MAD", 0);
    groceries = await api.category("expense", "Groceries");
    transport = await api.category("expense", "Transport");
    const exp = (acc: string, amt: number, cat: string | null, cp: string, desc: string, notes: string | null, date: string) =>
      post(U, "select public.record_expense(p_account_id=>$1::uuid, p_amount=>$2::bigint, p_category_id=>$3::uuid, p_counterparty=>$4, p_description=>$5, p_notes=>$6, p_date=>$7::date)", [acc, amt, cat, cp, desc, notes, date]);
    await exp(mad, 5_000, groceries, "Marjane", "Weekly shop", null, "2026-12-01");
    await exp(mad, 1_200, transport, "Careem", "Taxi to airport", "ride 100% fun", "2026-12-02");
    await exp(mad, 900, groceries, "Bakery", "Bread_and_pastry", null, "2026-12-03");
    await exp(usd, 700, null, "Store", "Online order", null, "2026-12-04");
    await post(U, "select public.record_income(p_account_id=>$1::uuid, p_amount=>$2::bigint, p_counterparty=>'Acme', p_description=>'December salary', p_date=>'2026-12-05'::date)", [mad, 300_000]);
    await api.transfer(U, mad, sav, 50_000);
  });

  it("returns everything by default, newest first, with a total", async () => {
    const rows = await list(U);
    expect(rows).toHaveLength(7); // 4 expenses + 1 income + 2 transfer legs
    expect(Number(rows[0].total_count)).toBe(7);
    const dates = rows.map((r) => r.occurred_on.toISOString().slice(0, 10));
    expect([...dates].sort().reverse()).toEqual(dates);
  });
  it("searches description, merchant and notes, case-insensitively", async () => {
    expect((await list(U, { p_q: "marjane" })).map((r) => r.description)).toEqual(["Weekly shop"]);
    expect((await list(U, { p_q: "TAXI" })).length).toBe(1);
    expect((await list(U, { p_q: "careem" })).length).toBe(1);
    expect((await list(U, { p_q: "fun" })).length).toBe(1);
  });
  it("treats % _ and \\ in the search literally", async () => {
    expect((await list(U, { p_q: "100%" })).length).toBe(1);   // only the note "ride 100% fun"
    expect((await list(U, { p_q: "%" })).length).toBe(1);      // not "match everything"
    expect((await list(U, { p_q: "bread_and" })).length).toBe(1);
    expect((await list(U, { p_q: "bread and" })).length).toBe(0); // _ is not a wildcard
    expect((await list(U, { p_q: "\\" })).length).toBe(0);
    expect((await list(U, { p_q: "'; drop table transactions; --" })).length).toBe(0);
    expect(await api.count(U, "select count(*) n from transactions")).toBe(7);
  });
  it("filters by kind, including both transfer legs", async () => {
    expect(await list(U, { p_kind: "expense" })).toHaveLength(4);
    expect(await list(U, { p_kind: "income" })).toHaveLength(1);
    expect(await list(U, { p_kind: "transfer" })).toHaveLength(2);
  });
  it("filters by account, category, currency and date range", async () => {
    expect(await list(U, { p_account: usd })).toHaveLength(1);
    expect(await list(U, { p_category: groceries })).toHaveLength(2);
    expect(await list(U, { p_currency: "USD" })).toHaveLength(1);
    expect((await list(U, { p_from: "2026-12-02", p_to: "2026-12-03" })).map((r) => r.description).sort()).toEqual(["Bread_and_pastry", "Taxi to airport"]);
  });
  it("sorts by amount both ways", async () => {
    const desc = (await list(U, { p_sort: "amount", p_dir: "desc", p_currency: "MAD" })).map((r) => Number(r.amount));
    expect(desc).toEqual([...desc].sort((a, b) => b - a));
    const asc = (await list(U, { p_sort: "amount", p_dir: "asc", p_currency: "MAD" })).map((r) => Number(r.amount));
    expect(asc).toEqual([...asc].sort((a, b) => a - b));
  });
  it("pages consistently and reports the full total on every page", async () => {
    const p1 = await list(U, { p_limit: 3, p_offset: 0 });
    const p2 = await list(U, { p_limit: 3, p_offset: 3 });
    const p3 = await list(U, { p_limit: 3, p_offset: 6 });
    expect([p1.length, p2.length, p3.length]).toEqual([3, 3, 1]);
    expect(Number(p2[0].total_count)).toBe(7);
    const ids = [...p1, ...p2, ...p3].map((r) => r.id);
    expect(new Set(ids).size).toBe(7); // no duplicates or gaps across pages
    expect(await list(U, { p_limit: 3, p_offset: 30 })).toHaveLength(0);
  });
  it("rejects bad arguments", async () => {
    await expect(list(U, { p_sort: "name" })).rejects.toThrow(/invalid_sort/);
    await expect(list(U, { p_dir: "up" })).rejects.toThrow(/invalid_direction/);
    await expect(list(U, { p_kind: "gift" })).rejects.toThrow(/invalid_kind/);
    await expect(list(U, { p_limit: 1000 })).rejects.toThrow(/invalid_limit/);
    await expect(list(U, { p_offset: -1 })).rejects.toThrow(/invalid_offset/);
  });
  it("shows reversals and reversed originals", async () => {
    const V = await newUser();
    const acc = await api.account(V, "Main", "bank", "MAD", 0);
    const tx = await api.income(V, acc, 1_000);
    await api.reverse(V, tx);
    const rows = await list(V);
    expect(rows.map((r) => [r.type, r.status]).sort()).toEqual([["income", "reversed"], ["reversal", "posted"]]);
    expect(rows.find((r) => r.type === "reversal")!.reversal_of).toBe(tx);
  });
  it("is private to each user and closed to anonymous callers", async () => {
    const W = await newUser();
    expect(await list(W)).toHaveLength(0);
    expect(await list(W, { p_account: mad })).toHaveLength(0);
    await expect(asAnon((c) => c.query("select * from public.list_transactions()"))).rejects.toThrow(/permission denied/);
  });
});


describe("currencies and exchange rates", () => {
  const rates = async (day = "current_date", extra: Record<string, number> = {}) => {
    const all: Record<string, number> = { MAD: 10, EUR: 0.9, JPY: 150, KWD: 0.3, GBP: 0.8, ...extra };
    for (const [q, r] of Object.entries(all)) {
      await pool.query(`insert into fx_rates (rate_date, quote, rate, source) values (${day}, $1, $2, 'test')
                        on conflict (rate_date, quote) do update set rate = excluded.rate`, [q, r]);
    }
  };
  const rpc = (u: string, sql: string, params: unknown[] = []) => asUser(u, async (c) => (await c.query(sql, params)).rows);
  const spendFx = (u: string, acc: string, amt: number, cur: string | null, extra: { accountAmount?: number; key?: string; cat?: string } = {}) =>
    asUser(u, async (c) => (await c.query(
      "select public.record_expense(p_account_id=>$1::uuid, p_amount=>$2::bigint, p_category_id=>$3::uuid, p_key=>$4, p_currency=>$5, p_account_amount=>$6::bigint) id",
      [acc, amt, extra.cat ?? null, extra.key ?? null, cur, extra.accountAmount ?? null])).rows[0].id as string);
  const earnFx = (u: string, acc: string, amt: number, cur: string | null, accountAmount?: number) =>
    asUser(u, async (c) => (await c.query(
      "select public.record_income(p_account_id=>$1::uuid, p_amount=>$2::bigint, p_currency=>$3, p_account_amount=>$4::bigint) id", [acc, amt, cur, accountAmount ?? null])).rows[0].id as string);
  const xfer = (u: string, from: string, to: string, amt: number, extra: { toAmount?: number; goal?: string } = {}) =>
    asUser(u, async (c) => (await c.query(
      "select public.record_transfer(p_from_account=>$1::uuid, p_to_account=>$2::uuid, p_amount=>$3::bigint, p_to_amount=>$4::bigint, p_goal_id=>$5::uuid) id",
      [from, to, amt, extra.toAmount ?? null, extra.goal ?? null])).rows[0].id as string);
  const row = async (id: string) => (await pool.query("select * from transactions where id=$1", [id])).rows[0];

  beforeEach(async () => { await pool.query("delete from fx_rates"); });
  afterAll(async () => { await pool.query("delete from fx_rates"); });

  it("the database catalogue matches the app's list, including decimal places", async () => {
    const db = (await pool.query("select code, minor_units from currencies order by code")).rows.map((r) => [r.code, Number(r.minor_units)]);
    expect(db).toEqual(CURRENCIES.map((c) => [c.code, c.minorUnits]));
  });
  it("refuses accounts in a currency that does not exist", async () => {
    const U = await newUser();
    await expect(api.account(U, "Bad", "bank", "XXX", 0)).rejects.toThrow(/foreign key/i);
    await expect(api.account(U, "Gone", "bank", "BGN", 0)).rejects.toThrow(/foreign key/i); // withdrawn in 2026
  });
  it("prices a pair directly, through USD, and as 1 for the same currency", async () => {
    await rates();
    const U = await newUser();
    const one = async (a: string, b: string) => (await rpc(U, "select rate from public.fx_rate($1,$2,current_date)", [a, b]))[0].rate;
    expect(Number(await one("USD", "MAD"))).toBe(10);
    expect(Number(await one("MAD", "USD"))).toBeCloseTo(0.1, 12);
    expect(Number(await one("EUR", "MAD"))).toBeCloseTo(10 / 0.9, 9);
    expect(Number(await one("MAD", "MAD"))).toBe(1);
  });
  it("uses the newest stored day within 7 days, never a future day, and otherwise refuses", async () => {
    const U = await newUser();
    await rates("current_date - 5", { MAD: 9.5 });
    const a = await rpc(U, "select rate, rate_date::text d from public.fx_rate('USD','MAD',current_date)");
    expect(Number(a[0].rate)).toBe(9.5);
    expect(a[0].d).toBe((await pool.query("select (current_date - 5)::text d")).rows[0].d);
    await rates("current_date + 1", { MAD: 99 });                 // tomorrow's rate must not leak backwards
    expect(Number((await rpc(U, "select rate from public.fx_rate('USD','MAD',current_date)"))[0].rate)).toBe(9.5);
    await pool.query("delete from fx_rates");
    await rates("current_date - 10");
    await expect(rpc(U, "select * from public.fx_rate('USD','MAD',current_date)")).rejects.toThrow(/rate_unavailable/);
  });
  it("converts exactly between currencies with different decimal places", async () => {
    const U = await newUser();
    const conv = async (amt: number, from: string, to: string, rate: number) =>
      Number((await rpc(U, "select public.convert_minor($1::bigint,$2,$3,$4::numeric) v", [amt, from, to, rate]))[0].v);
    expect(await conv(10_000, "USD", "JPY", 150)).toBe(15_000);         // $100.00 -> 15,000 yen (no decimals)
    expect(await conv(1_000, "USD", "KWD", 0.3)).toBe(3_000);           // $10.00 -> 3.000 dinars (3 decimals)
    expect(await conv(12_345, "MAD", "USD", 0.1)).toBe(1_235);          // 1234.5 rounds half up
    expect(await conv(15_000, "JPY", "KWD", 0.002)).toBe(30_000);       // 15,000 yen -> 30.000 dinars
    expect(await conv(1, "USD", "MAD", 10)).toBe(10);
  });
  it("a foreign-currency expense charges the converted amount and remembers the rate", async () => {
    await rates();
    const U = await newUser();
    const mad = await api.account(U, "Main", "bank", "MAD", 100_000);
    const id = await spendFx(U, mad, 5_000, "EUR");                      // 50.00 EUR
    const r = await row(id);
    expect(Number(r.amount)).toBe(55_556);                               // 50 x 11.1111... = 555.56 MAD
    expect(r.currency).toBe("MAD");
    expect([Number(r.original_amount), r.original_currency]).toEqual([5_000, "EUR"]);
    expect(Number(r.fx_rate)).toBeCloseTo(10 / 0.9, 9);
    expect(r.fx_rate_date).toBeTruthy();
    expect(await api.balance(U, mad)).toBe(100_000 - 55_556);
    expect(await api.reconcileOk(U)).toBe(true);
  });
  it("the stored rate is permanent: later rate changes never touch past transactions", async () => {
    await rates();
    const U = await newUser();
    const mad = await api.account(U, "Main", "bank", "MAD", 100_000);
    const id = await spendFx(U, mad, 5_000, "EUR");
    await rates("current_date", { MAD: 20 });                            // the market doubles afterwards
    expect(Number((await row(id)).amount)).toBe(55_556);
    await expect(pool.query("update transactions set fx_rate = 1 where id=$1", [id])).rejects.toThrow(/ledger_immutable/);
    await expect(pool.query("update transactions set original_amount = 1 where id=$1", [id])).rejects.toThrow(/ledger_immutable/);
  });
  it("accepts the real amount from a bank statement only within 10% of market", async () => {
    await rates();
    const U = await newUser();
    const mad = await api.account(U, "Main", "bank", "MAD", 1_000_000);
    expect(Number((await row(await spendFx(U, mad, 5_000, "EUR", { accountAmount: 57_000 }))).amount)).toBe(57_000);   // card fee
    await expect(spendFx(U, mad, 5_000, "EUR", { accountAmount: 70_000 })).rejects.toThrow(/rate_out_of_range/);
    await expect(spendFx(U, mad, 5_000, "EUR", { accountAmount: 40_000 })).rejects.toThrow(/rate_out_of_range/);
    await expect(spendFx(U, mad, 5_000, "EUR", { accountAmount: 0 })).rejects.toThrow(/invalid_amount/);
    await expect(spendFx(U, mad, 5_000, null, { accountAmount: 4_000 })).rejects.toThrow(/invalid_amount/);  // no conversion, so no override
  });
  it("fails clearly without a rate, and checks funds against the converted amount", async () => {
    const U = await newUser();
    const mad = await api.account(U, "Main", "bank", "MAD", 50_000);
    await expect(spendFx(U, mad, 5_000, "EUR")).rejects.toThrow(/rate_unavailable/);
    await rates();
    await expect(spendFx(U, mad, 5_000, "EUR")).rejects.toThrow(/insufficient_funds/);   // 555.56 MAD needed, 500.00 held
    await expect(spendFx(U, mad, 5_000, "ZZZ")).rejects.toThrow(/rate_unavailable/);
    expect(await api.balance(U, mad)).toBe(50_000);
  });
  it("foreign-currency income works the same way", async () => {
    await rates();
    const U = await newUser();
    const mad = await api.account(U, "Main", "bank", "MAD", 0);
    const r = await row(await earnFx(U, mad, 10_000, "USD"));            // $100.00 -> 1000.00 MAD
    expect(Number(r.amount)).toBe(100_000);
    expect(r.original_currency).toBe("USD");
    expect(await api.balance(U, mad)).toBe(100_000);
  });
  it("duplicate submissions of a foreign transaction post once, even in parallel", async () => {
    await rates();
    const U = await newUser();
    const mad = await api.account(U, "Main", "bank", "MAD", 1_000_000);
    const key = randomUUID();
    const ids = await Promise.all(Array.from({ length: 6 }, () => spendFx(U, mad, 5_000, "EUR", { key })));
    expect(new Set(ids).size).toBe(1);
    expect(await api.balance(U, mad)).toBe(1_000_000 - 55_556);
    await expect(spendFx(U, mad, 6_000, "EUR", { key })).rejects.toThrow(/idempotency_key_reused/);
  });
  it("budgets and the dashboard count the converted amount in the account's currency", async () => {
    await rates();
    const U = await newUser();
    const mad = await api.account(U, "Main", "bank", "MAD", 1_000_000);
    const cat = await api.category("expense", "Groceries");
    await asUser(U, (c) => c.query("insert into budgets (user_id,category_id,month,currency,limit_amount) values ($1,$2,date_trunc('month',current_date)::date,'MAD',100000)", [U, cat]));
    await spendFx(U, mad, 5_000, "EUR", { cat });
    const b = await rpc(U, "select * from public.budget_progress(current_date)");
    expect(Number(b[0].spent_amount)).toBe(55_556);
    const s = await rpc(U, "select * from public.cashflow_summary(current_date - 1, current_date, 'MAD')");
    expect(Number(s[0].expense)).toBe(55_556);
    const none = await rpc(U, "select * from public.cashflow_summary(current_date - 1, current_date, 'EUR')");
    expect(Number(none[0].expense)).toBe(0);                             // never mixed into another currency
  });
  it("transfers between currencies move the converted amount and lock the rate on both sides", async () => {
    await rates();
    const U = await newUser();
    const mad = await api.account(U, "Dirhams", "bank", "MAD", 100_000);
    const usd = await api.account(U, "Dollars", "savings", "USD", 0);
    const tid = await xfer(U, mad, usd, 10_000);                         // 100.00 MAD -> 10.00 USD
    expect(await api.balance(U, mad)).toBe(90_000);
    expect(await api.balance(U, usd)).toBe(1_000);
    const legs = (await pool.query("select type, amount, currency, fx_rate from transactions where transfer_id=$1 order by type::text", [tid])).rows;
    expect(legs.map((l) => [l.type, Number(l.amount), l.currency])).toEqual([["transfer_in", 1_000, "USD"], ["transfer_out", 10_000, "MAD"]]);
    expect(legs.every((l) => Number(l.fx_rate) === 0.1)).toBe(true);
    expect(await api.reconcileOk(U)).toBe(true);
    expect(await api.count(U, "select count(*) n from transactions where type in ('income','expense')")).toBe(0);
  });
  it("transfers mix decimal places correctly (yen to dinars)", async () => {
    await rates();
    const U = await newUser();
    const jpy = await api.account(U, "Yen", "bank", "JPY", 1_000_000);
    const kwd = await api.account(U, "Dinars", "bank", "KWD", 0);
    await xfer(U, jpy, kwd, 15_000);
    expect(await api.balance(U, jpy)).toBe(985_000);
    expect(await api.balance(U, kwd)).toBe(30_000);                      // 30.000 KWD
  });
  it("a transfer's received amount can follow the bank's real rate, within 10% of market", async () => {
    await rates();
    const U = await newUser();
    const mad = await api.account(U, "Dirhams", "bank", "MAD", 1_000_000);
    const usd = await api.account(U, "Dollars", "bank", "USD", 0);
    await xfer(U, mad, usd, 10_000, { toAmount: 950 });                  // 5% worse than market
    expect(await api.balance(U, usd)).toBe(950);
    await expect(xfer(U, mad, usd, 10_000, { toAmount: 500 })).rejects.toThrow(/rate_out_of_range/);
    await expect(xfer(U, mad, usd, 10_000, { toAmount: 2_000 })).rejects.toThrow(/rate_out_of_range/);
    const eur = await api.account(U, "Euros", "bank", "EUR", 0);
    await expect(xfer(U, usd, eur, 1, { toAmount: 5 })).rejects.toThrow(/insufficient_funds|rate_out_of_range|amount_too_small/);
    const mad2 = await api.account(U, "Dirhams 2", "bank", "MAD", 0);
    await expect(xfer(U, mad, mad2, 100, { toAmount: 90 })).rejects.toThrow(/invalid_amount/);   // same currency: no override
  });
  it("goal progress counts what the savings account actually received", async () => {
    await rates();
    const U = await newUser();
    const mad = await api.account(U, "Dirhams", "bank", "MAD", 100_000);
    const usd = await api.account(U, "Dollars", "savings", "USD", 0);
    const goal = (await asUser(U, (c) => c.query("insert into savings_goals (user_id,name,target_amount,currency,account_id) values ($1,'Trip',10000,'USD',$2) returning id", [U, usd]))).rows[0].id;
    const tid = await xfer(U, mad, usd, 10_000, { goal });
    const prog = async () => (await rpc(U, "select saved_amount s from goal_progress where goal_id=$1", [goal]))[0].s;
    expect(Number(await prog())).toBe(1_000);
    const inLeg = (await pool.query("select id from transactions where transfer_id=$1 and type='transfer_in'", [tid])).rows[0].id;
    await api.reverse(U, inLeg);
    expect(Number(await prog())).toBe(0);
  });
  it("reversing a foreign or cross-currency transaction restores every balance and keeps the details", async () => {
    await rates();
    const U = await newUser();
    const mad = await api.account(U, "Dirhams", "bank", "MAD", 200_000);
    const usd = await api.account(U, "Dollars", "bank", "USD", 0);
    const spent = await spendFx(U, mad, 5_000, "EUR");
    await api.reverse(U, spent);
    expect(await api.balance(U, mad)).toBe(200_000);
    const rev = (await pool.query("select * from transactions where reversal_of=$1", [spent])).rows[0];
    expect([Number(rev.original_amount), rev.original_currency]).toEqual([5_000, "EUR"]);
    const tid = await xfer(U, mad, usd, 10_000);
    const out = (await pool.query("select id from transactions where transfer_id=$1 and type='transfer_out'", [tid])).rows[0].id;
    await api.reverse(U, out);
    expect(await api.balance(U, mad)).toBe(200_000);
    expect(await api.balance(U, usd)).toBe(0);
    expect(await api.reconcileOk(U)).toBe(true);
  });
  it("history shows the original amount and currency", async () => {
    await rates();
    const U = await newUser();
    const mad = await api.account(U, "Main", "bank", "MAD", 1_000_000);
    await spendFx(U, mad, 5_000, "EUR");
    const rows = await rpc(U, "select * from public.list_transactions()");
    expect([Number(rows[0].original_amount), rows[0].original_currency, Number(rows[0].amount)]).toEqual([5_000, "EUR", 55_556]);
  });
  it("fx_quote prices a conversion without posting anything", async () => {
    await rates();
    const U = await newUser();
    const q = (await rpc(U, "select * from public.fx_quote(5000::bigint,'EUR','MAD',current_date)"))[0];
    expect(Number(q.converted)).toBe(55_556);
    expect(q.rate_date).toBeTruthy();
    expect(await api.count(U, "select count(*) n from transactions")).toBe(0);
  });
  it("people can read rates and currencies but never write them", async () => {
    await rates();
    const U = await newUser();
    expect(await api.count(U, "select count(*) n from fx_rates")).toBeGreaterThan(0);
    expect(await api.count(U, "select count(*) n from currencies")).toBe(CURRENCIES.length);
    await expect(asUser(U, (c) => c.query("insert into fx_rates (rate_date, quote, rate, source) values (current_date, 'MAD', 1, 'me')"))).rejects.toThrow(/permission denied/);
    await expect(asUser(U, (c) => c.query("update fx_rates set rate = 1"))).rejects.toThrow(/permission denied/);
    await expect(asUser(U, (c) => c.query("delete from fx_rates"))).rejects.toThrow(/permission denied/);
    await expect(asUser(U, (c) => c.query("insert into currencies (code, name, minor_units) values ('AAA','x',2)"))).rejects.toThrow(/permission denied/);
    await expect(asAnon((c) => c.query("select * from fx_rates"))).rejects.toThrow(/permission denied/);
  });
  it("another user cannot use my accounts as a foreign-currency target", async () => {
    await rates();
    const U = await newUser();
    const V = await newUser();
    const mad = await api.account(U, "Main", "bank", "MAD", 100_000);
    await expect(spendFx(V, mad, 5_000, "EUR")).rejects.toThrow(/account_not_found/);
  });
});


describe("report functions", () => {
  const rpc = (u: string, sql: string, params: unknown[] = []) => asUser(u, async (c) => (await c.query(sql, params)).rows);
  const spend = (u: string, acc: string, amt: number, cat: string | null, date: string) =>
    asUser(u, (c) => c.query("select public.record_expense(p_account_id=>$1::uuid, p_amount=>$2::bigint, p_category_id=>$3::uuid, p_date=>$4::date)", [acc, amt, cat, date]));
  const earn = (u: string, acc: string, amt: number, cat: string | null, date: string) =>
    asUser(u, (c) => c.query("select public.record_income(p_account_id=>$1::uuid, p_amount=>$2::bigint, p_category_id=>$3::uuid, p_date=>$4::date)", [acc, amt, cat, date]));
  const cmp = (u: string, kind: string, cur = "MAD") =>
    rpc(u, "select * from public.category_comparison('2026-12-01','2026-12-31','2026-11-01','2026-11-30',$1,$2)", [cur, kind]);

  it("compares categories with the previous period, counting only posted rows of that kind and currency", async () => {
    const U = await newUser();
    const mad = await api.account(U, "Main", "bank", "MAD", 10_000_000);
    const usd = await api.account(U, "USD", "bank", "USD", 10_000_000);
    const sav = await api.account(U, "Save", "savings", "MAD", 0);
    const groceries = await api.category("expense", "Groceries");
    const transport = await api.category("expense", "Transport");
    const salary = await api.category("income", "Salary");
    await spend(U, mad, 7_000, groceries, "2026-12-03");
    await spend(U, mad, 3_000, groceries, "2026-12-20");
    await spend(U, mad, 4_000, groceries, "2026-11-10");          // previous period
    await spend(U, mad, 1_500, transport, "2026-12-05");
    await spend(U, mad, 900, null, "2026-12-06");                  // uncategorized
    await spend(U, mad, 8_888, groceries, "2026-10-15");           // outside both windows
    await spend(U, usd, 500, groceries, "2026-12-04");             // other currency
    const gone = (await spend(U, mad, 9_999, transport, "2026-12-07")).rows[0].record_expense;
    await api.reverse(U, gone);                                    // reversed: excluded
    await earn(U, mad, 50_000, salary, "2026-12-01");              // other kind
    await asUser(U, (c) => c.query("select public.record_transfer(p_from_account=>$1::uuid, p_to_account=>$2::uuid, p_amount=>$3::bigint, p_date=>'2026-12-08'::date)", [mad, sav, 2_000])); // transfer: excluded

    const rows = await cmp(U, "expense");
    expect(rows.map((r) => [r.category_name, Number(r.total), Number(r.prev_total), Number(r.txn_count)])).toEqual([
      ["Groceries", 10_000, 4_000, 2],
      ["Transport", 1_500, 0, 1],
      ["Uncategorized", 900, 0, 1],
    ]);
    const inc = await cmp(U, "income");
    expect(inc.map((r) => [r.category_name, Number(r.total)])).toEqual([["Salary", 50_000]]);
  });
  it("lists a category that only had spending in the previous period", async () => {
    const U = await newUser();
    const mad = await api.account(U, "Main", "bank", "MAD", 1_000_000);
    await spend(U, mad, 2_500, await api.category("expense", "Travel"), "2026-11-12");
    const rows = await cmp(U, "expense");
    expect(rows.map((r) => [r.category_name, Number(r.total), Number(r.prev_total), Number(r.txn_count)])).toEqual([["Travel", 0, 2_500, 0]]);
  });
  it("rejects bad arguments", async () => {
    const U = await newUser();
    await expect(cmp(U, "gift")).rejects.toThrow(/invalid_kind/);
    await expect(rpc(U, "select * from public.category_comparison('2026-12-31','2026-12-01','2026-11-01','2026-11-30','MAD','expense')")).rejects.toThrow(/invalid_range/);
    await expect(rpc(U, "select * from public.category_comparison('2000-01-01','2026-12-01','2026-11-01','2026-11-30','MAD','expense')")).rejects.toThrow(/range_too_large/);
  });
  it("measures money moved into and out of savings, ignoring other accounts, reversals and currencies", async () => {
    const U = await newUser();
    const mad = await api.account(U, "Main", "bank", "MAD", 1_000_000);
    const other = await api.account(U, "Other", "bank", "MAD", 0);
    const sav = await api.account(U, "Save", "savings", "MAD", 0);
    const dt = (to: string, amt: number, date: string, from = mad) =>
      asUser(U, (c) => c.query("select public.record_transfer(p_from_account=>$1::uuid, p_to_account=>$2::uuid, p_amount=>$3::bigint, p_date=>$4::date) id", [from, to, amt, date]));
    await dt(sav, 50_000, "2026-12-02");
    await dt(sav, 20_000, "2026-12-10");
    await dt(other, 9_000, "2026-12-11");                          // not a savings account
    await dt(mad, 5_000, "2026-12-15", sav);                       // withdrawal from savings
    const transferId = (await dt(sav, 7_777, "2026-12-12")).rows[0].id;   // a transfer id, not a leg id
    const leg = (await pool.query("select id from transactions where transfer_id=$1 and type='transfer_out'", [transferId])).rows[0].id;
    await api.reverse(U, leg);                                     // reversed: excluded
    await dt(sav, 1_234, "2026-11-20");                            // before the period
    const [f] = await rpc(U, "select * from public.savings_flow('2026-12-01','2026-12-31','MAD')");
    expect([Number(f.deposited), Number(f.withdrawn)]).toEqual([70_000, 5_000]);
  });
  it("keeps every report private and closed to anonymous callers", async () => {
    const U = await newUser();
    const V = await newUser();
    const mad = await api.account(U, "Main", "bank", "MAD", 1_000_000);
    await spend(U, mad, 1_000, null, "2026-12-03");
    expect(await cmp(V, "expense")).toHaveLength(0);
    const [f] = await rpc(V, "select * from public.savings_flow('2026-12-01','2026-12-31','MAD')");
    expect([Number(f.deposited), Number(f.withdrawn)]).toEqual([0, 0]);
    await expect(asAnon((c) => c.query("select * from public.savings_flow('2026-12-01','2026-12-31','MAD')"))).rejects.toThrow(/permission denied/);
    await expect(asAnon((c) => c.query("select * from public.category_comparison('2026-12-01','2026-12-31','2026-11-01','2026-11-30','MAD','expense')"))).rejects.toThrow(/permission denied/);
  });
});


describe("settings: accounts and profile", () => {
  const upd = (u: string, id: string, name: string | null, od: boolean | null, archived: boolean | null) =>
    asUser(u, (c) => c.query("select public.update_account($1::uuid,$2,$3::boolean,$4::boolean)", [id, name, od, archived]));
  const acc = async (u: string, id: string) => (await asUser(u, (c) => c.query("select name, allow_overdraft, is_archived, current_balance from accounts where id=$1", [id]))).rows[0];

  it("renames an account, keeps its balance, and records the change", async () => {
    const U = await newUser();
    const id = await api.account(U, "Wallet", "cash", "MAD", 5_000);
    await upd(U, id, "  Pocket money ", null, null);
    const a = await acc(U, id);
    expect([a.name, Number(a.current_balance)]).toEqual(["Pocket money", 5_000]);
    const log = await asUser(U, (c) => c.query("select action from audit_logs where entity_id=$1 order by created_at", [id]));
    expect(log.rows.map((r) => r.action)).toEqual(["account.create", "account.update"]);
  });
  it("refuses a name another of your accounts already uses", async () => {
    const U = await newUser();
    await api.account(U, "Main", "bank", "MAD", 0);
    const other = await api.account(U, "Other", "bank", "MAD", 0);
    await expect(upd(U, other, "Main", null, null)).rejects.toThrow(/duplicate key/);
  });
  it("keeps current settings when a field is left out", async () => {
    const U = await newUser();
    const id = await api.account(U, "Keep", "bank", "MAD", 0, true);
    await upd(U, id, null, null, null);
    const a = await acc(U, id);
    expect([a.name, a.allow_overdraft, a.is_archived]).toEqual(["Keep", true, false]);
  });
  it("will not switch overdraft off while the account is overdrawn", async () => {
    const U = await newUser();
    const id = await api.account(U, "Card", "bank", "MAD", 1_000, true);
    await api.expense(U, id, 1_500);
    await expect(upd(U, id, null, false, null)).rejects.toThrow(/balance_negative/);
    await api.income(U, id, 1_000);
    await upd(U, id, null, false, null);
    expect((await acc(U, id)).allow_overdraft).toBe(false);
  });
  it("archives and restores; an archived account cannot take new transactions", async () => {
    const U = await newUser();
    const id = await api.account(U, "Old", "bank", "MAD", 1_000);
    const other = await api.account(U, "New", "bank", "MAD", 0);
    await upd(U, id, null, null, true);
    expect((await acc(U, id)).is_archived).toBe(true);
    await expect(api.income(U, id, 100)).rejects.toThrow(/account_archived/);
    await expect(api.transfer(U, id, other, 100)).rejects.toThrow(/account_archived/);
    await upd(U, id, null, null, false);
    await api.income(U, id, 100);
    expect(await api.balance(U, id)).toBe(1_100);
  });
  it("cannot touch another person's account", async () => {
    const U = await newUser();
    const V = await newUser();
    const id = await api.account(U, "Private", "bank", "MAD", 0);
    await expect(upd(V, id, "Hacked", null, true)).rejects.toThrow(/account_not_found/);
    expect((await acc(U, id)).name).toBe("Private");
    await expect(asAnon((c) => c.query("select public.update_account($1::uuid,'x',null,null)", [id]))).rejects.toThrow(/permission denied/);
  });
  it("lets people change their own profile preferences, and nothing else about it", async () => {
    const U = await newUser();
    const V = await newUser();
    await asUser(U, (c) => c.query("update profiles set display_name='Amina', default_currency='EUR', timezone='Africa/Casablanca' where id=$1", [U]));
    const mine = (await asUser(U, (c) => c.query("select display_name, default_currency, timezone from profiles"))).rows[0];
    expect(mine).toEqual({ display_name: "Amina", default_currency: "EUR", timezone: "Africa/Casablanca" });
    await expect(asUser(U, (c) => c.query("update profiles set default_currency='XXX' where id=$1", [U]))).rejects.toThrow(/foreign key/i);
    await expect(asUser(U, (c) => c.query("update profiles set id=$2 where id=$1", [U, V]))).rejects.toThrow(/permission denied/);
    await expect(asUser(U, (c) => c.query("update profiles set created_at=now() where id=$1", [U]))).rejects.toThrow(/permission denied/);
    const touched = await asUser(U, (c) => c.query("update profiles set display_name='Hacked' where id=$1", [V]));
    expect(touched.rowCount).toBe(0);
    expect((await asUser(V, (c) => c.query("select display_name from profiles"))).rows[0].display_name).not.toBe("Hacked");
  });
});

describe("lifecycle", () => {
  it("deleting a user removes their data (cascade) without tripping ledger guards", async () => {
    const U = await newUser();
    const acc = await api.account(U, "Gone", "bank", "MAD", 100);
    await api.expense(U, acc, 10);
    await pool.query("delete from auth.users where id=$1", [U]);
    expect((await pool.query("select count(*)::int n from transactions where user_id=$1", [U])).rows[0].n).toBe(0);
  });
  it("final reconciliation: every account in the database matches its ledger", async () => {
    const bad = await pool.query(`select a.id from accounts a left join transactions t on t.account_id=a.id
      group by a.id having a.current_balance <> a.opening_balance + coalesce(sum(case when t.direction='credit' then t.amount else -t.amount end),0)`);
    expect(bad.rowCount).toBe(0);
  });
});
