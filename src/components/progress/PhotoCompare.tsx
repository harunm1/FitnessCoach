// Two progress photos side by side with the time between them and the weight change (D63, #195).
"use client";

import { useId, useState } from "react";
import type { GalleryPhoto } from "@/lib/photos/gallery";
import { comparePhotos } from "@/lib/photos/between";
import { photoAlt, photoCaption } from "@/lib/photos/label";
import type { WeightUnit } from "@/lib/units/convert";

const MIN_PHOTOS = 2;
const EXPIRED = "A photo link has expired. Reload the page to see it.";
const CHOOSE_DIFFERENT = "Choose two different photos.";
const selectClass =
  "min-h-11 w-full border border-foreground/30 bg-background px-3 text-sm";

type PhotoListProps = {
  label: string;
  photos: GalleryPhoto[];
  value: string;
  onChange: (value: string) => void;
  unit: WeightUnit;
};

// One list of photos, each named by its date and weight.
function PhotoList({ label, photos, value, onChange, unit }: PhotoListProps) {
  const id = useId();
  return (
    <div className="grid gap-1">
      <label className="text-sm font-medium" htmlFor={id}>
        {label}
      </label>
      <select
        className={selectClass}
        id={id}
        onChange={(event) => onChange(event.currentTarget.value)}
        value={value}
      >
        <option value="">Choose a photo</option>
        {photos.map((photo) => (
          <option key={photo.id} value={photo.id}>
            {photoCaption(photo, unit)}
          </option>
        ))}
      </select>
    </div>
  );
}

// Choosing both photos shows them earlier first, whichever list each was picked in.
export default function PhotoCompare({
  photos,
  weightUnit = "KG",
}: {
  photos: GalleryPhoto[];
  weightUnit?: WeightUnit; // what the user chose (D30)
}) {
  const [first, setFirst] = useState("");
  const [second, setSecond] = useState("");
  // Signed photo links expire after minutes; a failed image says so instead of staying blank.
  const [expired, setExpired] = useState(false);
  if (photos.length < MIN_PHOTOS) return null;

  const find = (value: string) =>
    photos.find((photo) => String(photo.id) === value);
  const a = find(first);
  const b = find(second);
  const same = a !== undefined && a === b;
  const result = a && b && !same ? comparePhotos(a, b, weightUnit) : null;

  return (
    <section aria-labelledby="compare-title" className="mt-10">
      <h2 className="m-0 text-lg font-semibold" id="compare-title">
        Compare two photos
      </h2>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <PhotoList
          label="Earlier photo"
          onChange={(value) => {
            setFirst(value);
            setExpired(false);
          }}
          photos={photos}
          unit={weightUnit}
          value={first}
        />
        <PhotoList
          label="Later photo"
          onChange={(value) => {
            setSecond(value);
            setExpired(false);
          }}
          photos={photos}
          unit={weightUnit}
          value={second}
        />
      </div>
      {/* Always on the page, so a screen reader announces what lands in it. */}
      <p className="mt-4 mb-0 min-h-5 text-sm font-medium" role="status">
        {result ? result.summary : same ? CHOOSE_DIFFERENT : ""}
        {result && expired ? ` ${EXPIRED}` : ""}
      </p>
      {result && (
        <div className="mt-3 grid grid-cols-2 gap-4">
          {[result.earlier, result.later].map((photo) => (
            <figure className="m-0 grid gap-1" key={photo.id}>
              {/* Signed links expire, so the image optimizer can't cache them. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                alt={photoAlt(photo, weightUnit)}
                className="aspect-[3/4] w-full border border-foreground/15 object-cover"
                onError={() => setExpired(true)}
                src={photo.url}
              />
              <figcaption className="text-xs text-foreground/70">
                {photoCaption(photo, weightUnit)}
              </figcaption>
            </figure>
          ))}
        </div>
      )}
    </section>
  );
}
