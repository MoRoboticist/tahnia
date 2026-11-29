-- Security, triggers and row-level security (hand-written; Drizzle doesn't generate these).
-- docs/brief.md → Roles and permissions: permission checks on the server for every action,
-- enforced with Supabase row-level security as well.
--
-- Access model:
--   * anon (no account): no access to any table. Contributors and recipients use
--     link tokens that the server checks before reading with its own connection.
--   * authenticated: organisers see their boards; company admins see their company;
--     platform reviewers (app_metadata.role = 'reviewer' AND 2-factor) see the review data.
--   * The server's DATABASE_URL connection bypasses RLS, so server code checks permissions first.

-- ---------------------------------------------------------------------------
-- updated_at
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;
--> statement-breakpoint

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'companies', 'users', 'company_members', 'people', 'boards', 'board_organisers', 'posts',
    'contributions', 'gift_options', 'gift_orders', 'reminders', 'audit_log', 'ai_calls'
  ] LOOP
    EXECUTE format(
      'CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at()', t);
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON public.%I FROM anon', t);
  END LOOP;
END;
$$;
--> statement-breakpoint

-- ---------------------------------------------------------------------------
-- Keep public.users in step with Supabase Auth
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_auth_user() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  INSERT INTO public.users (id, email, name, locale, avatar_url)
  VALUES (
    NEW.id,
    coalesce(NEW.email, ''),
    coalesce(NEW.raw_user_meta_data ->> 'full_name', NEW.raw_user_meta_data ->> 'name'),
    CASE WHEN NEW.raw_user_meta_data ->> 'locale' = 'ar' THEN 'ar'::public.locale ELSE 'en'::public.locale END,
    NEW.raw_user_meta_data ->> 'avatar_url'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;
--> statement-breakpoint

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();
--> statement-breakpoint

CREATE OR REPLACE FUNCTION public.handle_auth_user_email_change() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  UPDATE public.users SET email = coalesce(NEW.email, '') WHERE id = NEW.id;
  RETURN NEW;
END;
$$;
--> statement-breakpoint

CREATE TRIGGER on_auth_user_email_changed
  AFTER UPDATE OF email ON auth.users
  FOR EACH ROW WHEN (OLD.email IS DISTINCT FROM NEW.email)
  EXECUTE FUNCTION public.handle_auth_user_email_change();
--> statement-breakpoint

-- Users who signed up before this migration ran.
INSERT INTO public.users (id, email)
SELECT id, coalesce(email, '') FROM auth.users
ON CONFLICT (id) DO NOTHING;
--> statement-breakpoint

-- ---------------------------------------------------------------------------
-- A board's creator is always its owner in board_organisers
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.add_board_owner() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  INSERT INTO public.board_organisers (board_id, user_id, role)
  VALUES (NEW.id, NEW.organiser_id, 'owner')
  ON CONFLICT (board_id, user_id) DO NOTHING;
  RETURN NEW;
END;
$$;
--> statement-breakpoint

CREATE TRIGGER boards_add_owner
  AFTER INSERT ON public.boards
  FOR EACH ROW EXECUTE FUNCTION public.add_board_owner();
--> statement-breakpoint

-- ---------------------------------------------------------------------------
-- audit_log is append-only
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.audit_log_append_only() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  RAISE EXCEPTION 'audit_log is append-only';
END;
$$;
--> statement-breakpoint

CREATE TRIGGER audit_log_no_update_or_delete
  BEFORE UPDATE OR DELETE ON public.audit_log
  FOR EACH ROW EXECUTE FUNCTION public.audit_log_append_only();
--> statement-breakpoint

CREATE TRIGGER audit_log_no_truncate
  BEFORE TRUNCATE ON public.audit_log
  FOR EACH STATEMENT EXECUTE FUNCTION public.audit_log_append_only();
--> statement-breakpoint

-- ---------------------------------------------------------------------------
-- Permission helpers (SECURITY DEFINER so policies don't recurse through RLS)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_platform_reviewer() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  -- Set app_metadata.role = 'reviewer' with the service role. Reviewers must use 2-factor (aal2).
  SELECT coalesce(
    (auth.jwt() -> 'app_metadata' ->> 'role') = 'reviewer' AND (auth.jwt() ->> 'aal') = 'aal2',
    false
  );
$$;
--> statement-breakpoint

CREATE OR REPLACE FUNCTION public.is_board_organiser(target_board uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.board_organisers bo
    WHERE bo.board_id = target_board AND bo.user_id = auth.uid()
  ) OR EXISTS (
    SELECT 1 FROM public.boards b
    WHERE b.id = target_board AND b.organiser_id = auth.uid()
  );
$$;
--> statement-breakpoint

CREATE OR REPLACE FUNCTION public.is_board_owner(target_board uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.boards b
    WHERE b.id = target_board AND b.organiser_id = auth.uid()
  ) OR EXISTS (
    SELECT 1 FROM public.board_organisers bo
    WHERE bo.board_id = target_board AND bo.user_id = auth.uid() AND bo.role = 'owner'
  );
$$;
--> statement-breakpoint

CREATE OR REPLACE FUNCTION public.is_company_member(target_company uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.company_members m
    WHERE m.company_id = target_company AND m.user_id = auth.uid()
  );
$$;
--> statement-breakpoint

CREATE OR REPLACE FUNCTION public.is_company_admin(target_company uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.company_members m
    WHERE m.company_id = target_company AND m.user_id = auth.uid() AND m.role = 'admin'
  );
$$;
--> statement-breakpoint

REVOKE ALL ON FUNCTION
  public.is_platform_reviewer(), public.is_board_organiser(uuid), public.is_board_owner(uuid),
  public.is_company_member(uuid), public.is_company_admin(uuid)
FROM anon, public;
--> statement-breakpoint

GRANT EXECUTE ON FUNCTION
  public.is_platform_reviewer(), public.is_board_organiser(uuid), public.is_board_owner(uuid),
  public.is_company_member(uuid), public.is_company_admin(uuid)
TO authenticated;
--> statement-breakpoint

-- ---------------------------------------------------------------------------
-- Policies (authenticated role only; anon gets nothing)
-- ---------------------------------------------------------------------------

-- users: your own row only
CREATE POLICY users_select_own ON public.users FOR SELECT TO authenticated
  USING (id = (SELECT auth.uid()));
--> statement-breakpoint
CREATE POLICY users_update_own ON public.users FOR UPDATE TO authenticated
  USING (id = (SELECT auth.uid())) WITH CHECK (id = (SELECT auth.uid()));
--> statement-breakpoint

-- companies: members read, admins edit (companies are created by the server in M4)
CREATE POLICY companies_select_member ON public.companies FOR SELECT TO authenticated
  USING (public.is_company_member(id));
--> statement-breakpoint
CREATE POLICY companies_update_admin ON public.companies FOR UPDATE TO authenticated
  USING (public.is_company_admin(id)) WITH CHECK (public.is_company_admin(id));
--> statement-breakpoint

-- company_members: members read, admins manage
CREATE POLICY company_members_select_member ON public.company_members FOR SELECT TO authenticated
  USING (public.is_company_member(company_id));
--> statement-breakpoint
CREATE POLICY company_members_insert_admin ON public.company_members FOR INSERT TO authenticated
  WITH CHECK (public.is_company_admin(company_id));
--> statement-breakpoint
CREATE POLICY company_members_update_admin ON public.company_members FOR UPDATE TO authenticated
  USING (public.is_company_admin(company_id)) WITH CHECK (public.is_company_admin(company_id));
--> statement-breakpoint
CREATE POLICY company_members_delete_admin ON public.company_members FOR DELETE TO authenticated
  USING (public.is_company_admin(company_id));
--> statement-breakpoint

-- people: company admins manage; organisers in the company can read (upcoming occasions)
CREATE POLICY people_select_member ON public.people FOR SELECT TO authenticated
  USING (public.is_company_member(company_id));
--> statement-breakpoint
CREATE POLICY people_insert_admin ON public.people FOR INSERT TO authenticated
  WITH CHECK (public.is_company_admin(company_id));
--> statement-breakpoint
CREATE POLICY people_update_admin ON public.people FOR UPDATE TO authenticated
  USING (public.is_company_admin(company_id)) WITH CHECK (public.is_company_admin(company_id));
--> statement-breakpoint
CREATE POLICY people_delete_admin ON public.people FOR DELETE TO authenticated
  USING (public.is_company_admin(company_id));
--> statement-breakpoint

-- boards: organisers and co-organisers read and edit; owner deletes;
-- company admins read their company's board list (not message contents); reviewers read.
CREATE POLICY boards_select ON public.boards FOR SELECT TO authenticated
  USING (
    public.is_board_organiser(id)
    OR (company_id IS NOT NULL AND public.is_company_admin(company_id))
    OR public.is_platform_reviewer()
  );
--> statement-breakpoint
CREATE POLICY boards_insert_own ON public.boards FOR INSERT TO authenticated
  WITH CHECK (
    organiser_id = (SELECT auth.uid())
    AND (company_id IS NULL OR public.is_company_member(company_id))
  );
--> statement-breakpoint
CREATE POLICY boards_update_organiser ON public.boards FOR UPDATE TO authenticated
  USING (public.is_board_organiser(id)) WITH CHECK (public.is_board_organiser(id));
--> statement-breakpoint
CREATE POLICY boards_delete_owner ON public.boards FOR DELETE TO authenticated
  USING (public.is_board_owner(id));
--> statement-breakpoint

-- board_organisers: organisers of the board read; the owner manages co-organisers
CREATE POLICY board_organisers_select ON public.board_organisers FOR SELECT TO authenticated
  USING (public.is_board_organiser(board_id));
--> statement-breakpoint
CREATE POLICY board_organisers_insert_owner ON public.board_organisers FOR INSERT TO authenticated
  WITH CHECK (public.is_board_owner(board_id));
--> statement-breakpoint
CREATE POLICY board_organisers_update_owner ON public.board_organisers FOR UPDATE TO authenticated
  USING (public.is_board_owner(board_id)) WITH CHECK (public.is_board_owner(board_id));
--> statement-breakpoint
CREATE POLICY board_organisers_delete_owner ON public.board_organisers FOR DELETE TO authenticated
  USING (public.is_board_owner(board_id));
--> statement-breakpoint

-- posts: board organisers read (contributors post through the server); reviewers read for the queue
CREATE POLICY posts_select ON public.posts FOR SELECT TO authenticated
  USING (public.is_board_organiser(board_id) OR public.is_platform_reviewer());
--> statement-breakpoint

-- contributions: no direct client access. Organisers only see "paid yes/no" (and an
-- amount when the contributor allows it) through the server; a masked view comes in M3.

-- gift_options and reminders: board organisers read
CREATE POLICY gift_options_select ON public.gift_options FOR SELECT TO authenticated
  USING (public.is_board_organiser(board_id));
--> statement-breakpoint
CREATE POLICY reminders_select ON public.reminders FOR SELECT TO authenticated
  USING (public.is_board_organiser(board_id));
--> statement-breakpoint

-- gift_orders: board organisers read; reviewers read for payout holds
CREATE POLICY gift_orders_select ON public.gift_orders FOR SELECT TO authenticated
  USING (public.is_board_organiser(board_id) OR public.is_platform_reviewer());
--> statement-breakpoint

-- audit_log and ai_calls: reviewers read; only the server writes
CREATE POLICY audit_log_select_reviewer ON public.audit_log FOR SELECT TO authenticated
  USING (public.is_platform_reviewer());
--> statement-breakpoint
CREATE POLICY ai_calls_select_reviewer ON public.ai_calls FOR SELECT TO authenticated
  USING (public.is_platform_reviewer());
