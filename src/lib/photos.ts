import "server-only";
import { AwsClient } from "aws4fetch";
import type { StaffSession } from "./auth";
import { withOrg, withProperty } from "./db";

export const MAX_PHOTOS = 12;
export const MAX_PHOTO_BYTES = 3_000_000;
export const PHOTO_TYPES = { "image/webp": "webp", "image/jpeg": "jpg", "image/png": "png" } as const;
export type PhotoType = keyof typeof PHOTO_TYPES;
export const PHOTO_KEY = /^p\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.(webp|jpg|png)$/;

export type Photo = { id: string; url: string; width: number; height: number; position: number; isCover: boolean };

function storage() {
  const endpoint = process.env.PHOTOS_S3_ENDPOINT;
  const bucket = process.env.PHOTOS_S3_BUCKET;
  const accessKeyId = process.env.PHOTOS_S3_ACCESS_KEY_ID;
  const secretAccessKey = process.env.PHOTOS_S3_SECRET_ACCESS_KEY;
  if (!endpoint || !bucket || !accessKeyId || !secretAccessKey) throw new Error("Photo storage is not configured");
  const client = new AwsClient({ accessKeyId, secretAccessKey, region: process.env.PHOTOS_S3_REGION ?? "eu-central-1", service: "s3" });
  return { client, base: `${endpoint.replace(/\/$/, "")}/${bucket}` };
}

export function photoUrl(key: string): string {
  return `/media/${key}`;
}

export async function readPhoto(key: string): Promise<Response> {
  const { client, base } = storage();
  return client.fetch(`${base}/${key}`);
}

function sniff(bytes: Uint8Array): PhotoType | null {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "image/png";
  if (String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP") return "image/webp";
  return null;
}

export async function listPhotos(propertyId: string, orgId?: string): Promise<Photo[]> {
  const run = async (tx: Parameters<Parameters<typeof withProperty>[1]>[0]) => {
    const rows = await tx<{ id: string; storage_key: string; width: number; height: number; position: number; cover_image: string }[]>`
      select ph.id, ph.storage_key, ph.width, ph.height, ph.position, p.cover_image
      from property_photos ph join properties p on p.id = ph.property_id
      where ph.property_id = ${propertyId}
      order by ph.position, ph.created_at`;
    return rows.map((r) => ({ id: r.id, url: photoUrl(r.storage_key), width: r.width, height: r.height, position: r.position, isCover: r.cover_image === photoUrl(r.storage_key) }));
  };
  return orgId ? withOrg(orgId, run, propertyId) : withProperty(propertyId, run);
}

export type UploadResult = { ok: true; photo: Photo } | { ok: false; error: string };

export async function uploadPhoto(
  session: StaffSession,
  propertyId: string,
  file: { bytes: Uint8Array<ArrayBuffer>; width: number; height: number },
): Promise<UploadResult> {
  if (file.bytes.byteLength === 0 || file.bytes.byteLength > MAX_PHOTO_BYTES) return { ok: false, error: "Photos must be under 3 MB after resizing." };
  const type = sniff(file.bytes);
  if (!type) return { ok: false, error: "Only JPEG, PNG or WebP photos can be added." };
  if (!Number.isInteger(file.width) || !Number.isInteger(file.height) || file.width < 200 || file.height < 200 || file.width > 4000 || file.height > 4000) {
    return { ok: false, error: "That photo is too small. Use one at least 200 pixels wide." };
  }

  const count = await withOrg(session.orgId, async (tx) => {
    const [row] = await tx<{ n: number; owned: boolean }[]>`
      select (select count(*)::int from property_photos where property_id = ${propertyId}) as n,
             exists (select 1 from properties where id = ${propertyId}) as owned`;
    return row.owned ? row.n : -1;
  });
  if (count < 0) return { ok: false, error: "Unknown property." };
  if (count >= MAX_PHOTOS) return { ok: false, error: `A property can have up to ${MAX_PHOTOS} photos. Delete one first.` };

  const key = `p/${propertyId}/${crypto.randomUUID()}.${PHOTO_TYPES[type]}`;
  const { client, base } = storage();
  const put = await client.fetch(`${base}/${key}`, {
    method: "PUT",
    body: file.bytes,
    headers: { "content-type": type, "cache-control": "public, max-age=31536000, immutable" },
  });
  if (!put.ok) throw new Error(`Photo storage refused the upload (${put.status})`);

  const photo = await withOrg(session.orgId, async (tx) => {
    const [row] = await tx<{ id: string; position: number }[]>`
      insert into property_photos (property_id, storage_key, content_type, width, height, bytes, position, created_by)
      values (${propertyId}, ${key}, ${type}, ${file.width}, ${file.height}, ${file.bytes.byteLength},
              (select coalesce(max(position) + 1, 0) from property_photos where property_id = ${propertyId}), ${session.userId})
      returning id, position`;
    const url = photoUrl(key);
    const [cover] = await tx<{ set: boolean }[]>`
      update properties set cover_image = ${url}
      where id = ${propertyId} and (cover_image = '' or cover_image not like '/media/%')
      returning true as set`;
    await tx`
      insert into audit_log (property_id, organization_id, user_id, action, target_type, target_id)
      values (${propertyId}, ${session.orgId}, ${session.userId}, 'photo_added', 'photo', ${row.id})`;
    return { id: row.id, url, width: file.width, height: file.height, position: row.position, isCover: !!cover?.set };
  }, propertyId);
  return { ok: true, photo };
}

export async function setCoverPhoto(session: StaffSession, propertyId: string, photoId: string): Promise<boolean> {
  return withOrg(session.orgId, async (tx) => {
    const rows = await tx`
      update properties p set cover_image = '/media/' || ph.storage_key
      from property_photos ph
      where ph.id = ${photoId} and ph.property_id = p.id and p.id = ${propertyId}
      returning p.id`;
    return rows.length > 0;
  }, propertyId);
}

export async function movePhoto(session: StaffSession, propertyId: string, photoId: string, direction: -1 | 1): Promise<boolean> {
  return withOrg(session.orgId, async (tx) => {
    const rows = await tx<{ id: string }[]>`select id from property_photos where property_id = ${propertyId} order by position, created_at`;
    const ids = rows.map((r) => r.id);
    const from = ids.indexOf(photoId);
    const to = from + direction;
    if (from < 0 || to < 0 || to >= ids.length) return false;
    [ids[from], ids[to]] = [ids[to], ids[from]];
    for (const [position, id] of ids.entries()) await tx`update property_photos set position = ${position} where id = ${id}`;
    return true;
  }, propertyId);
}

export async function deletePhoto(session: StaffSession, propertyId: string, photoId: string): Promise<boolean> {
  const key = await withOrg(session.orgId, async (tx) => {
    const [row] = await tx<{ storage_key: string }[]>`
      delete from property_photos where id = ${photoId} and property_id = ${propertyId} returning storage_key`;
    if (!row) return null;
    await tx`
      update properties set cover_image = coalesce(
        (select '/media/' || storage_key from property_photos where property_id = ${propertyId} order by position, created_at limit 1), '')
      where id = ${propertyId} and cover_image = ${photoUrl(row.storage_key)}`;
    await tx`
      insert into audit_log (property_id, organization_id, user_id, action, target_type, target_id)
      values (${propertyId}, ${session.orgId}, ${session.userId}, 'photo_deleted', 'photo', ${photoId})`;
    return row.storage_key;
  }, propertyId);
  if (!key) return false;
  const { client, base } = storage();
  await client.fetch(`${base}/${key}`, { method: "DELETE" }).catch(() => undefined);
  return true;
}
