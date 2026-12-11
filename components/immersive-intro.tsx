"use client";
import {useEffect, useRef, useState} from "react";
import {CirclePause, CirclePlay} from "lucide-react";
import MaltaScene from "./malta-world";
import {clampProgress, introPhases, maltaWorlds, type MaltaArea, type MaltaMotion} from "../lib/malta-motion";

export default function ImmersiveIntro({area}: {area: MaltaArea}) {
  const rootRef = useRef<HTMLElement>(null);
  const [paused, setPaused] = useState(false);
  // Quem já visitou (ou chega por um link direto) tem a abertura curta, de um ecrã; a preferência de movimento fica guardada.
  const [short, setShort] = useState(false);
  const motion = useRef<MaltaMotion>({progress: 0, pointerX: 0, pointerY: 0, reduced: false, paused: false});
  useEffect(() => {
    try {
      const off = localStorage.getItem("malta-motion") === "off";
      motion.current.paused = off;
      // localStorage só existe no browser: ler depois da hidratação evita diferenças com o HTML do servidor.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setPaused(off);
      setShort(!!localStorage.getItem("malta-visited") || /[?&](area|data)=/.test(location.search));
      localStorage.setItem("malta-visited", "1");
    } catch {}
  }, []);
  const world = maltaWorlds[area];
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    const measure = () => {
      frame = 0;
      const rect = root.getBoundingClientRect();
      const header = document.querySelector<HTMLElement>(".immersive-site > header");
      const top = header?.getBoundingClientRect().height || 90;
      root.style.setProperty("--masthead-height", top + "px");
      const reduced = preference.matches || motion.current.paused || root.dataset.short === "true";
      const progress = reduced
        ? 0
        : clampProgress((top - rect.top) / Math.max(1, rect.height - window.innerHeight + top));
      motion.current.progress = progress;
      const phases = introPhases(progress);
      root.style.setProperty("--journey", String(progress));
      root.style.setProperty("--first-opacity", String(phases.first));
      root.style.setProperty("--second-opacity", String(phases.second));
      root.style.setProperty("--first-y", phases.firstY + "px");
      root.style.setProperty("--second-y", phases.secondY + "px");
      root.dataset.chapter = progress < 0.45 ? "arrival" : "story";
      root.querySelectorAll<HTMLElement>(".scene-story").forEach((story, index) => {
        const visible = index === 0 ? phases.first > 0.1 : phases.second > 0.1;
        story.setAttribute("aria-hidden", String(!visible));
        const link = story.querySelector<HTMLAnchorElement>(".world-enter");
        if (link) link.tabIndex = visible ? 0 : -1;
      });
    };
    const queue = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    const syncPreference = () => {
      motion.current.reduced = preference.matches;
      root.dataset.reduced = String(preference.matches);
      queue();
    };
    const pointer = (event: PointerEvent) => {
      if (event.pointerType === "touch" || preference.matches || motion.current.paused) return;
      const rect = root.querySelector(".immersive-stage")!.getBoundingClientRect();
      motion.current.pointerX = Math.max(-1, Math.min(1, ((event.clientX - rect.left) / rect.width) * 2 - 1));
      motion.current.pointerY = Math.max(-1, Math.min(1, ((event.clientY - rect.top) / rect.height) * 2 - 1));
      root.style.setProperty("--pointer-x", String(motion.current.pointerX));
      root.style.setProperty("--pointer-y", String(motion.current.pointerY));
    };
    const resetPointer = () => {
      motion.current.pointerX = 0;
      motion.current.pointerY = 0;
      root.style.setProperty("--pointer-x", "0");
      root.style.setProperty("--pointer-y", "0");
    };
    const resize = new ResizeObserver(queue);
    resize.observe(root);
    const header = document.querySelector(".immersive-site > header");
    if (header) resize.observe(header);
    syncPreference();
    window.addEventListener("scroll", queue, {passive: true});
    window.addEventListener("resize", queue, {passive: true});
    root.addEventListener("pointermove", pointer, {passive: true});
    root.addEventListener("pointerleave", resetPointer);
    preference.addEventListener("change", syncPreference);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
      root.removeEventListener("pointermove", pointer);
      root.removeEventListener("pointerleave", resetPointer);
      preference.removeEventListener("change", syncPreference);
    };
  }, [area, short]);
  return (
    <section
      ref={rootRef}
      id="malta-intro"
      className="immersive-intro"
      data-paused={paused}
      data-short={short}
      aria-label="Bem-vindo à Malta"
    >
      <div className="immersive-stage">
        <div className="world-atmosphere" aria-hidden="true" />
        <div className="world-grid" aria-hidden="true" />
        <div className="world-wordmark" aria-hidden="true">
          MALTA
        </div>
        <div className="scene-fallback" aria-hidden="true">
          <svg viewBox="0 0 1080 1080">
            <path d="M83 776C159 430 418 304 578 304H661L645 400C734 336 831 304 908 304H997L911 776H758L817 479C693 534 622 647 586 776H417L479 479C353 534 284 646 245 776Z" />
          </svg>
        </div>
        <MaltaScene area={area} motion={motion} />
        <div className="world-topline">
          <span>SANTA GROUP / MALTA ROLEPLAY</span>
          <span>PORTUGAL · EUROPE/LISBON</span>
        </div>
        <div className="world-chapter" aria-hidden="true">
          <span className="chapter-arrival">ENTRA NA CIDADE</span>
          <span className="chapter-story">ESCREVE A TUA HISTÓRIA</span>
          <i />
        </div>
        <div className="scene-story scene-story--first" key={area + "first"}>
          <p className="world-kicker">
            <span /> {world.label} / Malta Roleplay
          </p>
          <h1>
            <span>{world.first[0]}</span>
            <span>{world.first[1]}</span>
            <em>{world.flourish}</em>
          </h1>
          <p className="world-description">{world.description}</p>
          <a className="world-enter" href="#malta-content">
            <span className="enter-orbit" aria-hidden="true" />
            {world.action}
          </a>
        </div>
        <div className="scene-story scene-story--second" key={area + "second"} aria-hidden="true">
          <p className="world-kicker">A tua cidade. A tua história.</p>
          <h2>
            <span>{world.second[0]}</span>
            <span>{world.second[1]}</span>
            <em>{world.secondFlourish}</em>
          </h2>
          <p className="world-description">{world.secondDescription}</p>
          <a className="world-enter" href="#malta-content" tabIndex={-1}>
            <span className="enter-orbit" aria-hidden="true" />
            {world.action}
          </a>
        </div>
        <div className="world-object-label" aria-hidden="true">
          <span>IDENTIDADE MALTA</span>
          <i />
          <span>FEITA PARA A NOSSA HISTÓRIA.</span>
        </div>
        <div className="world-bottomline">
          <span className="world-scroll" aria-hidden="true">
            <i />
            <span>EXPLORA COM O SCROLL</span>
          </span>
          <button
            type="button"
            className="motion-toggle"
            aria-pressed={paused}
            onClick={() => {
              const next = !paused;
              motion.current.paused = next;
              setPaused(next);
              window.dispatchEvent(new Event("resize"));
              try {
                localStorage.setItem("malta-motion", next ? "off" : "on");
              } catch {}
            }}
          >
            {paused ? <CirclePlay size={16} /> : <CirclePause size={16} />}
            {paused ? "Ativar movimento" : "Reduzir movimento"}
          </button>
        </div>
      </div>
    </section>
  );
}
