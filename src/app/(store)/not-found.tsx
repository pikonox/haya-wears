import Link from "next/link";

export default function NotFound() {
  return (
    <div className="wrap py-20 text-center md:py-28">
      <h1 className="text-6xl italic md:text-7xl">This page slipped away</h1>
      <p className="mx-auto mt-5 max-w-md text-lg text-ink-soft">
        The link is old or the piece has sold out for good. The rest of the collection is still here.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href="/shop" className="btn btn-rose">
          Browse the shop
        </Link>
        <Link href="/" className="btn btn-line">
          Go to the home page
        </Link>
      </div>
    </div>
  );
}
