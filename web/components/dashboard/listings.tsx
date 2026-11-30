"use client";

import { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Check, Link2, Pencil, Plus, Tag } from "lucide-react";

import { useCopy } from "@/components/dashboard/address-chip";
import { PageHeader } from "@/components/dashboard/page-header";
import { useDashboard } from "@/components/dashboard/seller-context";
import { useTx } from "@/components/dashboard/tx-dialog";
import { Amount, EmptyState, Skeleton, field, mono } from "@/components/dashboard/ui";
import { ListingImage } from "@/components/fides/listing-image";
import { PRODUCT_PHOTOS } from "@/components/site/fragments/illustration";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { actions } from "@/lib/chain/write";
import { SITE_URL, duration, parseQusdc, qusdc, qusdcText } from "@/lib/format";
import type { ListingView } from "@/lib/types";
import { cn } from "@/lib/utils";

const DAY = 86_400;
const MIN_WINDOW = 300;
const MAX_WINDOW = 60 * DAY;
const presets = [
  { label: "1 day", seconds: DAY },
  { label: "3 days", seconds: 3 * DAY },
  { label: "7 days", seconds: 7 * DAY },
  { label: "14 days", seconds: 14 * DAY },
];
const bytes = (s: string) => new TextEncoder().encode(s).length;

/** Delivery window chips: 1 day, 3 days, 7 days, 14 days or Custom (minutes). Returns seconds or an error. */
function WindowPicker({
  initial,
  onChange,
}: {
  initial?: number;
  onChange: (seconds: number | null) => void;
}) {
  const preset = presets.find((p) => p.seconds === initial);
  const [choice, setChoice] = useState<number | "custom">(preset ? preset.seconds : initial ? "custom" : 3 * DAY);
  const [minutes, setMinutes] = useState(initial && !preset ? String(Math.round(initial / 60)) : "");

  const pick = (c: number | "custom", m = minutes) => {
    setChoice(c);
    if (c !== "custom") return onChange(c);
    const n = Number(m);
    onChange(Number.isInteger(n) && n * 60 >= MIN_WINDOW && n * 60 <= MAX_WINDOW ? n * 60 : null);
  };

  return (
    <fieldset className="grid gap-2">
      <legend className="mb-2 text-sm">Delivery window</legend>
      <div className="flex flex-wrap gap-2">
        {[...presets, { label: "Custom", seconds: "custom" as const }].map((p) => (
          <button
            key={p.label}
            type="button"
            aria-pressed={choice === p.seconds}
            onClick={() => pick(p.seconds)}
            className={cn(
              "h-11 rounded-full border px-4 text-sm transition-colors",
              choice === p.seconds ? "border-foreground bg-foreground text-background" : "border-border hover:bg-muted",
            )}
          >
            {p.label}
          </button>
        ))}
      </div>
      {choice === "custom" && (
        <div className="grid max-w-[220px] gap-1">
          <label className="grid gap-1 text-sm">
            Minutes
            <input
              inputMode="numeric"
              value={minutes}
              onChange={(e) => {
                setMinutes(e.target.value);
                pick("custom", e.target.value);
              }}
              aria-describedby="window-minutes-hint"
              className={field}
              placeholder="5"
            />
          </label>
          <span id="window-minutes-hint" className="text-xs text-muted-foreground">
            5 minutes to 60 days (86,400 minutes).
          </span>
        </div>
      )}
      <p className="text-xs text-muted-foreground">
        If you don&apos;t deliver in time, the buyer can claim the price back from your bond.
      </p>
    </fieldset>
  );
}

function NewListingDialog({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: () => void }) {
  const tx = useTx();
  const [title, setTitle] = useState("");
  const [price, setPrice] = useState("");
  const [window, setWindow] = useState<number | null>(3 * DAY);
  const [media, setMedia] = useState("");
  const [error, setError] = useState<string | null>(null);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const t = title.trim();
    const m = media.trim();
    const price6 = parseQusdc(price);
    if (!t) return setError("Give the listing a title.");
    if (bytes(t) > 80) return setError("Keep the title under 80 characters.");
    if (!price6) return setError("Enter a price in QUSDC, like 40 or 12.50.");
    if (!window) return setError("Pick a delivery window between 5 minutes and 60 days.");
    if (m && (!/^https?:\/\//i.test(m) || bytes(m) > 200))
      return setError("The image URL must start with https:// and be under 200 characters.");
    setError(null);
    onClose();
    tx.start({
      title: "Create listing",
      summary: [`${t}`, `${qusdcText(price6)} · delivered within ${duration(window)}`, "Buyers can order once your free bond covers it"],
      run: () => actions.createListing({ price6, deliveryWindow: window, title: t, media: m || undefined }),
      onDone: () => {
        setTitle("");
        setPrice("");
        setMedia("");
        onCreated();
      },
    });
  };

  return (
    <>
      <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
        <DialogContent className="max-h-[calc(100dvh-2rem)] gap-0 overflow-y-auto sm:max-w-[480px]">
          <DialogTitle className="text-lg font-normal tracking-[-0.01em]">New listing</DialogTitle>
          <DialogDescription className="mt-1 text-sm text-muted-foreground">
            The title can&apos;t change later, so a pay link always sells the same thing.
          </DialogDescription>
          <form onSubmit={submit} className="mt-5 grid gap-4" noValidate>
            <label className="grid gap-1 text-sm">
              Title
              <input value={title} onChange={(e) => setTitle(e.target.value)} className={field} maxLength={80} placeholder="Air Max 90, size 42" />
            </label>
            <label className="grid gap-1 text-sm">
              Price (QUSDC)
              <input value={price} onChange={(e) => setPrice(e.target.value)} inputMode="decimal" className={cn(field, mono)} placeholder="40.00" />
            </label>
            <WindowPicker onChange={setWindow} />
            <div className="grid gap-2">
              <label className="grid gap-1 text-sm">
                Image URL (optional)
                <input
                  value={media}
                  onChange={(e) => setMedia(e.target.value)}
                  inputMode="url"
                  className={field}
                  placeholder="https://…"
                />
              </label>
              <p className="text-xs text-muted-foreground">or pick a sample photo</p>
              <div className="flex flex-wrap gap-2">
                {PRODUCT_PHOTOS.map((photo) => {
                  // Absolute URL: other apps read the image straight from the chain.
                  const url = `${SITE_URL}/products/${photo.file}`;
                  const picked = media.trim() === url;
                  return (
                    <button
                      key={photo.file}
                      type="button"
                      aria-label={`Use sample photo: ${photo.label}`}
                      aria-pressed={picked}
                      onClick={() => setMedia(url)}
                      className={cn(
                        "size-12 shrink-0 overflow-hidden rounded-md border-2 transition-colors",
                        picked ? "border-foreground" : "border-transparent hover:border-border",
                      )}
                    >
                      <Image src={`/products/${photo.file}`} alt="" width={96} height={72} className="size-full object-cover" />
                    </button>
                  );
                })}
              </div>
              {media.trim() && (
                <ListingImage
                  listing={{
                    // Our own sample photos preview from this origin (SITE_URL may be another host in development).
                    media: media.trim().startsWith(`${SITE_URL}/products/`) ? media.trim().slice(SITE_URL.length) : media.trim(),
                    title: title.trim() || "Listing photo preview",
                  }}
                  className="w-40"
                />
              )}
            </div>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <Button type="submit" className="h-11">
              Create listing
            </Button>
          </form>
        </DialogContent>
      </Dialog>
      {tx.dialog}
    </>
  );
}

function EditDialog({ listing, onClose, onSaved }: { listing: ListingView; onClose: () => void; onSaved: () => void }) {
  const tx = useTx();
  const [price, setPrice] = useState(qusdc(listing.price6).replace(/,/g, ""));
  const [window, setWindow] = useState<number | null>(listing.deliveryWindow);
  const [error, setError] = useState<string | null>(null);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const price6 = parseQusdc(price);
    if (!price6) return setError("Enter a price in QUSDC, like 40 or 12.50.");
    if (!window) return setError("Pick a delivery window between 5 minutes and 60 days.");
    onClose();
    tx.start({
      title: `Edit listing #${listing.id}`,
      summary: [listing.title, `${qusdcText(price6)} · delivered within ${duration(window)}`, "Open orders keep their old terms"],
      run: () => actions.updateListing(listing.id, price6, window, listing.active),
      onDone: onSaved,
    });
  };

  return (
    <>
      <Dialog open onOpenChange={(o) => !o && onClose()}>
        <DialogContent className="max-h-[calc(100dvh-2rem)] gap-0 overflow-y-auto sm:max-w-[480px]">
          <DialogTitle className="text-lg font-normal tracking-[-0.01em]">Edit {listing.title}</DialogTitle>
          <DialogDescription className="mt-1 text-sm text-muted-foreground">Change the price or the delivery window.</DialogDescription>
          <form onSubmit={submit} className="mt-5 grid gap-4" noValidate>
            <label className="grid gap-1 text-sm">
              Price (QUSDC)
              <input value={price} onChange={(e) => setPrice(e.target.value)} inputMode="decimal" className={cn(field, mono)} />
            </label>
            <WindowPicker initial={listing.deliveryWindow} onChange={setWindow} />
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <Button type="submit" className="h-11">
              Save changes
            </Button>
          </form>
        </DialogContent>
      </Dialog>
      {tx.dialog}
    </>
  );
}

function ListingRow({ listing, onEdit, onChanged }: { listing: ListingView; onEdit: () => void; onChanged: () => void }) {
  const tx = useTx();
  const { copied, copy } = useCopy();
  const small = "inline-flex h-11 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-sm hover:bg-muted";

  return (
    <article className="group/card grid grid-cols-[88px_minmax(0,1fr)] gap-3 rounded-xl border border-border p-3 transition-colors duration-200 ease-out hover:border-foreground/25 sm:grid-cols-[120px_minmax(0,1fr)]">
      <ListingImage listing={listing} />
      <div className="grid min-w-0 content-start gap-1">
        <div className="flex items-start justify-between gap-2">
          <h3 className="min-w-0 truncate">{listing.title}</h3>
          <span className={cn(mono, "shrink-0 text-xs text-muted-foreground")}>#{listing.id}</span>
        </div>
        <p className="text-sm text-muted-foreground">
          <Amount value6={listing.price6} className="text-foreground" /> · {duration(listing.deliveryWindow)}
        </p>
        <p className="text-xs text-muted-foreground">
          {!listing.active ? "Paused: buyers can't order" : listing.covered ? "Taking orders" : "Bond full right now"}
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <button
            type="button"
            role="switch"
            aria-checked={listing.active}
            aria-label={`${listing.title} active`}
            onClick={() =>
              tx.start({
                title: listing.active ? "Pause listing" : "Turn listing on",
                summary: [listing.title, listing.active ? "Buyers can't order until you turn it back on" : "Buyers can order again"],
                run: () => actions.updateListing(listing.id, BigInt(listing.price6), listing.deliveryWindow, !listing.active),
                onDone: onChanged,
              })
            }
            className={cn(small, "pr-2")}
          >
            Active
            <span
              aria-hidden="true"
              className={cn(
                "relative h-5 w-9 rounded-full transition-colors",
                listing.active ? "bg-green" : "bg-border",
              )}
            >
              <span
                className={cn(
                  "absolute top-0.5 size-4 rounded-full bg-white shadow transition-[left]",
                  listing.active ? "left-[18px]" : "left-0.5",
                )}
              />
            </span>
          </button>
          <button type="button" onClick={() => void copy(`${SITE_URL}/pay/${listing.id}`)} className={small}>
            {copied ? <Check aria-hidden="true" className="size-4 text-green" /> : <Link2 aria-hidden="true" className="size-4" />}
            {copied ? "Copied" : "Copy pay link"}
          </button>
          <button type="button" onClick={onEdit} className={small}>
            <Pencil aria-hidden="true" className="size-4" />
            Edit
          </button>
        </div>
      </div>
      {tx.dialog}
    </article>
  );
}

/** Seller listings: grid, New listing dialog, active toggle, copy pay link, edit price and window. */
export function Listings({ openNew }: { openNew: boolean }) {
  const router = useRouter();
  const { listings, reload } = useDashboard();
  const [creating, setCreating] = useState(openNew);
  const [editing, setEditing] = useState<ListingView | null>(null);

  const closeNew = () => {
    setCreating(false);
    if (openNew) router.replace("/dashboard/listings");
  };

  return (
    <div className="grid gap-6">
      <PageHeader
        title="Listings"
        description="Each listing has its own pay link. Paste it in a chat or your bio."
        actions={
          <Button type="button" onClick={() => setCreating(true)} className="h-11">
            <Plus aria-hidden="true" />
            New listing
          </Button>
        }
      />

      {!listings ? (
        <div className="grid gap-3 md:grid-cols-2" aria-busy="true" aria-label="Loading listings">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-36 rounded-xl" />
          ))}
        </div>
      ) : listings.length === 0 ? (
        <EmptyState
          icon={Tag}
          title="No listings yet"
          body="Add what you sell with a price and a delivery window. Each one gets a pay link."
          action={
            <button type="button" onClick={() => setCreating(true)} className={cn(buttonVariants({ variant: "outline" }), "h-11")}>
              Add your first listing
            </button>
          }
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {listings.map((l) => (
            <ListingRow key={l.id} listing={l} onEdit={() => setEditing(l)} onChanged={reload} />
          ))}
        </div>
      )}

      <NewListingDialog open={creating} onClose={closeNew} onCreated={reload} />
      {editing && <EditDialog listing={editing} onClose={() => setEditing(null)} onSaved={reload} />}
    </div>
  );
}
