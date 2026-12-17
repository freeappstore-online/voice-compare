import { useEffect, useState } from "react";
import { initApp } from "@freeappstore/sdk";
import { Shell, type NavItem } from "@freeappstore/sdk/ui";
import { catalog } from "./data";
import { Icon } from "./controls";
import { Compare, type ComparePreferences } from "./Compare";
import { Models } from "./Models";
import { Research } from "./Research";
export const fas = initApp({ appId: "voice-compare" });
const nav: NavItem[] = [
  {
    label: "Compare",
    href: "/",
    title: "Compare voices",
    icon: (
      <Icon path="M9 18V5l12-2v13M9 8l12-2M9 18c0 2-6 4-6 1s6-3 6-1m12-2c0 2-6 4-6 1s6-3 6-1" />
    ),
  },
  {
    label: "Models",
    href: "/models",
    title: "Models & sources",
    icon: <Icon path="M4 4h7v7H4zM14 4h7v7h-7zM4 14h7v7H4zM14 14h7v7h-7z" />,
  },
  {
    label: "Research",
    href: "/research",
    title: "Public research",
    icon: <Icon path="M4 4h7l2 2h7v15h-7l-2-2H4zM12 7v11" />,
  },
];
export default function App() {
  const [path, setPath] = useState(location.pathname);
  const [languageId, setLanguageId] = useState(
    catalog.languages[0]?.id ?? "zh",
  );
  const [sampleId, setSampleId] = useState("");
  const [preferences, setPreferences] = useState<ComparePreferences>({
    rate: 1,
    filter: "all",
    voiceId: "",
  });
  useEffect(() => {
    const sync = () => setPath(location.pathname);
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);
  const navigate = (href: string) => {
    history.pushState(null, "", href);
    setPath(location.pathname);
  };
  return (
    <Shell
      app={fas}
      appName="Voice Compare"
      nav={nav}
      navPlacement="bottom"
      onNavigate={navigate}
      about="Listen side by side to fleet voices and public TTS demos, with source text and English translations. No account or API key needed. Samples keep their original sources and licenses."
    >
      <div className="mx-auto w-full max-w-6xl px-4 py-5 sm:px-6 sm:py-6">
        {path === "/models" ? (
          <Models />
        ) : path === "/research" ? (
          <Research />
        ) : (
          <Compare
            preferences={preferences}
            setPreferences={setPreferences}
            languageId={languageId}
            sampleId={sampleId}
            setLanguageId={setLanguageId}
            setSampleId={setSampleId}
          />
        )}
      </div>
    </Shell>
  );
}
