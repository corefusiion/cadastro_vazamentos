// Modo de simulação/teste: 50 cadastros fictícios, realistas e variados,
// para validar visualmente dashboard, tabela de cadastros e mapa
// populados. Todos nascem marcados como SIMULAÇÃO (campo `simulacao`),
// com OS/matrícula fictícias e coordenadas plausíveis na região de
// Salvador e Lauro de Freitas/BA — e podem ser removidos em bloco sem
// tocar nos cadastros reais. Geração determinística (semente fixa).

export interface DemandaSimulacao {
  ordemServico: string;
  matriculaSS: string;
  dataServico: string;
  equipe: string;
  municipio: string;
  bairro: string;
  logradouro: string;
  numeroRef: string;
  referencia: string;
  tipoServico: string;
  material: string;
  diametroMm: number;
  trechoM: number;
  pavimento: string;
  zona: string;
  lat: number;
  lon: number;
  pecasTipos: string[];
}

interface BairroSim {
  bairro: string;
  municipio: string;
  zona: string;
  lat: number;
  lon: number;
  ruas: string[];
}

const BAIRROS: BairroSim[] = [
  { bairro: "Costa Azul", municipio: "Salvador/BA", zona: "ZA 41", lat: -12.997, lon: -38.446, ruas: ["Rua Mons. Gaspar Sadoc", "Rua Arthur de Azevedo Machado", "Rua José Peroba", "Av. Magalhães Neto"] },
  { bairro: "Pituba", municipio: "Salvador/BA", zona: "ZA 41", lat: -12.999, lon: -38.457, ruas: ["Av. Manoel Dias da Silva", "Rua Ceará", "Rua Piauí", "Av. Paulo VI"] },
  { bairro: "Amaralina", municipio: "Salvador/BA", zona: "ZA 41", lat: -13.005, lon: -38.463, ruas: ["Rua Visconde de Itaborahy", "Av. Amaralina", "Rua Oswaldo Cruz"] },
  { bairro: "Rio Vermelho", municipio: "Salvador/BA", zona: "ZA 40", lat: -13.01, lon: -38.487, ruas: ["Rua Oswaldo Cruz", "Rua do Canal", "Av. Cardeal da Silva"] },
  { bairro: "Brotas", municipio: "Salvador/BA", zona: "ZA 38", lat: -12.985, lon: -38.495, ruas: ["Av. Dom João VI", "Rua Cosme de Farias", "Ladeira do Acupe"] },
  { bairro: "Liberdade", municipio: "Salvador/BA", zona: "ZA 37", lat: -12.961, lon: -38.489, ruas: ["Estrada da Liberdade", "Rua Lima e Silva", "Rua Pero Vaz"] },
  { bairro: "Federação", municipio: "Salvador/BA", zona: "ZA 39", lat: -12.997, lon: -38.503, ruas: ["Rua Caetano Moura", "Av. Anita Garibaldi", "Rua das Hortênsias"] },
  { bairro: "Cabula", municipio: "Salvador/BA", zona: "ZA 35", lat: -12.949, lon: -38.457, ruas: ["Estrada das Barreiras", "Rua Silveira Martins", "Av. Ulysses Guimarães"] },
  { bairro: "Pernambués", municipio: "Salvador/BA", zona: "ZA 36", lat: -12.961, lon: -38.451, ruas: ["Rua Thomaz Gonzaga", "Av. Tancredo Neves", "Rua Numa Pompílio Bittencourt"] },
  { bairro: "Cajazeiras", municipio: "Salvador/BA", zona: "ZA 30", lat: -12.893, lon: -38.413, ruas: ["Estrada do Coqueiro Grande", "Av. Eng. Raymundo Carlos Nery", "Rua Deputado Herculano Menezes"] },
  { bairro: "Mussurunga", municipio: "Salvador/BA", zona: "ZA 28", lat: -12.917, lon: -38.372, ruas: ["Av. Paralela", "Rua Professor Plínio Garcez de Sena", "Setor C"] },
  { bairro: "São Cristóvão", municipio: "Salvador/BA", zona: "ZA 27", lat: -12.915, lon: -38.355, ruas: ["Av. Aliomar Baleeiro", "Rua São Cristóvão", "Av. Dorival Caymmi"] },
  { bairro: "Itapuã", municipio: "Salvador/BA", zona: "ZA 26", lat: -12.953, lon: -38.358, ruas: ["Av. Dorival Caymmi", "Rua da Música", "Av. Octávio Mangabeira"] },
  { bairro: "Stella Maris", municipio: "Salvador/BA", zona: "ZA 25", lat: -12.947, lon: -38.337, ruas: ["Alameda Praia de Guarapari", "Rua Capitão Melo", "Av. Mãe Stella de Oxóssi"] },
  { bairro: "Centro", municipio: "Lauro de Freitas/BA", zona: "ZA 22", lat: -12.894, lon: -38.327, ruas: ["Av. Santos Dumont", "Rua Euvaldo Santos Leite", "Av. Brigadeiro Alberto Costa Matos"] },
  { bairro: "Vilas do Atlântico", municipio: "Lauro de Freitas/BA", zona: "ZA 21", lat: -12.895, lon: -38.315, ruas: ["Av. Praia de Itapuã", "Rua Praia de Ondina", "Av. Luiz Tarquínio Pontes"] },
  { bairro: "Ipitanga", municipio: "Lauro de Freitas/BA", zona: "ZA 22", lat: -12.918, lon: -38.318, ruas: ["Av. Amarílio Thiago dos Santos", "Rua Direta de Ipitanga", "Av. Gerino de Souza Filho"] },
  { bairro: "Buraquinho", municipio: "Lauro de Freitas/BA", zona: "ZA 21", lat: -12.888, lon: -38.302, ruas: ["Rua Carlos Conceição", "Av. Fortaleza", "Rua da Mangueira"] },
];

const SERVICOS: [string, number][] = [
  ["Correção de vazamento", 0.58],
  ["Substituição de rede", 0.2],
  ["Extensão de rede", 0.12],
  ["Ligação nova", 0.06],
  ["Instalação de registro/válvula", 0.04],
];

const REDES: [number, string][] = [
  [50, "PVC"],
  [63, "PEAD"],
  [75, "PVC"],
  [85, "PVC"],
  [100, "PVC"],
  [110, "PEAD"],
  [150, "VINILFER"],
  [40, "PEAD"],
];

const EQUIPES = ["310-A", "310-B", "311-A", "312-A", "315-C", "320-A"];
const PAVIMENTOS = ["ASFALTO", "ASFALTO", "ASFALTO", "PARALELEPÍPEDO", "PASSEIO", "CONCRETO"];
const REFERENCIAS = [
  "Em frente ao imóvel de referência",
  "Esquina com a transversal",
  "Próximo ao ponto de ônibus",
  "Ao lado da padaria",
  "Em frente à escola municipal",
  "Próximo ao poste de iluminação",
  "Fundos do mercado",
  "",
];
const PECAS_POR_SERVICO: Record<string, string[][]> = {
  "Correção de vazamento": [
    ["LUVA", "LUVA", "TUBO"],
    ["LUVA", "ADAPTADOR", "TUBO", "TÊ"],
    ["LUVA", "REDUÇÃO", "TUBO"],
    ["LUVA", "TUBO", "CURVA 45"],
  ],
  "Substituição de rede": [
    ["LUVA", "LUVA", "TUBO", "TÊ B"],
    ["ADAPTADOR", "TUBO", "REDUÇÃO", "LUVA"],
    ["TUBO", "CURVA 90", "LUVA", "REGISTRO"],
  ],
  "Extensão de rede": [
    ["TÊ", "TUBO", "CAP"],
    ["TÊ B", "TUBO", "CURVA 22", "CAP"],
    ["CRUZETA", "TUBO", "REGISTRO"],
  ],
  "Ligação nova": [["FERRULE", "TUBO", "REGISTRO"], ["TÊ", "FERRULE", "TUBO"]],
  "Instalação de registro/válvula": [["REGISTRO", "LUVA", "LUVA"], ["VÁLVULA", "ADAPTADOR", "TUBO"]],
};

/** RNG determinístico (mulberry32) para a simulação ser sempre a mesma. */
function rngSemeado(semente: number): () => number {
  let a = semente >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function gerarDemandasSimulacao(hojeIso: string, quantidade = 50): DemandaSimulacao[] {
  const rand = rngSemeado(20261215);
  const escolher = <T,>(lista: T[]): T => lista[Math.floor(rand() * lista.length)] as T;
  const [ano = 2026, mes = 12, dia = 15] = hojeIso.split("-").map(Number);
  const hoje = new Date(ano, mes - 1, dia);
  const demandas: DemandaSimulacao[] = [];

  for (let i = 0; i < quantidade; i++) {
    const b = BAIRROS[i % BAIRROS.length] as BairroSim;
    // Datas distribuídas nos últimos ~60 dias, com mais peso nos recentes.
    const diasAtras = Math.floor(Math.pow(rand(), 1.35) * 60);
    const data = new Date(hoje.getTime() - diasAtras * 24 * 60 * 60 * 1000);
    const p = (v: number) => String(v).padStart(2, "0");
    const dataIso = `${data.getFullYear()}-${p(data.getMonth() + 1)}-${p(data.getDate())}`;

    let servico = "Correção de vazamento";
    const sorteio = rand();
    let acumulado = 0;
    for (const [nome, peso] of SERVICOS) {
      acumulado += peso;
      if (sorteio <= acumulado) {
        servico = nome;
        break;
      }
    }
    const [dn, material] = escolher(REDES);
    const trechoBase =
      servico === "Extensão de rede" ? 18 + rand() * 42
      : servico === "Substituição de rede" ? 12 + rand() * 30
      : 3 + rand() * 14;

    demandas.push({
      ordemServico: `SIM-${String(i + 1).padStart(4, "0")}`,
      matriculaSS: `SIM ${1056000000 + i * 137}`,
      dataServico: dataIso,
      equipe: escolher(EQUIPES),
      municipio: b.municipio,
      bairro: b.bairro,
      logradouro: escolher(b.ruas),
      numeroRef: String(12 + Math.floor(rand() * 1400)),
      referencia: escolher(REFERENCIAS),
      tipoServico: servico,
      material,
      diametroMm: dn,
      trechoM: Math.round(trechoBase * 10) / 10,
      pavimento: escolher(PAVIMENTOS),
      zona: b.zona,
      // Coordenadas plausíveis em volta do centro do bairro (±~1,2 km).
      lat: b.lat + (rand() - 0.5) * 0.022,
      lon: b.lon + (rand() - 0.5) * 0.022,
      pecasTipos: escolher(PECAS_POR_SERVICO[servico] ?? [["LUVA", "TUBO"]]),
    });
  }
  return demandas.sort((a, b) => a.dataServico.localeCompare(b.dataServico));
}
