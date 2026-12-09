"use client";
import {useState} from "react";
import {X, BookOpen, Shuffle} from "lucide-react";
import {api} from "./access-panel";
import Modal from "./modal";
import {type AgendaEntry, type CatalogItem, suggestSchedule} from "../lib/schedule";
export default function CatalogPanel({
  entries,
  catalog,
  date,
  onCatalog,
  onSuggest,
  onMessage,
  disabled,
}: {
  entries: AgendaEntry[];
  catalog: CatalogItem[];
  date: string;
  onCatalog: (items: CatalogItem[]) => void;
  onSuggest: (items: AgendaEntry[]) => void;
  onMessage: (message: string) => void;
  disabled: boolean;
}) {
  const [show, setShow] = useState(false),
    [generate, setGenerate] = useState(false),
    [kind, setKind] = useState("event"),
    [name, setName] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [replace, setReplace] = useState(false);
  const reload = async () => {
    const d = await api("catalog");
    onCatalog(d.items);
  };
  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await api("catalog", {kind, name});
      setName("");
      await reload();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const toggle = async (item: CatalogItem) => {
    setBusy(true);
    setError("");
    try {
      await api("catalog", {id: item.id, enabled: !item.enabled}, "PATCH");
      await reload();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  function suggest() {
    const result = suggestSchedule(entries, catalog, date, replace);
    if (!result.added) {
      setError(
        "Não há nomes disponíveis para estes horários. Adiciona nomes ao catálogo ou escolhe substituir a programação.",
      );
      return;
    }
    onSuggest(result.entries);
    onMessage(
      "Sugestão preparada com " +
        result.added +
        " nomes. " +
        (result.unfilled ? result.unfilled + " horários ficaram vazios por falta de nomes distintos. " : "") +
        "Revê o rascunho e clica em Guardar alterações.",
    );
    setGenerate(false);
  }
  const titles = {event: "Eventos diários", large: "Eventos grandes", party: "Festas"};
  return (
    <>
      <div className="catalog-actions">
        <button
          onClick={() => {
            setShow(true);
            setError("");
          }}
          disabled={disabled}
        >
          <BookOpen size={17} />
          Catálogo de nomes
        </button>
        <button
          onClick={() => {
            setGenerate(true);
            setError("");
            setReplace(false);
          }}
          disabled={disabled}
        >
          <Shuffle size={17} />
          Sugerir cronograma
        </button>
      </div>
      {(show || generate) && (
        <Modal
          onClose={() => {
            setShow(false);
            setGenerate(false);
          }}
          labelledBy="catalog-title"
        >
          <section className="modal catalog-modal">
            <div className="modal-title">
              <h2 id="catalog-title">{generate ? "Sugerir cronograma" : "Catálogo de nomes"}</h2>
              <button
                aria-label="Fechar"
                onClick={() => {
                  setShow(false);
                  setGenerate(false);
                }}
              >
                <X />
              </button>
            </div>
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            {generate ? (
              <>
                <p className="access-description">
                  Distribui os nomes guardados por horários aleatórios de eventos e festas. Os eventos grandes
                  têm um catálogo próprio. Os assaltos mantêm-se.
                </p>
                <div className="catalog-counts">
                  {Object.entries(titles).map(([k, title]) => (
                    <span key={k}>
                      {title}: <b>{catalog.filter((i) => i.kind === k && i.enabled).length}</b>
                    </span>
                  ))}
                </div>
                <fieldset className="suggest-options">
                  <legend className="sr-only">Modo da sugestão</legend>
                  <label>
                    <input type="radio" name="mode" checked={!replace} onChange={() => setReplace(false)} />
                    Preencher apenas horários vazios
                  </label>
                  <label>
                    <input type="radio" name="mode" checked={replace} onChange={() => setReplace(true)} />
                    Substituir eventos e festas deste dia
                  </label>
                </fieldset>
                <p className="access-description">
                  A sugestão fica em rascunho. Não repete nomes no mesmo dia; horários sem nomes suficientes
                  ficam vazios. As imagens dos eventos grandes são adicionadas na edição.
                </p>
                <button
                  className="primary full-width"
                  onClick={suggest}
                  disabled={!catalog.some((i) => i.enabled)}
                >
                  Preparar sugestão
                </button>
              </>
            ) : (
              <>
                <p className="access-description">
                  Guarda os nomes que queres reutilizar. Os nomes de eventos e festas também entram aqui
                  quando guardas a agenda.
                </p>
                <form onSubmit={add}>
                  <label>
                    Categoria
                    <select value={kind} onChange={(e) => setKind(e.target.value)}>
                      {Object.entries(titles).map(([key, title]) => (
                        <option key={key} value={key}>
                          {title}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Nome
                    <input required maxLength={70} value={name} onChange={(e) => setName(e.target.value)} />
                  </label>
                  <button className="primary full-width" disabled={busy}>
                    Guardar nome
                  </button>
                </form>
                <div className="catalog-list">
                  {Object.entries(titles).map(([key, title]) => (
                    <section key={key}>
                      <h3>{title}</h3>
                      {catalog.filter((i) => i.kind === key).length === 0 ? (
                        <p>Sem nomes guardados.</p>
                      ) : (
                        catalog
                          .filter((i) => i.kind === key)
                          .map((item) => (
                            <div
                              className={"catalog-item " + (!item.enabled ? "inactive" : "")}
                              key={item.id}
                            >
                              <span>{item.name}</span>
                              <button disabled={busy} onClick={() => toggle(item)}>
                                {item.enabled ? "Desativar" : "Reativar"}
                              </button>
                            </div>
                          ))
                      )}
                    </section>
                  ))}
                </div>
              </>
            )}
          </section>
        </Modal>
      )}
    </>
  );
}
