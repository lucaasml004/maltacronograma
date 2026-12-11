export type MaltaArea = "schedule" | "raids" | "rankings" | "staff";
export type MaltaMotion = {
  progress: number;
  pointerX: number;
  pointerY: number;
  reduced: boolean;
  paused: boolean;
};
export const maltaWorlds = {
  staff: {
    label: "Staff", accent: "#68e0ce", glow: "#c2fff0",
    first: ["QUEM FAZ", "ACONTECER."], flourish: "A equipa.",
    second: ["DEDICAÇÃO", "QUE CONTA."], secondFlourish: "Todos os dias.",
    description: "Conhece os staffs e acompanha o trabalho de cada pasta da Malta.",
    secondDescription: "Assiduidade, recrutamento e os indicadores de cada equipa. Consulta a classificação mensal.",
    action: "Explorar o staff", trail: "EQUIPA · PRINCÍPIOS · RECONHECIMENTO",
  },
  schedule: {
    label: "Interação",
    accent: "#ff315b",
    glow: "#ff86ac",
    first: ["A CIDADE", "NÃO PARA."],
    flourish: "Vive-a.",
    second: ["A PRÓXIMA", "HISTÓRIA?"],
    secondFlourish: "É tua.",
    description: "Encontros, festas e momentos que ficam. A tua próxima história começa na Malta.",
    secondDescription: "Escolhe o teu momento. Consulta o cronograma e encontra o que acontece hoje.",
    action: "Explorar cronograma",
    trail: "EVENTOS · FESTAS · HISTÓRIAS",
  },
  raids: {
    label: "Assaltos",
    accent: "#ff5736",
    glow: "#ffa080",
    first: ["CADA", "CONFRONTO."],
    flourish: "Conta.",
    second: ["O LUGAR.", "A HORA."],
    secondFlourish: "O teu lado.",
    description: "Duas facções. Um encontro marcado. O próximo confronto já tem o seu lugar.",
    secondDescription: "Consulta os horários, as facções e os rádios. Entra no confronto com tudo preparado.",
    action: "Consultar assaltos",
    trail: "FACÇÕES · CONFRONTOS · TERRITÓRIO",
  },
  rankings: {
    label: "ORGs",
    accent: "#b59aff",
    glow: "#e4b7ff",
    first: ["UM NOME.", "UMA MARCA."],
    flourish: "A tua.",
    second: ["CONQUISTA", "O TEU LUGAR."],
    secondFlourish: "Na Malta.",
    description: "Cada facção escreve a sua história. Acompanha os pontos, as guerras e a classificação.",
    secondDescription: "ORGs e Assaltos, cada equipa na sua área. Os resultados oficiais, num só lugar.",
    action: "Ver classificações",
    trail: "FACÇÕES · GUERRAS · CLASSIFICAÇÃO",
  },
} as const;
export const clampProgress = (value: number) =>
  Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0;
export function smoothStep(start: number, end: number, value: number) {
  const t = clampProgress((value - start) / (end - start));
  return t * t * (3 - 2 * t);
}
export function introPhases(progress: number) {
  const p = clampProgress(progress);
  return {
    first: 1 - smoothStep(0.18, 0.4, p),
    second: smoothStep(0.5, 0.72, p),
    firstY: -smoothStep(0.12, 0.42, p) * 70,
    secondY: (1 - smoothStep(0.48, 0.76, p)) * 70,
  };
}
// Trajetória do símbolo: scroll nativo e interpolação independente da taxa de frames.
export function getMaltaPose(progress: number, area: MaltaArea, compact: boolean) {
  const p = clampProgress(progress),
    travel = smoothStep(0.2, 0.8, p),
    orbit = Math.sin(p * Math.PI);
  const tilt = area === "raids" ? 0.12 : area === "rankings" ? -0.1 : 0;
  return {
    x: compact ? 0 : 3.25 - travel * 6.5,
    y: compact ? -2.15 : 0.1 + orbit * 0.35,
    z: orbit * 0.8,
    rotateX: -0.1 + Math.sin(p * Math.PI * 2) * 0.16,
    rotateY: -0.52 + travel * Math.PI * 2 + tilt,
    rotateZ: -0.11 + travel * 0.26 + tilt,
    scale: compact ? 0.58 : 1.03 + orbit * 0.09,
    cameraX: compact ? 0 : orbit * 0.4,
    cameraY: compact ? 0.35 : 0.55 + orbit * 0.55,
    cameraZ: compact ? 14.5 : 14.2 - orbit * 1.1,
    haloX: 0.55 + p * 0.6,
    haloY: 0.25 + p * 0.9,
  };
}
