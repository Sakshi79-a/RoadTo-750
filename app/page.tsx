import Link from "next/link";
import { SamplePicker } from "@/components/SamplePicker.tsx";

export default function Home() {
  return (
    <>
      <section className="sign">
        <h1>Your credit score, turned into a to-do list.</h1>
        <p>Most apps show you a number. This one tells you what to pay, by which date, and what it saves you on a home loan.</p>
        <Link href="/start" className="button yellow">Use my own numbers</Link>
      </section>
      <section className="block">
        <h2>Or try it with a sample person</h2>
        <SamplePicker />
      </section>
    </>
  );
}
