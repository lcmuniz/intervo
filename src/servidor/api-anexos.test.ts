import { expect, test } from "vitest";
import { clienteDaApi } from "../../testes/api";
import { atores } from "../../testes/atores";
import { cenario } from "../../testes/cenario";
import { contextoDeTeste } from "../../testes/contexto";
import { responderARotaDaApi } from "./rotas-da-api";

const { ctx, enviados } = contextoDeTeste();
const { administrador, gerente, desenvolvedor, usuarioDeNegocio } = atores(ctx, enviados);
const { projetoCom } = cenario(ctx, administrador);
const { tokenDe, chamar } = clienteDaApi(ctx);

/** Envia `dados` como JSON e os arquivos como partes `anexos`, num multipart/form-data. */
async function multipart(token: string, caminho: string, dados: unknown, arquivos: File[]) {
  const formulario = new FormData();
  formulario.set("dados", JSON.stringify(dados));
  for (const arquivo of arquivos) formulario.append("anexos", arquivo);
  // o Request monta o corpo e o content-type com a fronteira; o Content-Length vem do tamanho do corpo
  const montado = new Request("http://x", { method: "POST", body: formulario });
  const corpo = new Uint8Array(await montado.arrayBuffer());
  const resposta = await responderARotaDaApi(
    ctx,
    new Request(`http://intervo.teste/api/v1${caminho}`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": montado.headers.get("content-type")!,
        "content-length": String(corpo.byteLength),
      },
      body: corpo,
    }),
  );
  return { status: resposta.status, corpo: await resposta.json() };
}

const captura = new File(["bytes-da-imagem"], "tela.png", { type: "image/png" });

test("abrir Chamado e comentar aceitam anexos em multipart; o anexo baixa com o acesso da tela", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const bia = await usuarioDeNegocio("Bia");
  const davi = await desenvolvedor("Davi");
  const projeto = await projetoCom("Portal", nina, davi);
  await projetoCom("Outro", bia);
  const token = await tokenDe(nina);

  const aberto = await multipart(
    token,
    `/projetos/${projeto.id}/chamados`,
    { titulo: "Guia não emite", descricao: "Tela em branco.", tipo: "problema", urgencia: "alta" },
    [captura],
  );
  expect(aberto.status).toBe(201);
  const doDavi = await tokenDe(davi);
  const comentado = await multipart(doDavi, `/chamados/${aberto.corpo.id}/comentarios`, { texto: "Veja o log.", interno: true }, [
    new File(["linha 1"], "log.txt", { type: "text/plain" }),
  ]);
  expect(comentado.status).toBe(201);

  const { corpo: comentarios } = await chamar(doDavi, "GET", `/chamados/${aberto.corpo.id}/comentarios`);
  const logId = comentarios[0].anexos[0].id;
  const baixar = (tokenDoDono: string, id: string) =>
    responderARotaDaApi(
      ctx,
      new Request(`http://intervo.teste/api/v1/anexos/${id}`, { headers: { authorization: `Bearer ${tokenDoDono}` } }),
    );
  const log = await baixar(doDavi, logId);
  expect(log.status).toBe(200);
  expect(log.headers.get("content-disposition")).toContain("attachment");
  expect(await log.text()).toBe("linha 1");
  // anexo de comentário interno não chega ao negócio; de outro Projeto, a ninguém de fora
  expect((await baixar(token, logId)).status).toBe(404);
  expect((await baixar(await tokenDe(bia), logId)).status).toBe(404);

  // os limites da tela valem: tipo não aceito é recusado e nada é criado
  const recusado = await multipart(token, `/chamados/${aberto.corpo.id}/comentarios`, { texto: "Outro" }, [
    new File(["x"], "virus.exe", { type: "application/x-msdownload" }),
  ]);
  expect(recusado).toEqual({ status: 422, corpo: { erro: "O tipo do arquivo “virus.exe” não é aceito." } });
  expect((await multipart(token, `/chamados/${aberto.corpo.id}/comentarios`, "texto", [])).status).toBe(422);
});

test("multipart sem Content-Length ou acima do limite é recusado antes de ser lido", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const projeto = await projetoCom("Portal", nina);
  const token = await tokenDe(nina);
  for (const contentLength of [null, "999999999"]) {
    const resposta = await responderARotaDaApi(
      ctx,
      new Request(`http://intervo.teste/api/v1/projetos/${projeto.id}/chamados`, {
        method: "POST",
        headers: {
          authorization: `Bearer ${token}`,
          "content-type": "multipart/form-data; boundary=x",
          ...(contentLength && { "content-length": contentLength }),
        },
        body: "--x--",
      }),
    );
    expect(resposta.status).toBe(422);
  }
});

test("cada pessoa lista e marca as próprias notificações", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const gil = await gerente();
  const projeto = await projetoCom("Portal", nina, gil);
  await chamar(await tokenDe(nina), "POST", `/projetos/${projeto.id}/chamados`, {
    titulo: "Guia não emite",
    descricao: "Tela em branco.",
    tipo: "problema",
    urgencia: "alta",
  });
  const token = await tokenDe(gil);

  const { corpo } = await chamar(token, "GET", "/notificacoes?naoLidas=true");
  expect(corpo).toMatchObject({ naoLidas: 1, notificacoes: [{ lida: false }] });
  const id = corpo.notificacoes[0].id;
  expect((await chamar(token, "POST", `/notificacoes/${id}/lida`)).status).toBe(200);
  expect((await chamar(token, "GET", "/notificacoes")).corpo.naoLidas).toBe(0);
  expect((await chamar(token, "POST", `/notificacoes/${id}/nao-lida`)).status).toBe(200);
  expect((await chamar(token, "GET", "/notificacoes")).corpo.naoLidas).toBe(1);
  expect((await chamar(token, "POST", "/notificacoes/lidas")).status).toBe(200);
  expect((await chamar(token, "GET", "/notificacoes")).corpo.naoLidas).toBe(0);
  // a notificação de um não aparece para outro
  expect((await chamar(await tokenDe(nina), "GET", "/notificacoes")).corpo.notificacoes).toEqual([]);
});
