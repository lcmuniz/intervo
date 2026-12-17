// Recria o banco `intervo_exemplo` com dados plausíveis para ver todas as telas
// preenchidas (revisão de design, capturas de tela, demonstração). Não toca no
// banco de desenvolvimento. Tudo é criado pelos casos de uso, com o relógio
// recuado, para que a Linha do tempo conte uma história coerente.
//
// Uso: pnpm db:exemplo
// Depois: DATABASE_URL=<o mesmo, terminando em /intervo_exemplo> pnpm exec next dev
// Todas as pessoas entram com a senha em SENHA (ou EXEMPLO_SENHA, se definida).
//
// Com EXEMPLO_SESSOES=<arquivo>, também ativa as duas etapas de quem é obrigado e grava ali
// uma sessão pronta de cada papel: é como as capturas da ajuda (pnpm ajuda:capturas) entram.
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { Client } from "pg";
import { criarSessao, entrar, garantirAdministradorInicial, type Usuario, usuarioDaSessao } from "../src/casos-de-uso/acesso";
import { adicionarBloqueio } from "../src/casos-de-uso/bloqueios";
import { abrirChamadoExterno, repassarChamado } from "../src/casos-de-uso/chamado-externo";
import { abrirChamado, listarChamados } from "../src/casos-de-uso/chamados";
import { comentar, comentarNoItem } from "../src/casos-de-uso/comentarios";
import type { Contexto, Mensagem } from "../src/casos-de-uso/contexto";
import { confirmarAtivacao, prepararAtivacao } from "../src/casos-de-uso/duas-etapas";
import { criarEpico } from "../src/casos-de-uso/epicos";
import { aceitarHomologacao } from "../src/casos-de-uso/homologacao";
import { criarItem } from "../src/casos-de-uso/itens";
import { criarProjeto, vincularUsuario } from "../src/casos-de-uso/projetos";
import { mudarStatusDoItem } from "../src/casos-de-uso/quadro";
import { codigoTotp, deBase32, PASSO_DO_TOTP_MS } from "../src/casos-de-uso/segredos";
import {
  criarSprint,
  encerrarSprint,
  iniciarSprint,
  moverItemParaSprint,
} from "../src/casos-de-uso/sprints";
import { aceitarChamado, recusarChamado } from "../src/casos-de-uso/triagem";
import { convidarUsuario, definirSenhaComToken } from "../src/casos-de-uso/usuarios";
import { criarDb, migrar } from "../src/db";

export const SENHA = process.env.EXEMPLO_SENHA ?? "exemplo-intervo-2026";
export const ADMIN = { email: "luciana.prado@exemplo.com", nome: "Luciana Prado" };

const URL_DO_BANCO = (
  process.env.DATABASE_URL ?? "postgres://intervo:intervo@127.0.0.1:5442/intervo"
).replace(/\/[^/]+$/, "/intervo_exemplo");

const servidor = new Client({ connectionString: URL_DO_BANCO.replace(/\/[^/]+$/, "/postgres") });
await servidor.connect();
await servidor.query("DROP DATABASE IF EXISTS intervo_exemplo WITH (FORCE)");
await servidor.query("CREATE DATABASE intervo_exemplo");
await servidor.end();

const db = criarDb(URL_DO_BANCO);
await migrar(db);

// O relógio do exemplo: cada passo diz em que dia e hora acontece.
let agora = new Date("2026-11-09T12:00:00Z");
const em = (dia: string, hora = "13:00") => {
  agora = new Date(`${dia}T${hora}:00Z`);
};

const enviados: Mensagem[] = [];
const ctx: Contexto = {
  db,
  agora: () => agora,
  correio: { enviar: async (mensagem) => void enviados.push(mensagem) },
  urlBase: "http://localhost",
  // o exemplo não cria anexos
  armazenamento: { gravar: async () => {}, ler: async () => new Uint8Array(), apagar: async () => {} },
  limitesDeAnexo: { tamanhoMaximoEmBytes: 0, tiposAceitos: [] },
  segredoDaAplicacao: process.env.SEGREDO_DA_APLICACAO ?? "segredo-de-desenvolvimento",
};

await garantirAdministradorInicial(ctx, { ...ADMIN, senha: SENHA });
const admin = (await usuarioDaSessao(
  ctx,
  (await entrar(ctx, { email: ADMIN.email, senha: SENHA })).token,
))!;

async function convidar(nome: string, email: string, papel: "gerente" | "desenvolvedor" | "negocio") {
  await convidarUsuario(ctx, admin, { nome, email, papel });
  const token = enviados.at(-1)!.texto.match(/token=([\w-]+)/)![1];
  await definirSenhaComToken(ctx, { token, senha: SENHA });
  const sessao = await entrar(ctx, { email, senha: SENHA });
  return (await usuarioDaSessao(ctx, sessao.token))!;
}
const sergio = await convidar("Sérgio Amaral", "sergio.amaral@exemplo.com", "gerente");
const rafael = await convidar("Rafael Nogueira", "rafael.nogueira@exemplo.com", "desenvolvedor");
const camila = await convidar("Camila Tavares", "camila.tavares@exemplo.com", "desenvolvedor");
const marta = await convidar("Marta Figueiredo", "marta.figueiredo@exemplo.com", "negocio");
const otavio = await convidar("Otávio Brandão", "otavio.brandao@exemplo.com", "negocio");
// um convite ainda não aceito, para a tela de Usuários
await convidarUsuario(ctx, admin, {
  nome: "Helena Couto",
  email: "helena.couto@exemplo.com",
  papel: "negocio",
});

const guias = await criarProjeto(ctx, admin, {
  nome: "Emissão de guias",
  descricao: "Guias de ITCD, IPVA e taxas emitidas pelo contribuinte.",
  publico: true,
});
const portal = await criarProjeto(ctx, admin, {
  nome: "Portal do Contribuinte",
  descricao: "Consulta de débitos, certidões e parcelamentos.",
  publico: true,
});
// Projeto ainda sem nada, para os estados vazios
const atendimento = await criarProjeto(ctx, admin, {
  nome: "Atendimento interno",
  descricao: "",
});
for (const pessoa of [sergio, rafael, camila, marta, otavio]) {
  await vincularUsuario(ctx, admin, { usuarioId: pessoa.id, projetoId: guias.id });
}
for (const pessoa of [sergio, rafael, marta]) {
  await vincularUsuario(ctx, admin, { usuarioId: pessoa.id, projetoId: portal.id });
}
await vincularUsuario(ctx, admin, { usuarioId: otavio.id, projetoId: atendimento.id });

const chamado = (
  quem: typeof marta,
  projetoId: string,
  tipo: "problema" | "funcionalidade",
  urgencia: "baixa" | "media" | "alta",
  titulo: string,
  descricao: string,
) => abrirChamado(ctx, quem, { projetoId, tipo, urgencia, titulo, descricao });

const item = (
  projetoId: string,
  tipo: "historia" | "defeito" | "tarefa_tecnica",
  titulo: string,
  extras: { chamadoId?: string; responsavelId?: string; pontos?: number; epicoId?: string } = {},
) => criarItem(ctx, rafael, { projetoId, tipo, titulo, descricao: "", ...extras });

// ---- Sprint 23, já encerrada: um Chamado concluído de ponta a ponta
em("2026-11-10", "13:20");
const vencimento = await chamado(
  marta,
  guias.id,
  "problema",
  "alta",
  "Guia de IPVA sai com vencimento no sábado",
  "Hoje a guia de IPVA emitida na sexta-feira sai com vencimento no sábado, e o banco recusa o pagamento.\n\nEsperado: vencimento no próximo dia útil.\n\nPara reproduzir: emitir uma guia de IPVA de qualquer placa numa sexta-feira.",
);
em("2026-11-11", "12:05");
await aceitarChamado(ctx, admin, vencimento.id);
const diaUtil = await item(guias.id, "defeito", "Calcular vencimento no próximo dia útil", {
  chamadoId: vencimento.id,
  responsavelId: rafael.id,
  pontos: 3,
});
const feriados = await item(guias.id, "tarefa_tecnica", "Carregar o calendário de feriados estaduais", {
  chamadoId: vencimento.id,
  responsavelId: camila.id,
  pontos: 2,
});
em("2026-11-13", "17:30");
const sprint23 = await criarSprint(ctx, admin, {
  projetoId: guias.id,
  inicio: "2026-11-16",
  fim: "2026-11-27",
});
await moverItemParaSprint(ctx, admin, diaUtil.id, sprint23.id);
await moverItemParaSprint(ctx, admin, feriados.id, sprint23.id);
em("2026-11-16", "12:00");
await iniciarSprint(ctx, admin, sprint23.id);
em("2026-11-17", "14:10");
await mudarStatusDoItem(ctx, camila, feriados.id, "em_andamento");
await mudarStatusDoItem(ctx, rafael, diaUtil.id, "em_andamento");
em("2026-11-19", "18:40");
await mudarStatusDoItem(ctx, camila, feriados.id, "concluido");
em("2026-11-24", "15:15");
await mudarStatusDoItem(ctx, rafael, diaUtil.id, "em_revisao");
em("2026-11-25", "13:00");
await mudarStatusDoItem(ctx, camila, diaUtil.id, "concluido");
await comentar(ctx, rafael, vencimento.id, {
  texto: "Corrigido. As guias emitidas a partir de hoje já vencem no próximo dia útil, considerando os feriados estaduais.",
});
em("2026-11-26", "12:30");
await comentar(ctx, marta, vencimento.id, {
  texto: "Conferi com três placas emitidas hoje e o vencimento veio certo. Obrigada!",
});
await aceitarHomologacao(ctx, marta, vencimento.id);
em("2026-11-27", "20:00");
await encerrarSprint(ctx, admin, sprint23.id);

// ---- Sprint 24, ativa: trabalho em todas as colunas do Quadro
em("2026-11-18", "13:45");
const itcd = await chamado(
  marta,
  guias.id,
  "problema",
  "alta",
  "Guia de ITCD não emite para doação com mais de um donatário",
  "Quando a declaração de doação tem dois ou mais donatários, a tela de emissão fica carregando e a guia não é gerada.\n\nEsperado: uma guia por donatário, com o valor proporcional à parte de cada um.\n\nPara reproduzir: abrir uma declaração de doação com dois donatários e clicar em Emitir guia.",
);
em("2026-11-19", "12:10");
await aceitarChamado(ctx, admin, itcd.id);
await comentar(ctx, admin, itcd.id, {
  texto: "Marta, isso acontece com qualquer declaração ou só com as abertas depois de outubro?",
});
em("2026-11-19", "14:50");
await comentar(ctx, marta, itcd.id, {
  texto: "Com qualquer uma. Testei com uma declaração de agosto e também travou.",
});
em("2026-11-20", "13:00");
await comentar(ctx, rafael, itcd.id, {
  texto: "O rateio entre donatários arredonda cada parcela para baixo e a soma não fecha com o total. A validação do banco rejeita. Vale revisar o mesmo cálculo no parcelamento.",
  interno: true,
});
const rateio = await item(guias.id, "defeito", "Ratear o imposto entre os donatários sem perder centavos", {
  chamadoId: itcd.id,
  responsavelId: rafael.id,
  pontos: 5,
});
const umaPorDonatario = await item(guias.id, "historia", "Emitir uma guia por donatário", {
  chamadoId: itcd.id,
  responsavelId: camila.id,
  pontos: 5,
});
const mensagem = await item(guias.id, "historia", "Avisar quando a emissão falhar, em vez de carregar sem fim", {
  chamadoId: itcd.id,
  responsavelId: camila.id,
  pontos: 2,
});

em("2026-11-20", "17:20");
const segundaVia = await chamado(
  otavio,
  guias.id,
  "funcionalidade",
  "media",
  "Segunda via de guia vencida com juros atualizados",
  "Hoje o contribuinte com guia vencida precisa ligar para o atendimento para receber uma guia nova.\n\nGostaríamos que ele mesmo emitisse a segunda via, já com multa e juros calculados até a nova data de pagamento.",
);
em("2026-11-23", "12:30");
await aceitarChamado(ctx, admin, segundaVia.id);
const juros = await item(guias.id, "historia", "Calcular multa e juros até a nova data de pagamento", {
  chamadoId: segundaVia.id,
  responsavelId: rafael.id,
  pontos: 8,
});
const telaSegundaVia = await item(guias.id, "historia", "Tela de segunda via para guia vencida", {
  chamadoId: segundaVia.id,
  pontos: 5,
});
const logs = await item(guias.id, "tarefa_tecnica", "Registrar falhas de emissão no painel de monitoramento", {
  responsavelId: camila.id,
  pontos: 3,
});

em("2026-11-27", "20:30");
const sprint24 = await criarSprint(ctx, admin, {
  projetoId: guias.id,
  inicio: "2026-11-30",
  fim: "2026-12-11",
});
for (const i of [rateio, umaPorDonatario, mensagem, juros, logs]) {
  await moverItemParaSprint(ctx, admin, i.id, sprint24.id);
}
em("2026-11-30", "12:00");
await iniciarSprint(ctx, admin, sprint24.id);
em("2026-12-01", "13:30");
await mudarStatusDoItem(ctx, rafael, rateio.id, "em_andamento");
await mudarStatusDoItem(ctx, camila, logs.id, "em_andamento");
em("2026-12-03", "18:00");
await mudarStatusDoItem(ctx, camila, logs.id, "concluido");
await mudarStatusDoItem(ctx, camila, umaPorDonatario.id, "em_andamento");
em("2026-12-07", "14:20");
await mudarStatusDoItem(ctx, rafael, rateio.id, "em_revisao");
em("2026-12-08", "12:40");
await mudarStatusDoItem(ctx, camila, rateio.id, "concluido");
await mudarStatusDoItem(ctx, rafael, juros.id, "em_andamento");
em("2026-12-09", "19:10");
await mudarStatusDoItem(ctx, camila, umaPorDonatario.id, "em_revisao");

// ---- Sprint 25, planejada: um Chamado com Previsão e sem trabalho começado
em("2026-12-02", "13:10");
const pix = await chamado(
  otavio,
  guias.id,
  "funcionalidade",
  "media",
  "Pagar a guia com Pix",
  "Muitos contribuintes pedem para pagar com Pix em vez de boleto.\n\nGostaríamos de um QR Code na própria guia, com baixa do pagamento no mesmo dia.",
);
em("2026-12-03", "12:15");
await aceitarChamado(ctx, admin, pix.id);
const pagamentoDigital = await criarEpico(ctx, admin, {
  projetoId: guias.id,
  titulo: "Pagamento digital",
  descricao: "Pagar a guia sem sair do celular e com baixa no mesmo dia.",
});
const qr = await item(guias.id, "historia", "Gerar QR Code Pix na guia", {
  epicoId: pagamentoDigital.id,
  chamadoId: pix.id,
  responsavelId: camila.id,
  pontos: 5,
});
const baixa = await item(guias.id, "historia", "Dar baixa no pagamento recebido por Pix", {
  epicoId: pagamentoDigital.id,
  chamadoId: pix.id,
  pontos: 8,
});
await adicionarBloqueio(ctx, rafael, baixa.id, qr.numero);
em("2026-12-09", "20:00");
const sprint25 = await criarSprint(ctx, admin, {
  projetoId: guias.id,
  inicio: "2026-12-14",
  fim: "2026-12-25",
});
await moverItemParaSprint(ctx, admin, qr.id, sprint25.id);
await moverItemParaSprint(ctx, admin, baixa.id, sprint25.id);
await moverItemParaSprint(ctx, admin, telaSegundaVia.id, sprint25.id);
em("2026-12-10", "13:20");
await comentarNoItem(ctx, rafael, baixa.id, {
  texto: `@${camila.username} o banco manda o aviso de pagamento mais de uma vez. A baixa precisa ignorar o repetido.`,
});
em("2026-12-10", "14:05");
await comentarNoItem(ctx, camila, baixa.id, {
  texto: "Combinado. Vou gravar o identificador do Pix na guia quando gerar o QR Code, e a baixa confere por ele.",
});

// ---- Em análise, Recusado e Abertos aguardando Triagem
em("2026-12-04", "14:00");
const lote = await chamado(
  marta,
  guias.id,
  "funcionalidade",
  "baixa",
  "Emitir guias de taxa em lote por planilha",
  "Os cartórios emitem dezenas de guias de taxa por dia, uma a uma.\n\nGostaríamos de enviar uma planilha com os dados e receber todas as guias de uma vez.",
);
em("2026-12-07", "12:20");
await aceitarChamado(ctx, admin, lote.id);
await item(guias.id, "tarefa_tecnica", "Levantar o volume diário de guias de taxa por cartório", {
  chamadoId: lote.id,
  pontos: 2,
});
await item(guias.id, "tarefa_tecnica", "Atualizar a biblioteca de geração de PDF", { pontos: 3 });

em("2026-12-08", "13:30");
const duplicado = await chamado(
  otavio,
  guias.id,
  "problema",
  "alta",
  "ITCD: emissão trava em doação para dois filhos",
  "A guia de ITCD não é gerada quando a doação é para dois filhos. A tela fica carregando.",
);
em("2026-12-08", "17:45");
await recusarChamado(ctx, admin, duplicado.id, {
  motivo: "É o mesmo problema já relatado pela Marta, que está em desenvolvimento na Sprint 24. Acompanhe por lá.",
  duplicadoDeId: itcd.id,
});

em("2026-12-10", "12:50");
await chamado(
  marta,
  guias.id,
  "problema",
  "media",
  "Código de barras ilegível na impressão em preto e branco",
  "Em impressoras a laser mais antigas, o código de barras da guia sai borrado e o caixa precisa digitar a linha toda.\n\nEsperado: código de barras legível em qualquer impressora.",
);
em("2026-12-10", "19:25");
await chamado(
  otavio,
  guias.id,
  "funcionalidade",
  "baixa",
  "Enviar a guia por e-mail ao contribuinte",
  "Depois de emitir, o contribuinte poderia receber a guia em PDF no e-mail cadastrado, para não depender de baixar na hora.",
);

// ---- Portal do Contribuinte: pouco movimento
em("2026-12-01", "14:00");
const certidao = await chamado(
  marta,
  portal.id,
  "problema",
  "media",
  "Certidão negativa demora mais de um minuto para abrir",
  "Desde a semana passada, a certidão negativa de débitos leva mais de um minuto para abrir. Antes era imediato.",
);
em("2026-12-02", "12:00");
await aceitarChamado(ctx, admin, certidao.id);
const lentidao = await item(portal.id, "defeito", "Investigar a lentidão na consulta de débitos da certidão", {
  chamadoId: certidao.id,
  responsavelId: rafael.id,
  pontos: 3,
});
em("2026-12-09", "13:15");
await chamado(
  marta,
  portal.id,
  "funcionalidade",
  "media",
  "Simular parcelamento antes de aderir",
  "O contribuinte só vê o valor das parcelas depois de aderir ao parcelamento.\n\nGostaríamos de uma simulação com entrada, número de parcelas e valor de cada uma antes da adesão.",
);

// um Chamado à espera da Homologação
em("2026-12-04", "19:00");
const sprintDoPortal = await criarSprint(ctx, admin, {
  projetoId: portal.id,
  inicio: "2026-12-07",
  fim: "2026-12-18",
});
await moverItemParaSprint(ctx, admin, lentidao.id, sprintDoPortal.id);
em("2026-12-07", "12:00");
await iniciarSprint(ctx, admin, sprintDoPortal.id);
em("2026-12-07", "13:00");
await mudarStatusDoItem(ctx, rafael, lentidao.id, "em_andamento");
em("2026-12-10", "14:00");
await mudarStatusDoItem(ctx, rafael, lentidao.id, "concluido");

// ---- Chamados do formulário público: um já repassado, com pergunta respondida, e um à espera do Repasse
const externo = async (projetoId: string, nome: string, email: string, titulo: string, descricao: string) => {
  const aberto = (await abrirChamadoExterno(ctx, {
    projetoId, nome, email, titulo, descricao, tipo: "problema", urgencia: "media",
  }))!;
  const { id } = (await listarChamados(ctx, admin, projetoId)).find((c) => c.numero === aberto.numero)!;
  return { id, codigo: aberto.codigo };
};
em("2026-12-09", "12:10");
const pendente = await externo(
  guias.id,
  "Paula Ribeiro",
  "paula.ribeiro@exemplo.com",
  "Guia paga continua como pendente",
  "Paguei a guia de ITCD na segunda-feira e ela ainda aparece como pendente na consulta.",
);
em("2026-12-09", "13:40");
await repassarChamado(ctx, marta, pendente.id);
em("2026-12-09", "14:30");
await aceitarChamado(ctx, sergio, pendente.id);
await comentar(ctx, sergio, pendente.id, {
  texto: "Olá, Paula. O pagamento foi feito por qual banco? Se puder, envie uma imagem do comprovante.",
  paraOSolicitante: true,
});
em("2026-12-10", "15:20");
const recebido = await externo(
  portal.id,
  "Jonas Meireles",
  "jonas.meireles@exemplo.com",
  "Não consigo baixar a segunda via da certidão",
  "Clico em Baixar e aparece uma página em branco. Já tentei em dois navegadores.",
);

if (process.env.EXEMPLO_SESSOES) {
  em("2026-12-10", "19:50");
  const sessaoDe = async (pessoa: Usuario) => (await criarSessao(ctx, pessoa.id)).token;
  for (const pessoa of [admin, sergio]) {
    const { chave } = await prepararAtivacao(ctx, pessoa);
    await confirmarAtivacao(ctx, pessoa, codigoTotp(deBase32(chave), Math.floor(agora.getTime() / PASSO_DO_TOTP_MS)));
  }
  mkdirSync(path.dirname(process.env.EXEMPLO_SESSOES), { recursive: true });
  writeFileSync(
    process.env.EXEMPLO_SESSOES,
    JSON.stringify({
      sessoes: {
        administrador: await sessaoDe(admin),
        gerente: await sessaoDe(sergio),
        desenvolvedor: await sessaoDe(rafael),
        negocio: await sessaoDe(marta),
      },
      guias: guias.id,
      portal: portal.id,
      emDesenvolvimento: itcd.id,
      emHomologacao: certidao.id,
      recebido: recebido.id,
      item: baixa.id,
      codigoDeAcompanhamento: pendente.codigo,
    }),
    { mode: 0o600 },
  );
}

await db.$client.end();
console.log(`Banco de exemplo pronto em ${URL_DO_BANCO.replace(/:[^:@/]+@/, ":***@")}.`);
console.log(`Administrador: ${ADMIN.email}. Senha de todas as pessoas: ver SENHA neste script.`);
