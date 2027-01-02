import { Archive, ArrowLeft, Search } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadError } from "@/components/ui/load-error";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { SectionHeader } from "@/components/Sections";
import { GenerationCard } from "@/consumers/generation/GenerationsPanel";
import { useT } from "@/lib/i18n";
import type { AdminWorkspace } from "@/lib/types";
import { useAdminWorkspaceGenerations } from "@/state/queries";

const PAGE = 30;

/**
 * Every exercise generated in one workspace, whoever wrote it, for the administrator.
 *
 * Read-only on purpose: deleting an exercise or generating more like it stays with its
 * author, on "Mi perfil". The rows are drawn with the workspace's own profile, which the
 * endpoint sends, because the administrator need not be a member of it.
 */
export function WorkspaceGenerations({
  workspace,
  onBack,
}: {
  workspace: AdminWorkspace;
  onBack: () => void;
}) {
  const { t } = useT();
  const [author, setAuthor] = useState("");
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [offset, setOffset] = useState(0);
  const [open, setOpen] = useState<string | null>(null);

  const listing = useAdminWorkspaceGenerations(workspace.slug, {
    author: author ? Number(author) : undefined,
    q: search || undefined,
    limit: PAGE,
    offset,
  });
  const rows = listing.data?.generations ?? [];
  const total = listing.data?.total ?? 0;
  const profile = listing.data?.profile ?? null;
  const filtered = Boolean(author || search);

  return (
    <div className="space-y-7">
      <div className="space-y-3">
        <Button variant="ghost" size="sm" onClick={onBack}>
          <ArrowLeft />
          {t("wsgen.back")}
        </Button>
        <SectionHeader
          title={
            <>
              {t("wsgen.title", { name: workspace.name })}{" "}
              <span className="nums text-body text-muted-foreground">{total}</span>
            </>
          }
          description={t("wsgen.readOnly")}
        />
      </div>

      <div className="flex flex-wrap items-end gap-2">
        <div className="w-full min-w-0 space-y-1 sm:w-auto">
          <Label htmlFor="wsgen-author">{t("wsgen.author")}</Label>
          <Select
            id="wsgen-author"
            value={author}
            className="w-full sm:w-56"
            onChange={(event) => {
              setAuthor(event.target.value);
              setOffset(0);
            }}
          >
            <option value="">{t("wsgen.allAuthors")}</option>
            {(listing.data?.authors ?? []).map((account) => (
              <option key={account.id} value={account.id}>
                {account.username}
              </option>
            ))}
          </Select>
        </div>
        <form
          className="flex min-w-0 basis-full items-center gap-2 sm:min-w-56 sm:flex-1"
          onSubmit={(event) => {
            event.preventDefault();
            setSearch(query.trim());
            setOffset(0);
          }}
        >
          <Input
            aria-label={t("generations.search")}
            placeholder={t("generations.search.placeholder")}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <Button type="submit" variant="outline">
            <Search />
            {t("common.search")}
          </Button>
        </form>
      </div>

      {listing.isError ? (
        <LoadError
          title={t("wsgen.unreadable")}
          error={listing.error}
          onRetry={() => listing.refetch()}
        />
      ) : listing.isLoading ? (
        <Skeleton className="h-64" />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={<Archive className="size-6" />}
          title={filtered ? t("generations.noMatch") : t("generations.empty")}
        />
      ) : (
        <div className="space-y-7">
          {rows.map((row) => (
            <GenerationCard
              key={row.id}
              row={row}
              profile={profile}
              expanded={open === row.id}
              onToggle={() => setOpen(open === row.id ? null : row.id)}
              showAuthor
            />
          ))}
          {total > PAGE ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={offset === 0 || listing.isFetching}
                onClick={() => setOffset(Math.max(0, offset - PAGE))}
              >
                {t("wsgen.previous")}
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={offset + PAGE >= total || listing.isFetching}
                onClick={() => setOffset(offset + PAGE)}
              >
                {t("wsgen.next")}
              </Button>
              <span className="text-small nums text-muted-foreground">
                {t("wsgen.range", {
                  from: offset + 1,
                  to: Math.min(offset + PAGE, total),
                  total,
                })}
              </span>
              {listing.isFetching ? <Spinner /> : null}
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
