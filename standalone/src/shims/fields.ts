// Shim standalone de "@hatch/space-sdk/fields" (macro de build do Space).
// Fora do Space, os limites dos inputs não são injetados no HTML — a
// validação continua valendo no servidor (zod), que é a fonte da verdade.
// Como é macro do Bun, o retorno precisa ser um objeto literal serializável
// com os campos que o front acessa (todos vazios = sem atributos extras).
export function actionFields(): unknown {
  const campos = [
    "protocolo", "ordemServico", "referencia", "dataServico", "empreiteira",
    "equipe", "responsavel", "municipio", "bairro", "logradouro", "numeroRef",
    "transversal", "tipoRede", "material", "diametroMm", "causa", "trechoM",
    "escCompM", "escLargM", "escProfM", "pavimento", "profundidadeRedeM",
    "afastamentoMeioFioM", "ladoRua", "posicaoPct", "norte", "temRegistro",
    "temRamal", "pecas", "observacoes", "status", "zona", "numeroCroqui",
    "matriculaSS", "numeroSicar", "folhaNumero", "escala", "redesExistentes",
    "tipoServico", "obsAdministrativo", "geoFonte", "geoLat", "geoLon",
    "utmE", "utmN", "entornoJson", "simulacao", "amarracaoMeioFioM",
    "amarracaoPontoFixo", "amarracaoDistanciaM", "responsavelObra",
    "responsavelFuncao",
  ];
  const saveFicha: Record<string, unknown> = {};
  for (const campo of campos) saveFicha[campo] = {};
  saveFicha.pecasLista = {
    tipo: {}, dn: {}, material: {}, pavimento: {}, referencia: {}, prof: {},
  };
  saveFicha.pontos = {
    numeroPeca: {}, pontos: {}, distancia: {}, coordenada: {},
    prof: {}, larg: {}, comp: {},
  };
  return { saveFicha };
}
