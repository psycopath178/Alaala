import { useState } from "react";

export default function ProductImage({ src, name }) {
  const [failedUrl, setFailedUrl] = useState(null);
  let validUrl = false;

  try {
    const url = new URL(src);
    validUrl = url.protocol === "http:" || url.protocol === "https:";
  } catch {
    // An empty or unfinished URL uses the placeholder.
  }

  if (!validUrl || failedUrl === src) {
    return (
      <div
        role="img"
        aria-label={`${failedUrl === src ? "Image unavailable" : "No image"} for ${name}`}
        className="flex h-16 w-16 shrink-0 items-center justify-center rounded border border-gray-300 bg-gray-100 p-1 text-center text-xs text-gray-600"
      >
        {failedUrl === src ? "Image unavailable" : "No image"}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={name}
      width="64"
      height="64"
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailedUrl(src)}
      className="h-16 w-16 shrink-0 rounded border border-gray-300 object-cover"
    />
  );
}
