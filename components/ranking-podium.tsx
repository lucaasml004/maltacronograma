import {Crown, Medal, Trophy} from "lucide-react";
import {podiumGroups, type RankingEntry} from "../lib/rankings";
export default function RankingPodium({
  entries,
  label,
  loading = false,
  ordinal = false,
  showLogos = false,
}: {
  entries: RankingEntry[];
  label: string;
  loading?: boolean;
  ordinal?: boolean;
  showLogos?: boolean;
}) {
  const groups = podiumGroups(entries, ordinal);
  return (
    <section className="orgs-podium" aria-label={"Pódio de " + label} aria-busy={loading}>
      <div className="podium-caption">
        <Trophy size={17} aria-hidden="true" />
        <span>TOP 3 · {label}</span>
      </div>
      <div className="podium-places">
        {groups.map(({position, entries: winners}) => {
          const Icon = position === 1 ? Crown : Medal;
          return (
            <article
              key={position}
              className={"podium-place podium-place--" + position}
              data-empty={!winners.length}
            >
              <div className="podium-card">
                {showLogos &&
                  (winners[0]?.logo ? (
                    <img
                      className="podium-logo"
                      src={winners[0].logo}
                      alt={"Logótipo de " + winners[0].faction}
                    />
                  ) : (
                    <span className="podium-logo podium-logo--empty" aria-hidden="true">
                      {position}
                    </span>
                  ))}
                <span className="podium-medal">
                  <Icon size={position === 1 ? 30 : 24} aria-hidden="true" />
                </span>
                <h3>{position}.º lugar</h3>
                {loading ? (
                  <p className="podium-pending">A carregar…</p>
                ) : winners.length ? (
                  <>
                    <ul>
                      {winners.map((entry) => (
                        <li key={entry.id}>{entry.faction}</li>
                      ))}
                    </ul>
                    <strong className="podium-points">
                      {winners[0].points.toLocaleString("pt-PT")} <small>pontos</small>
                    </strong>
                    {winners.length > 1 && (
                      <span className="podium-tie">Empate · {winners.length} facções</span>
                    )}
                  </>
                ) : (
                  <p className="podium-pending">Por conquistar</p>
                )}
              </div>
              <div className="podium-step" aria-hidden="true">
                <span>{position}</span>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
