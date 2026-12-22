export default function ListingCover({ url, illustration, title }: {
  url: string | null | undefined;
  illustration?: boolean;
  title: string;
}) {
  if (!url) {
    return (
      <div aria-hidden className="mb-3 flex aspect-[4/3] items-center justify-center rounded-xl bg-mint-bg text-sm font-semibold text-muted">
        Chưa có ảnh
      </div>
    );
  }
  return (
    <figure className="relative mb-3">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url} alt={`Ảnh sách ${title}`} loading="lazy"
        className="aspect-[4/3] w-full rounded-xl object-cover" />
      {illustration && (
        <figcaption className="absolute bottom-2 left-2 rounded-full bg-petrol-deep/85 px-2.5 py-1 text-[11px] font-semibold text-white">
          Ảnh minh họa
        </figcaption>
      )}
    </figure>
  );
}
