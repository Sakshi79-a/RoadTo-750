import Link from "next/link";

export default function NotFound() {
  return (
    <section className="sign">
      <h1>This road doesn&apos;t go anywhere.</h1>
      <p>The plan you&apos;re looking for doesn&apos;t exist, or it was deleted.</p>
      <Link href="/" className="button yellow">Start again</Link>
    </section>
  );
}
