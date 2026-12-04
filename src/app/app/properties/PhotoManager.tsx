"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { Icon } from "@/components/icons";
import { useUiLang } from "@/components/ui-lang-provider";
import { photoAction } from "../manage-actions";

type Photo = { id: string; url: string; width: number; height: number; isCover: boolean };

const MAX_EDGE = 1600;

async function prepare(file: File): Promise<{ blob: Blob; width: number; height: number }> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" } as ImageBitmapOptions);
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const encode = (type: string, quality: number) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
  let blob = await encode("image/webp", 0.8);
  if (!blob || blob.type !== "image/webp") blob = await encode("image/jpeg", 0.85);
  canvas.width = canvas.height = 0;
  if (!blob) throw new Error("encode");
  return { blob, width, height };
}

export function PhotoManager({ propertyId, photos, max }: { propertyId: string; photos: Photo[]; max: number }) {
  const router = useRouter();
  const { t } = useUiLang();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  const [pending, startTransition] = useTransition();
  const room = max - photos.length;

  async function upload(files: File[]) {
    setError("");
    const list = files.filter((f) => f.type.startsWith("image/")).slice(0, Math.max(0, room));
    if (files.length && !list.length) {
      setError(room <= 0 ? t("You already have {n} photos. Delete one to add another.", { n: max }) : t("Choose image files (JPEG, PNG or WebP)."));
      return;
    }
    setBusy({ done: 0, total: list.length });
    for (const [i, file] of list.entries()) {
      try {
        const { blob, width, height } = await prepare(file);
        const body = new FormData();
        body.append("file", blob, "photo");
        body.append("width", String(width));
        body.append("height", String(height));
        const res = await fetch(`/api/properties/${propertyId}/photos`, { method: "POST", body });
        if (!res.ok) {
          const data = (await res.json().catch(() => ({}))) as { error?: string };
          setError(data.error ? t(data.error) : t("That photo couldn't be added. Try again."));
        }
      } catch {
        setError(t("\"{name}\" couldn't be read. Try a JPEG or PNG photo.", { name: file.name }));
      }
      setBusy({ done: i + 1, total: list.length });
    }
    setBusy(null);
    if (files.length > list.length && room > 0) setError(t("Only {n} more photos fit. The rest weren't added.", { n: room }));
    router.refresh();
  }

  const act = (photoId: string, op: "cover" | "left" | "right" | "delete") => {
    if (op === "delete" && !window.confirm(t("Delete this photo? Guests will no longer see it."))) return;
    const form = new FormData();
    form.set("propertyId", propertyId);
    form.set("photoId", photoId);
    form.set("op", op);
    startTransition(async () => {
      await photoAction(form);
      router.refresh();
    });
  };

  return (
    <section className="card flex flex-col gap-4" data-testid="photo-manager" id="photos">
      <div className="flex flex-wrap items-baseline gap-2">
        <h2 className="h2 flex-1">{t("Photos")}</h2>
        <span className="text-[13px] muted">{t("{n} of {limit}", { n: photos.length, limit: max })}</span>
      </div>
      <p className="text-[13.5px] muted">{t("Guests see these when they open your check-in link. The cover also appears on your reception screen.")}</p>

      {photos.length > 0 && (
        <ul className={`photo-grid ${pending ? "opacity-70" : ""}`}>
          {photos.map((p, i) => (
            <li key={p.id} className="photo-tile" data-testid="photo-tile">
              <img src={p.url} alt={t("Property photo {n}", { n: i + 1 })} loading="lazy" width={p.width} height={p.height} />
              {p.isCover && <span className="photo-badge"><Icon name="star" className="ico-s" />{t("Cover")}</span>}
              <div className="photo-actions">
                {!p.isCover && (
                  <button type="button" onClick={() => act(p.id, "cover")} aria-label={t("Make this the cover photo")} title={t("Make cover")}><Icon name="star" className="ico-s" /></button>
                )}
                <button type="button" onClick={() => act(p.id, "left")} disabled={i === 0} aria-label={t("Move earlier")} title={t("Move earlier")}><Icon name="back" className="ico-s" /></button>
                <button type="button" onClick={() => act(p.id, "right")} disabled={i === photos.length - 1} aria-label={t("Move later")} title={t("Move later")}><Icon name="forward" className="ico-s" /></button>
                <button type="button" onClick={() => act(p.id, "delete")} aria-label={t("Delete photo")} title={t("Delete")} className="danger"><Icon name="trash" className="ico-s" /></button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {room > 0 && (
        <button
          type="button"
          className={`dropzone ${dragging ? "is-over" : ""}`}
          onClick={() => input.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            void upload(Array.from(e.dataTransfer.files));
          }}
          disabled={!!busy}
        >
          <span className="dz-ico"><Icon name="image" /></span>
          {busy ? (
            <span className="flex w-full max-w-[260px] flex-col items-center gap-2">
              <span className="font-medium">{t("Adding photo {n} of {total}…", { n: Math.min(busy.done + 1, busy.total), total: busy.total })}</span>
              <span className="meter w-full"><span style={{ width: `${(busy.done / busy.total) * 100}%` }} /></span>
            </span>
          ) : (
            <>
              <span className="font-medium">{t("Add photos of your property")}</span>
              <span className="text-[12.5px] muted">{t("Tap to choose, or drop them here · up to {n} more · resized automatically", { n: room })}</span>
            </>
          )}
        </button>
      )}
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/*"
        multiple
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        data-testid="photo-input"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = "";
          void upload(files);
        }}
      />
      {error && <div className="note n-bad" role="alert"><Icon name="alert" />{error}</div>}
    </section>
  );
}
