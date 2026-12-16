import { expect, test } from "vitest";
import { atores } from "../../testes/atores";
import { cenario } from "../../testes/cenario";
import { contextoDeTeste } from "../../testes/contexto";
import type { Usuario } from "./acesso";
import { type ArquivoRecebido, ARQUIVOS_POR_PAGINA, listarArquivosDoProjeto, obterAnexo } from "./anexos";
import { abrirChamado, listarChamados, obterChamado } from "./chamados";
import { comentar, listarComentarios } from "./comentarios";
import { AcessoNegado } from "./contexto";

const { ctx, enviados, chavesGravadas } = contextoDeTeste();
const { administrador, desenvolvedor, usuarioDeNegocio } = atores(ctx, enviados);
const { projetoCom } = cenario(ctx, administrador);

const bytes = (texto: string) => new TextEncoder().encode(texto);
const arquivo = (nome: string, tipo: string, conteudo = "conteúdo"): ArquivoRecebido => ({
  nome,
  tipo,
  dados: bytes(conteudo),
});
const captura = arquivo("tela.png", "image/png", "bytes-da-imagem");
const laudo = arquivo("laudo.pdf", "application/pdf", "bytes-do-pdf");

const abrir = (solicitante: Usuario, projetoId: string, anexos?: ArquivoRecebido[]) =>
  abrirChamado(ctx, solicitante, {
    projetoId,
    titulo: "Erro ao emitir guia",
    descricao: "Tela em branco.",
    tipo: "problema",
    urgencia: "alta",
    anexos,
  });

test("o Solicitante anexa arquivos ao abrir o Chamado, e os vinculados os baixam", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const davi = await desenvolvedor("Davi");
  const projeto = await projetoCom("Portal", nina, davi);

  const { id } = await abrir(nina, projeto.id, [captura, laudo]);

  const { anexos } = await obterChamado(ctx, davi, id);
  expect(anexos).toEqual([
    { id: expect.any(String), nome: "tela.png", tipo: "image/png", tamanho: 15, ehImagem: true },
    { id: expect.any(String), nome: "laudo.pdf", tipo: "application/pdf", tamanho: 12, ehImagem: false },
  ]);
  expect(await obterAnexo(ctx, davi, anexos[0].id)).toEqual({
    nome: "tela.png",
    tipo: "image/png",
    tamanho: 15,
    ehImagem: true,
    dados: bytes("bytes-da-imagem"),
  });
});

test("um comentário leva anexos, que aparecem junto dele", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const davi = await desenvolvedor("Davi");
  const projeto = await projetoCom("Portal", nina, davi);
  const { id } = await abrir(nina, projeto.id);

  await comentar(ctx, davi, id, { texto: "Veja o laudo.", anexos: [laudo] });

  const [comentario] = await listarComentarios(ctx, nina, id);
  expect(comentario.anexos).toEqual([
    { id: expect.any(String), nome: "laudo.pdf", tipo: "application/pdf", tamanho: 12, ehImagem: false },
  ]);
  expect((await obterAnexo(ctx, nina, comentario.anexos[0].id)).dados).toEqual(bytes("bytes-do-pdf"));
  // anexo de comentário não se mistura com os da abertura
  expect((await obterChamado(ctx, nina, id)).anexos).toEqual([]);
});

test.each([
  [[arquivo("virus.exe", "application/x-msdownload")], "O tipo do arquivo “virus.exe” não é aceito."],
  [[arquivo("pagina.html", "text/html")], "O tipo do arquivo “pagina.html” não é aceito."],
  [[arquivo("desenho.svg", "image/svg+xml")], "O tipo do arquivo “desenho.svg” não é aceito."],
  [[arquivo("grande.pdf", "application/pdf", "x".repeat(1001))], "O arquivo “grande.pdf” passa do tamanho máximo de 1 KB."],
  [[arquivo("vazio.pdf", "application/pdf", "")], "O arquivo “vazio.pdf” está vazio."],
  [Array.from({ length: 6 }, (_, i) => arquivo(`${i}.png`, "image/png")), "Envie no máximo 5 arquivos por vez."],
])("anexo inválido é recusado com mensagem clara, e nada é criado: %#", async (anexos, mensagem) => {
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  const { id } = await abrir(nina, projeto.id);

  await expect(abrir(nina, projeto.id, [captura, ...anexos])).rejects.toThrow(mensagem);
  await expect(comentar(ctx, nina, id, { texto: "Segue.", anexos: [captura, ...anexos] })).rejects.toThrow(
    mensagem,
  );

  expect(await listarChamados(ctx, nina, projeto.id)).toHaveLength(1);
  expect(await listarComentarios(ctx, nina, id)).toEqual([]);
  expect(chavesGravadas()).toEqual([]);
});

test("o arquivo é gravado com um nome interno que não depende do nome enviado", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);

  const { id } = await abrir(nina, projeto.id, [arquivo("../../etc/senha secreta.png", "image/png")]);

  expect(chavesGravadas()).toHaveLength(1);
  expect(chavesGravadas()[0]).toMatch(/^[0-9a-f-]{36}$/);
  // o nome mostrado perde o caminho, mas continua reconhecível
  expect((await obterChamado(ctx, nina, id)).anexos[0].nome).toBe("senha secreta.png");
});

test("dois arquivos com o mesmo nome não se sobrescrevem", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);

  const { id } = await abrir(nina, projeto.id, [
    arquivo("tela.png", "image/png", "primeira"),
    arquivo("tela.png", "image/png", "segunda"),
  ]);

  const { anexos } = await obterChamado(ctx, nina, id);
  expect((await obterAnexo(ctx, nina, anexos[0].id)).dados).toEqual(bytes("primeira"));
  expect((await obterAnexo(ctx, nina, anexos[1].id)).dados).toEqual(bytes("segunda"));
});

test("quem não está vinculado ao Projeto não baixa seus anexos", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const bia = await usuarioDeNegocio("Bia");
  const eva = await desenvolvedor("Eva");
  const projeto = await projetoCom("Portal", nina);
  await projetoCom("Folha", bia, eva);
  const { id } = await abrir(nina, projeto.id, [captura]);
  const [anexo] = (await obterChamado(ctx, nina, id)).anexos;

  await expect(obterAnexo(ctx, bia, anexo.id)).rejects.toThrow(AcessoNegado);
  await expect(obterAnexo(ctx, eva, anexo.id)).rejects.toThrow(AcessoNegado);
  await expect(obterAnexo(ctx, nina, "x")).rejects.toThrow(AcessoNegado);
  await expect(
    obterAnexo(ctx, nina, "00000000-0000-4000-8000-000000000000"),
  ).rejects.toThrow(AcessoNegado);
});

test("anexo de Comentário interno não é listado nem entregue ao Usuário de negócio", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const davi = await desenvolvedor("Davi");
  const projeto = await projetoCom("Portal", nina, davi);
  const { id } = await abrir(nina, projeto.id);
  const semInterno = JSON.stringify([
    await obterChamado(ctx, nina, id),
    await listarComentarios(ctx, nina, id),
  ]);

  await comentar(ctx, davi, id, { texto: "Print do log interno", interno: true, anexos: [captura] });

  const [doTime] = await listarComentarios(ctx, admin, id);
  const anexoId = doTime.anexos[0].id;
  expect((await obterAnexo(ctx, admin, anexoId)).nome).toBe("tela.png");
  expect((await obterAnexo(ctx, davi, anexoId)).nome).toBe("tela.png");
  // para o negócio: nada muda no que ele lê, e o arquivo é negado mesmo com o id em mãos
  expect(
    JSON.stringify([await obterChamado(ctx, nina, id), await listarComentarios(ctx, nina, id)]),
  ).toBe(semInterno);
  await expect(obterAnexo(ctx, nina, anexoId)).rejects.toThrow(AcessoNegado);
});

test("o Usuário de negócio não anexa a Comentário interno, nem forçando", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  const { id } = await abrir(nina, projeto.id);

  await expect(
    comentar(ctx, nina, id, { texto: "Tentativa", interno: true, anexos: [captura] }),
  ).rejects.toThrow(AcessoNegado);
  expect(chavesGravadas()).toEqual([]);
});

test("a lista de arquivos do Projeto junta os dos Chamados e comentários, e esconde do negócio os internos", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const davi = await desenvolvedor("Davi");
  const rui = await desenvolvedor("Rui");
  const projeto = await projetoCom("Portal", nina, davi);
  const outro = await projetoCom("Outro", nina);
  const { id } = await abrir(nina, projeto.id, [captura]);
  await comentar(ctx, davi, id, { texto: "Laudo.", anexos: [laudo] });
  await comentar(ctx, davi, id, { texto: "Só nós.", interno: true, anexos: [arquivo("log.txt", "text/plain")] });
  await abrir(nina, outro.id, [arquivo("de-outro.png", "image/png")]);

  const doTime = await listarArquivosDoProjeto(ctx, davi, projeto.id);
  expect(doTime.temMais).toBe(false);
  expect(doTime.arquivos.map((a) => [a.nome, a.autor, a.interno])).toEqual([
    ["log.txt", "Davi", true],
    ["laudo.pdf", "Davi", false],
    ["tela.png", "Nina", false],
  ]);
  expect(doTime.arquivos[0].chamado).toEqual({ id, numero: 1, titulo: "Erro ao emitir guia" });
  const doNegocio = await listarArquivosDoProjeto(ctx, nina, projeto.id);
  expect(doNegocio.arquivos.map((a) => a.nome)).toEqual(["laudo.pdf", "tela.png"]);
  // nem procurando pelo nome
  expect((await listarArquivosDoProjeto(ctx, nina, projeto.id, { busca: "log" })).arquivos).toEqual([]);
  await expect(listarArquivosDoProjeto(ctx, rui, projeto.id)).rejects.toThrow(AcessoNegado);
});

test("a lista de arquivos filtra por nome, sem ligar para acento, e por tipo", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  await abrir(nina, projeto.id, [
    // como o macOS envia: o acento separado da letra
    arquivo("Relatório 50%.pdf".normalize("NFD"), "application/pdf"),
    captura,
    arquivo("notas.txt", "text/plain"),
  ]);
  const nomes = async (filtro: Parameters<typeof listarArquivosDoProjeto>[3]) =>
    (await listarArquivosDoProjeto(ctx, nina, projeto.id, filtro)).arquivos.map((a) => a.nome.normalize("NFC"));

  for (const busca of ["relatorio", "RELATÓRIO", " 50% "]) expect(await nomes({ busca })).toEqual(["Relatório 50%.pdf"]);
  expect(await nomes({ busca: "%t%" })).toEqual([]);
  expect(await nomes({ tipo: "imagem" })).toEqual(["tela.png"]);
  expect(await nomes({ tipo: "pdf" })).toEqual(["Relatório 50%.pdf"]);
  expect(await nomes({ tipo: "outros" })).toEqual(["notas.txt"]);
});

test("a lista de arquivos vem em páginas", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  for (let enviados = 0; enviados <= ARQUIVOS_POR_PAGINA; enviados += 5) {
    await abrir(nina, projeto.id, Array.from({ length: 5 }, (_, i) => arquivo(`${enviados + i}.txt`, "text/plain")));
  }
  const primeira = await listarArquivosDoProjeto(ctx, nina, projeto.id);
  expect([primeira.arquivos.length, primeira.temMais]).toEqual([ARQUIVOS_POR_PAGINA, true]);
  const segunda = await listarArquivosDoProjeto(ctx, nina, projeto.id, { pagina: 2 });
  expect([segunda.arquivos.at(-1)!.nome, segunda.arquivos.length, segunda.temMais]).toEqual(["0.txt", 5, false]);
});
