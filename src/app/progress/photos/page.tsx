import Link from "next/link";
import { AccountTheme } from "@/components/auth/account-theme";
import theme from "@/components/theme/app-theme.module.css";
import { DeletePhotoButton } from "@/components/photos/DeletePhotoButton";
import PhotoCompare from "@/components/progress/PhotoCompare";
import PhotoViewer from "@/components/progress/PhotoViewer";
import { PhotoUploadForm } from "@/components/photos/PhotoUploadForm";
import { AppNav } from "@/components/nav/AppNav";
import { requireUser } from "@/lib/auth/session";
import { formatBodyWeight, unitsFromRow } from "@/lib/units/convert";
import { kindLabel } from "@/lib/photos/kind";
import {
  signAvatar,
  signPhotos,
  type GalleryPhoto,
} from "@/lib/photos/gallery";
import { GALLERY_PAGE_SIZE, MAX_PHOTOS_PER_USER } from "@/lib/photos/limits";
import { prisma } from "@/lib/prisma";
import { getPhotoStorage } from "@/lib/storage";
import { sharedOrOwn } from "@/lib/exercises/visibility";

// Links expire, so build the page fresh on every visit.
export const dynamic = "force-dynamic";

const dateFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Toronto",
  dateStyle: "medium",
});

type SearchParams = Promise<{ show?: string | string[] }>;

// How many photos to show: a page at first, more after each "Show more".
export function photosToShow(value: string | string[] | undefined): number {
  const asked = Number(Array.isArray(value) ? value[0] : value);
  if (!Number.isInteger(asked)) return GALLERY_PAGE_SIZE;
  return Math.min(Math.max(asked, GALLERY_PAGE_SIZE), MAX_PHOTOS_PER_USER);
}

export default async function ProgressPhotosPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const user = await requireUser();
  const shown = photosToShow((await searchParams).show);
  const [profile, found, exercises] = await Promise.all([
    prisma.user.findUnique({
      where: { id: user.id },
      select: { image: true, weightUnit: true },
    }),
    prisma.progressPhoto.findMany({
      where: { userId: user.id },
      orderBy: { takenAt: "desc" },
      // One extra, to know whether there are more to show.
      take: shown + 1,
      select: {
        id: true,
        storageKey: true,
        takenAt: true,
        weightKg: true,
        note: true,
        kind: true,
        exercise: { select: { name: true } },
      },
    }),
    // What a form photo can be linked to (D39).
    prisma.exercise.findMany({
      where: sharedOrOwn(user.id), // the library and this user's own (D65)
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);
  const units = unitsFromRow(profile);
  const rows = found.slice(0, shown);
  const hasMore = found.length > shown;

  let photos: GalleryPhoto[] | null;
  let avatarUrl: string | null = null;
  try {
    const storage = getPhotoStorage();
    [photos, avatarUrl] = await Promise.all([
      signPhotos(rows, storage),
      signAvatar(user.id, profile?.image ?? null, storage),
    ]);
  } catch (error) {
    // Storage not set up or unreachable: the page shows a message and the icon.
    console.error("[photos] gallery: couldn't sign photo links", {
      userId: user.id,
      error,
    });
    photos = null;
  }

  return (
    <AccountTheme
      className={`${theme.appTheme} min-h-screen bg-background px-5 py-8 text-foreground sm:px-8 sm:py-12`}
    >
      <div className={`mx-auto max-w-7xl ${theme.readablePage}`}>
        <AppNav current="photos" name={user.name} avatarUrl={avatarUrl} />

        <section className="mb-8">
          <p className="text-xs font-semibold tracking-[0.14em] text-foreground/60 uppercase">
            Progress
          </p>
          <h1 className="mt-3 text-3xl font-semibold sm:text-4xl">
            Progress photos
          </h1>
          <p className="mt-3 text-sm text-foreground/70">
            Only you can see these. Each photo is stored privately, and you can
            keep up to {MAX_PHOTOS_PER_USER.toLocaleString("en-CA")} photos.
          </p>
        </section>

        <PhotoUploadForm weightUnit={units.weightUnit} exercises={exercises} />

        {photos !== null && (
          <PhotoCompare
            photos={photos.filter(
              (photo) =>
                rows.find((row) => row.id === photo.id)?.kind !== "FORM",
            )}
            weightUnit={units.weightUnit}
          />
        )}

        <section className="mt-10">
          {photos === null ? (
            <p role="alert" className="text-sm text-foreground/70">
              Photos can&apos;t be shown right now. Try again later.
            </p>
          ) : photos.length === 0 ? (
            <p className="text-sm text-foreground/70">
              No photos yet. Your first one becomes the starting point to
              compare against.
            </p>
          ) : (
            <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              {photos.map((photo) => {
                const row = rows.find((candidate) => candidate.id === photo.id);
                const label = row
                  ? kindLabel(row.kind, row.exercise?.name ?? null)
                  : null;
                return (
                  <li key={photo.id} className="grid gap-2">
                    <PhotoViewer photo={photo} weightUnit={units.weightUnit} />
                    <div className="text-xs text-foreground/70">
                      <p className="font-medium text-foreground">
                        {dateFormat.format(photo.takenAt)}
                        {photo.weightKg !== null &&
                          ` · ${formatBodyWeight(photo.weightKg, units.weightUnit)}`}
                      </p>
                      {label && <p className="mt-1">{label}</p>}
                      {photo.note && <p className="mt-1">{photo.note}</p>}
                    </div>
                    <DeletePhotoButton
                      photoId={photo.id}
                      takenOn={dateFormat.format(photo.takenAt)}
                    />
                  </li>
                );
              })}
            </ul>
          )}
          {photos !== null && hasMore && (
            <Link
              href={`/progress/photos?show=${shown + GALLERY_PAGE_SIZE}`}
              scroll={false}
              className="mt-6 inline-flex min-h-11 items-center border border-foreground/30 px-4 text-sm"
            >
              Show more photos
            </Link>
          )}
        </section>
      </div>
    </AccountTheme>
  );
}
