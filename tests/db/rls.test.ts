/**
 * Row-level security checks against a real Postgres with the migrations applied.
 * Runs when TEST_DATABASE_URL is set (CI sets it up with tests/db/supabase-stub.sql);
 * see README → "Database tests".
 */
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)("row-level security", () => {
  const sql = postgres(url ?? "", { max: 1, onnotice: () => {} });
  const ids = {
    organiser: crypto.randomUUID(),
    otherOrganiser: crypto.randomUUID(),
    companyAdmin: crypto.randomUUID(),
    reviewer: crypto.randomUUID(),
    company: crypto.randomUUID(),
    board: crypto.randomUUID(),
    personalBoard: crypto.randomUUID(),
  };

  type Claims = { sub?: string; role?: string; aal?: string; app_metadata?: Record<string, unknown> };

  /** Run queries as a Supabase role with the given JWT claims, inside a rolled-back transaction. */
  async function as<T>(role: "anon" | "authenticated", claims: Claims, fn: (tx: postgres.TransactionSql) => Promise<T>) {
    let result: T | undefined;
    let error: unknown;
    await sql
      .begin(async (tx) => {
        await tx`select set_config('request.jwt.claims', ${JSON.stringify({ role, ...claims })}, true)`;
        await tx.unsafe(`set local role ${role}`);
        try {
          result = await fn(tx);
        } catch (e) {
          error = e;
        }
        throw new Error("rollback");
      })
      .catch((e) => {
        if (!(e instanceof Error && e.message === "rollback")) throw e;
      });
    if (error) throw error;
    return result as T;
  }

  const user = (id: string) => ({ sub: id });

  beforeAll(async () => {
    const email = (name: string) => `${name}-${ids.board.slice(0, 8)}@example.com`;
    await sql`insert into auth.users (id, email, raw_user_meta_data) values
      (${ids.organiser}, ${email("organiser")}, ${sql.json({ full_name: "Organiser", locale: "ar" })}),
      (${ids.otherOrganiser}, ${email("other")}, '{}'),
      (${ids.companyAdmin}, ${email("admin")}, '{}'),
      (${ids.reviewer}, ${email("reviewer")}, '{}')`;
    await sql`insert into companies (id, name, slug) values (${ids.company}, 'Test Co', ${"test-" + ids.company})`;
    await sql`insert into company_members (company_id, user_id, role) values
      (${ids.company}, ${ids.companyAdmin}, 'admin'),
      (${ids.company}, ${ids.organiser}, 'organiser')`;
    await sql`insert into boards (id, slug, company_id, organiser_id, occasion, recipient_name, title) values
      (${ids.board}, ${"b-" + ids.board}, ${ids.company}, ${ids.organiser}, 'farewell', 'Sara', 'Farewell Sara'),
      (${ids.personalBoard}, ${"p-" + ids.personalBoard}, null, ${ids.organiser}, 'birthday', 'Omar', 'Happy birthday Omar')`;
    await sql`insert into posts (board_id, author_name, author_token, body) values
      (${ids.board}, 'Layla', 'hash', 'Good luck!')`;
    await sql`insert into contributions (board_id, contributor_name, contributor_email, amount_fils, provider) values
      (${ids.board}, 'Layla', 'layla@example.com', 5000, 'mock')`;
  });

  afterAll(async () => {
    await sql.end();
  });

  it("creates a public.users row for each new auth user", async () => {
    const [row] = await sql`select name, locale from users where id = ${ids.organiser}`;
    expect(row).toMatchObject({ name: "Organiser", locale: "ar" });
  });

  it("makes the board creator its owner", async () => {
    const rows = await sql`select role from board_organisers where board_id = ${ids.board} and user_id = ${ids.organiser}`;
    expect(rows.map((r) => r.role)).toEqual(["owner"]);
  });

  it("gives anonymous visitors no access", async () => {
    await expect(as("anon", {}, (tx) => tx`select id from boards`)).rejects.toThrow(/permission denied/);
    await expect(as("anon", {}, (tx) => tx`select id from posts`)).rejects.toThrow(/permission denied/);
  });

  it("lets organisers see their own boards and posts only", async () => {
    const mine = await as("authenticated", user(ids.organiser), (tx) => tx`select id from boards`);
    expect(mine.map((r) => r.id).sort()).toEqual([ids.board, ids.personalBoard].sort());
    const posts = await as("authenticated", user(ids.organiser), (tx) => tx`select id from posts`);
    expect(posts).toHaveLength(1);

    const theirs = await as("authenticated", user(ids.otherOrganiser), (tx) => tx`select id from boards`);
    expect(theirs).toHaveLength(0);
    const theirPosts = await as("authenticated", user(ids.otherOrganiser), (tx) => tx`select id from posts`);
    expect(theirPosts).toHaveLength(0);
  });

  it("stops users creating boards in someone else's name", async () => {
    await expect(
      as("authenticated", user(ids.otherOrganiser), (tx) =>
        tx`insert into boards (slug, organiser_id, occasion, recipient_name, title)
           values ('x-slug-123', ${ids.organiser}, 'other', 'X', 'X')`,
      ),
    ).rejects.toThrow(/row-level security/);
  });

  it("lets company admins see their company's boards but not the messages", async () => {
    const boards = await as("authenticated", user(ids.companyAdmin), (tx) => tx`select id from boards`);
    expect(boards.map((r) => r.id)).toEqual([ids.board]);
    const posts = await as("authenticated", user(ids.companyAdmin), (tx) => tx`select id from posts`);
    expect(posts).toHaveLength(0);
    const people = await as("authenticated", user(ids.companyAdmin), (tx) => tx`select id from people`);
    expect(people).toBeDefined();
  });

  it("hides contribution rows from organisers (served through the server only)", async () => {
    const rows = await as("authenticated", user(ids.organiser), (tx) => tx`select id from contributions`);
    expect(rows).toHaveLength(0);
  });

  it("lets platform reviewers read posts only with 2-factor", async () => {
    const reviewer = { sub: ids.reviewer, app_metadata: { role: "reviewer" } };
    const with2fa = await as("authenticated", { ...reviewer, aal: "aal2" }, (tx) => tx`select id from posts`);
    expect(with2fa.length).toBeGreaterThan(0);
    const without2fa = await as("authenticated", { ...reviewer, aal: "aal1" }, (tx) => tx`select id from posts`);
    expect(without2fa).toHaveLength(0);
  });

  it("hides payment webhook events from everyone except platform reviewers", async () => {
    await sql`insert into webhook_events (provider, event_id, type, payload) values ('mock', ${"evt_" + ids.board}, 'payment.succeeded', '{}')`;
    await expect(as("anon", {}, (tx) => tx`select id from webhook_events`)).rejects.toThrow(/permission denied/);
    const organiser = await as("authenticated", user(ids.organiser), (tx) => tx`select id from webhook_events`);
    expect(organiser).toHaveLength(0);
    const reviewer = await as("authenticated", { sub: ids.reviewer, app_metadata: { role: "reviewer" }, aal: "aal2" }, (tx) => tx`select id from webhook_events`);
    expect(reviewer.length).toBeGreaterThan(0);
  });

  it("keeps the audit log append-only", async () => {
    const [entry] = await sql`insert into audit_log (action, entity) values ('test', 'board') returning id`;
    await expect(sql`update audit_log set reason = 'x' where id = ${entry!.id}`).rejects.toThrow(/append-only/);
    await expect(sql`delete from audit_log where id = ${entry!.id}`).rejects.toThrow(/append-only/);
  });

  it("refuses a gift pot on condolence boards", async () => {
    await expect(
      sql`insert into boards (slug, organiser_id, occasion, recipient_name, title, gift_pot_enabled)
          values (${"c-" + crypto.randomUUID()}, ${ids.organiser}, 'condolence', 'X', 'X', true)`,
    ).rejects.toThrow(/boards_condolence_no_gift/);
  });

  it("rejects contributions in other currencies", async () => {
    await expect(
      sql`insert into contributions (board_id, contributor_name, contributor_email, amount_fils, provider, currency)
          values (${ids.board}, 'X', 'x@example.com', 1000, 'mock', 'USD')`,
    ).rejects.toThrow(/contributions_currency_check/);
  });

  it("keeps updated_at current", async () => {
    const [before] = await sql`select updated_at from boards where id = ${ids.board}`;
    await new Promise((r) => setTimeout(r, 10));
    const [after] = await sql`update boards set title = 'Farewell, Sara' where id = ${ids.board} returning updated_at`;
    expect(new Date(after!.updated_at).getTime()).toBeGreaterThan(new Date(before!.updated_at).getTime());
  });
});
