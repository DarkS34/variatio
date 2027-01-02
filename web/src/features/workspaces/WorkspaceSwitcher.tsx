import { Check, ChevronDown, FolderPlus, Loader2, Shield } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { LANGUAGES, LANGUAGE_NAMES, useT } from "@/lib/i18n";
import { ROLE_LABEL_KEYS, useCanCreate } from "@/state/auth";
import { useCreateWorkspace, useSwitchWorkspace, useWorkspaces } from "@/state/queries";
import { cn } from "@/lib/utils";
import { usePromptLanguage } from "./promptLanguage";

/**
 * Which instance you are in, and how to get to another one.
 *
 * It sits in the header rather than in the account menu because it is not a setting: the
 * whole screen below it — graph, profile, bank, variants — belongs to the workspace this
 * names, and a header that does not say which subject you are editing is how somebody
 * rebuilds the wrong graph.
 */
export function WorkspaceSwitcher() {
  const { t } = useT();
  const listing = useWorkspaces();
  const switching = useSwitchWorkspace();
  const canCreate = useCanCreate();
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const holder = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const away = (event: MouseEvent) => {
      if (!holder.current?.contains(event.target as Node)) {
        setOpen(false);
        setCreating(false);
      }
    };
    document.addEventListener("mousedown", away);
    return () => document.removeEventListener("mousedown", away);
  }, [open]);

  // A subject whose access a teacher paused is no place to switch to: «Mis asignaturas»
  // lists it, closed, and this list leaves it out.
  const workspaces = (listing.data?.workspaces ?? []).filter((w) => !w.disabled);
  const active = workspaces.find((w) => w.active) ?? null;
  const close = () => {
    setCreating(false);
    setOpen(false);
  };
  if (listing.isLoading) return null;
  // WITH NOTHING TO SWITCH BETWEEN THE CONTROL IS NOT DRAWN, the separating rule with it.
  // It used to stand reading "Sin asignatura" with the create form as its whole menu, so a
  // new account was offered the same thing twice: here, and in the middle of the screen
  // `NoWorkspace` fills with it. Creating the first subject is the one thing there is to do
  // on that screen, so it is the screen that offers it; a header control whose only content
  // is the door the page already is, is a second door to one room.
  //
  // An ADMINISTRATOR is not in that state even with no membership of their own: the listing
  // carries every instance of the installation, so there is something to switch into and the
  // button stands, reading "Sin asignatura" until one is picked.
  if (workspaces.length === 0) return null;

  return (
    <>
      {/* The rule belongs to the switcher and not to the header: it separates the product's
          name from the subject's, so with no switcher there is nothing to separate. */}
      <span aria-hidden className="h-6 w-px shrink-0 bg-border" />
      <div
        className="relative shrink-0"
        ref={holder}
        onKeyDown={(event) => {
          if (event.key !== "Escape" || !open) return;
          event.stopPropagation();
          close();
          holder.current?.querySelector("button")?.focus();
        }}
      >
        {/* The control says what it is, INSIDE itself. The axis the header has no room on is
            the horizontal one — the flanks hold at their own min-content and the nav sits on
            the centre line between them, so every character added to that row moves the
            navigation sideways. Stacked inside, the caption costs the flank nothing: what
            sets the button's width is the caption, not the name.

            No `aria-labelledby`, and that is the point of the arrangement: with the caption
            inside, the button's own text names it, where pointing at the caption alone would
            throw the name away.

            The menu is anchored `top-full` rather than at a fixed offset, so it opens under
            whatever this block happens to be tall. */}
        <button
          onClick={() => setOpen((was) => !was)}
          aria-haspopup="menu"
          aria-expanded={open}
          title={
            active
              ? t("workspace.switcher.current", { name: active.name })
              : t("workspace.switcher.choose")
          }
          className={cn(
            "flex min-h-11 max-w-38 items-center gap-1.5 px-2.5 py-1 text-body transition-colors hover:bg-accent",
            open && "bg-accent",
          )}
        >
          {switching.isPending ? (
            <Loader2 className="size-3.5 shrink-0 animate-spin text-muted-foreground" />
          ) : null}
          <span className="min-w-0 flex-1 text-left">
            <span className="block truncate text-micro font-condensed uppercase leading-none text-muted-foreground">
              {t("workspace.switcher.label")}
            </span>
            <span className="mt-1 block truncate font-medium leading-tight">
              {active?.name ?? t("workspace.none")}
            </span>
          </span>
          <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" />
        </button>

        {open ? (
          <div
            role="menu"
            className="absolute -left-14 top-full z-40 mt-2 max-h-[70dvh] w-72 max-w-[calc(100vw-3rem)] overflow-y-auto border sm:left-0 rounded-inner bg-popover text-popover-foreground shadow-overlay"
          >
            <div className="max-h-72 overflow-y-auto p-1">
              {workspaces.map((workspace) => (
                <button
                  key={workspace.slug}
                  role="menuitem"
                  disabled={switching.isPending}
                  onClick={() => {
                    setOpen(false);
                    if (!workspace.active) switching.mutate(workspace.slug);
                  }}
                  className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-body transition-colors hover:bg-accent disabled:opacity-60"
                >
                  <Check
                    className={cn(
                      "size-3.5 shrink-0",
                      workspace.active ? "text-primary" : "opacity-0",
                    )}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">{workspace.name}</span>
                    <span className="block truncate font-mono text-small text-muted-foreground">
                      {workspace.slug}
                    </span>
                  </span>
                  {workspace.as_admin ? (
                    <Badge variant="secondary" className="shrink-0 gap-1">
                      <Shield className="size-3" />
                      {t("workspace.adminBadge")}
                    </Badge>
                  ) : workspace.role ? (
                    <Badge variant="outline" className="shrink-0">
                      {t(ROLE_LABEL_KEYS[workspace.role])}
                    </Badge>
                  ) : null}
                </button>
              ))}
            </div>

            {/* Creating is offered here, to a teacher, and renaming is NOT, and there is no
                owner-facing route left for it either: a workspace is named when it is created,
                and after that only an administrator renames it, from "Administración". What
                the name is worth is that everybody means the same instance by it. */}
            {canCreate ? <Separator /> : null}
            {!canCreate ? null : creating ? (
              <CreateForm onDone={close} />
            ) : (
              <div className="p-1">
                <button
                  role="menuitem"
                  onClick={() => setCreating(true)}
                  className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-body transition-colors hover:bg-accent"
                >
                  <FolderPlus className="size-4 text-muted-foreground" />
                  {t("ws.createOne")}
                </button>
              </div>
            )}
          </div>
        ) : null}
      </div>
    </>
  );
}

/**
 * A new workspace is a new instance: empty corpus, empty graph, empty bank.
 *
 * IT ASKS FOR THE SUBJECT'S NAME AND NOTHING ELSE. The slug used to be a second field,
 * pre-filled from the name and left editable on the argument that it is what the paths on
 * disk are named after and what `X-Workspace` carries — true, and none of it is a decision
 * a teacher naming their subject has any way to make. It is derived from the name now, the
 * way `NoWorkspace` has always derived it, and the switcher's own list is where anybody who
 * needs to see one reads it.
 *
 * A name that slugifies to nothing usable (under three characters, or all punctuation) is
 * refused on the PRESS and says so, rather than greying the button out while somebody is
 * still typing the first letter.
 */
function CreateForm({ onDone }: { onDone: () => void }) {
  const { t } = useT();
  const create = useCreateWorkspace();
  const [name, setName] = useState("");
  // Whether the form has been submitted once: the error only appears after a press.
  const [touched, setTouched] = useState(false);
  // What the model will be instructed in throughout this instance's whole construction.
  // It defaults to what the person reads because that is the common case, and it is asked
  // HERE because it cannot be asked later: see `api.createWorkspace`.
  const [language, setLanguage] = usePromptLanguage();

  const slug = slugify(name);
  const valid = /^[a-z0-9][a-z0-9-]{1,62}[a-z0-9]$/.test(slug);

  return (
    <form
      className="space-y-2 p-3"
      onSubmit={(event) => {
        event.preventDefault();
        setTouched(true);
        if (valid)
          create.mutate({ slug, name: name.trim(), language }, { onSuccess: onDone });
      }}
    >
      <Input
        autoFocus
        aria-label={t("workspace.name")}
        placeholder={t("workspace.name.placeholder")}
        value={name}
        onChange={(event) => setName(event.target.value)}
      />
      <div className="flex flex-col gap-1">
        <span className="text-small text-muted-foreground">{t("workspace.language.title")}</span>
        <div role="group" aria-label={t("workspace.language.title")} className="flex gap-1">
          {LANGUAGES.map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setLanguage(option)}
              aria-pressed={language === option}
              className={cn(
                "rounded-md h-8 flex-1 border text-small font-medium transition-colors",
                language === option
                  ? "border-ink bg-ink text-ink-foreground"
                  : "border-border bg-card hover:bg-accent/60",
              )}
            >
              {LANGUAGE_NAMES[option]}
            </button>
          ))}
        </div>
        <span className="text-small text-muted-foreground">
          {t("workspace.language.onlyAtCreation")}
        </span>
      </div>

      {create.isError ? (
        <p className="text-small text-destructive">{(create.error as Error).message}</p>
      ) : touched && !valid ? (
        <p className="text-small text-destructive">{t("workspace.nameRequired")}</p>
      ) : (
        <p className="text-small text-muted-foreground">{t("workspace.startsEmpty")}</p>
      )}
      <div className="flex gap-2">
        <Button type="submit" size="sm" className="flex-1" disabled={create.isPending}>
          {create.isPending ? <Loader2 className="size-4 animate-spin" /> : <FolderPlus />}
          {t("common.create")}
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={onDone}>
          {t("common.cancel")}
        </Button>
      </div>
    </form>
  );
}

function slugify(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}
