"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, message } from "@/lib/client.ts";
import { SAMPLES } from "@/lib/samples.ts";

export function SamplePicker() {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function open(sample: string) {
    setBusy(sample);
    setError("");
    try {
      const { id } = await api<{ id: string }>("POST", "/api/profiles", { sample });
      router.push(`/plan/${id}`);
    } catch (e) {
      setError(message(e));
      setBusy(null);
    }
  }

  return (
    <>
      <ul className="samples">
        {SAMPLES.map(({ id, blurb, profile }) => (
          <li key={id}>
            <button onClick={() => open(id)} disabled={busy !== null}>
              <span className="sample-score">{profile.score}</span>
              <span><strong>{busy === id ? "Opening…" : profile.name}</strong><br />{blurb}</span>
            </button>
          </li>
        ))}
      </ul>
      {error && <p className="error" role="alert">{error}</p>}
    </>
  );
}
