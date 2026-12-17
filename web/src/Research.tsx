import { Card, PageHeader } from "@freeappstore/sdk/ui";
const research = [
  {
    name: "Open TTS Leaderboard",
    description:
      "Compare published speech accuracy and inference measurements across languages. Select the language you need. Accuracy scores do not measure every aspect of naturalness.",
    url: "https://huggingface.co/spaces/hf-audio/open_tts_leaderboard",
  },
  {
    name: "TTS Arena",
    description:
      "Blind listening comparisons and public human preference rankings. Select your language: the main board uses English prompts. Voting requires an eligible Hugging Face account.",
    url: "https://huggingface.co/spaces/TTS-AGI/TTS-Arena-V2",
  },
  {
    name: "CN-NewsTTS Bench",
    description:
      "Chinese pronunciation research focused on challenging news text, numbers, symbols and mixed language input. Useful when those cases matter to your app.",
    url: "https://github.com/Jayden-X-L/cn-news-tts-bench/blob/main/README.en.md",
  },
];
export function Research() {
  return (
    <div className="grid gap-5">
      <div className="sr-only">
        <PageHeader title="Public research" />
      </div>
      <p className="text-sm text-muted">
        Use existing research to narrow your shortlist, then listen to the
        voices that suit your product.
      </p>
      {research.map((r) => (
        <Card key={r.name}>
          <h2 className="text-xl font-bold">{r.name}</h2>
          <p className="my-3 text-sm leading-relaxed text-muted">
            {r.description}
          </p>
          <a
            href={r.url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-4"
          >
            Open comparison ↗
          </a>
        </Card>
      ))}
      <p className="text-sm text-muted">
        A model’s voice, pronunciation front end, quantization, speed and
        runtime can all change the result. Public benchmarks may use different
        settings from the recordings here. No new benchmark scores are claimed.
      </p>
    </div>
  );
}
