import { expect, test } from "vitest";
import { atores, SENHA, tokenDoEmail } from "../../testes/atores";
import { contextoDeTeste } from "../../testes/contexto";
import { CredenciaisInvalidas, entrar, usuarioDaSessao } from "./acesso";
import { AcessoNegado } from "./contexto";
import type { Papel } from "@/db/esquema";
import {
  convidarUsuario,
  definirSenhaComToken,
  emailDoLinkDeSenha,
  desativarUsuario,
  editarUsuario,
  listarUsuarios,
  pedirRedefinicaoDeSenha,
  reativarUsuario,
} from "./usuarios";
import { cenario } from "../../testes/cenario";
import { listarProjetos } from "./projetos";

const { ctx, enviados, avancarDias, avancarHoras, derrubarCorreio } = contextoDeTeste();
const { administrador, desenvolvedor, gerente, usuarioDeNegocio } = atores(ctx, enviados);
const { projetoCom } = cenario(ctx, administrador);

const convite = { email: "nina@exemplo.com", nome: "Nina", papel: "negocio" } as const;

test("o convidado recebe um e-mail com link, define a senha e entra", async () => {
  await convidarUsuario(ctx, await administrador(), convite);

  expect(enviados).toHaveLength(1);
  expect(enviados[0].para).toBe("nina@exemplo.com");
  expect(enviados[0].texto).toContain("https://intervo.teste/definir-senha?token=");

  await definirSenhaComToken(ctx, { token: tokenDoEmail(enviados[0]), senha: SENHA });
  const sessao = await entrar(ctx, { email: convite.email, senha: SENHA });

  expect(await usuarioDaSessao(ctx, sessao.token)).toMatchObject({
    nome: "Nina",
    papel: "negocio",
  });
});

test("antes de definir a senha, o convidado não entra", async () => {
  await convidarUsuario(ctx, await administrador(), convite);

  await expect(entrar(ctx, { email: convite.email, senha: "" })).rejects.toThrow(
    CredenciaisInvalidas,
  );
});

test("o link do convite só serve uma vez", async () => {
  await convidarUsuario(ctx, await administrador(), convite);
  const token = tokenDoEmail(enviados[0]);
  await definirSenhaComToken(ctx, { token, senha: SENHA });

  await expect(
    definirSenhaComToken(ctx, { token, senha: "outra-senha-comprida" }),
  ).rejects.toThrow("Este link é inválido ou expirou.");
});

test("o link do convite expira em 7 dias", async () => {
  await convidarUsuario(ctx, await administrador(), convite);
  avancarDias(8);

  await expect(
    definirSenhaComToken(ctx, { token: tokenDoEmail(enviados[0]), senha: SENHA }),
  ).rejects.toThrow("Este link é inválido ou expirou.");
});

test("senha com menos de 6 caracteres é recusada e com 6 é aceita", async () => {
  await convidarUsuario(ctx, await administrador(), convite);

  await expect(
    definirSenhaComToken(ctx, { token: tokenDoEmail(enviados[0]), senha: "12345" }),
  ).rejects.toThrow("A senha precisa ter pelo menos 6 caracteres.");
  await definirSenhaComToken(ctx, { token: tokenDoEmail(enviados[0]), senha: "123123" });
  const sessao = await entrar(ctx, { email: "nina", senha: "123123" });
  expect(await usuarioDaSessao(ctx, sessao.token)).toMatchObject({
    username: "nina",
    email: "nina@exemplo.com",
  });
});

test("convite aceita username customizado e recusa username inválido ou duplicado", async () => {
  const admin = await administrador();
  await convidarUsuario(ctx, admin, {
    email: "joao.silva@empresa.com",
    username: "jsilva",
    nome: "João Silva",
    papel: "desenvolvedor",
  });

  await expect(
    convidarUsuario(ctx, admin, {
      email: "outro@empresa.com",
      username: "jsilva",
      nome: "Outro",
      papel: "negocio",
    }),
  ).rejects.toThrow("Já existe um usuário com este username.");

  await expect(
    convidarUsuario(ctx, admin, {
      email: "terceiro@empresa.com",
      username: "inválido com espaço",
      nome: "Terceiro",
      papel: "negocio",
    }),
  ).rejects.toThrow("Use apenas letras, números, ponto, hífen ou sublinhado no username");
});

test("convidar de novo quem ainda não definiu a senha envia um link novo e anula o anterior", async () => {
  const admin = await administrador();
  await convidarUsuario(ctx, admin, convite);
  await convidarUsuario(ctx, admin, convite);

  expect(enviados).toHaveLength(2);
  await expect(
    definirSenhaComToken(ctx, { token: tokenDoEmail(enviados[0]), senha: SENHA }),
  ).rejects.toThrow("Este link é inválido ou expirou.");
  await definirSenhaComToken(ctx, { token: tokenDoEmail(enviados[1]), senha: SENHA });
});

test("não é possível convidar um e-mail que já tem conta ativa", async () => {
  const nina = await usuarioDeNegocio("Nina");

  await expect(
    convidarUsuario(ctx, await administrador(), { ...convite, email: nina.email }),
  ).rejects.toThrow("Já existe um usuário com este e-mail.");
});

test("convite com e-mail malformado é recusado", async () => {
  await expect(
    convidarUsuario(ctx, await administrador(), { ...convite, email: "sem-arroba" }),
  ).rejects.toThrow("Informe um e-mail válido.");
});

test("só o Administrador convida", async () => {
  await expect(convidarUsuario(ctx, await desenvolvedor(), convite)).rejects.toThrow(AcessoNegado);
  await expect(convidarUsuario(ctx, await usuarioDeNegocio("Bia"), convite)).rejects.toThrow(
    AcessoNegado,
  );
});

test("o usuário redefine a senha por e-mail e a senha antiga deixa de valer", async () => {
  const nina = await usuarioDeNegocio("Nina");
  enviados.length = 0;

  await pedirRedefinicaoDeSenha(ctx, { email: nina.email });
  expect(enviados[0].para).toBe(nina.email);
  await definirSenhaComToken(ctx, {
    token: tokenDoEmail(enviados[0]),
    senha: "senha-nova-comprida",
  });

  await expect(entrar(ctx, { email: nina.email, senha: SENHA })).rejects.toThrow(
    CredenciaisInvalidas,
  );
  await entrar(ctx, { email: nina.email, senha: "senha-nova-comprida" });
});

test("redefinir a senha encerra as sessões abertas do usuário", async () => {
  const nina = await usuarioDeNegocio("Nina");
  const sessao = await entrar(ctx, { email: nina.email, senha: SENHA });
  enviados.length = 0;

  await pedirRedefinicaoDeSenha(ctx, { email: nina.email });
  await definirSenhaComToken(ctx, {
    token: tokenDoEmail(enviados[0]),
    senha: "senha-nova-comprida",
  });

  expect(await usuarioDaSessao(ctx, sessao.token)).toBeNull();
});

test("a senha nova entra mesmo depois do bloqueio por senhas erradas", async () => {
  const nina = await usuarioDeNegocio("Nina");
  for (let i = 0; i < 5; i++) {
    await expect(entrar(ctx, { email: nina.email, senha: "errada" })).rejects.toThrow(CredenciaisInvalidas);
  }
  await expect(entrar(ctx, { email: nina.email, senha: SENHA })).rejects.toThrow(CredenciaisInvalidas);
  enviados.length = 0;

  await pedirRedefinicaoDeSenha(ctx, { email: nina.email });
  await definirSenhaComToken(ctx, { token: tokenDoEmail(enviados[0]), senha: "senha-nova-comprida" });

  await entrar(ctx, { email: nina.email, senha: "senha-nova-comprida" });
});

test("o link de senha diz de quem é, só enquanto vale", async () => {
  const nina = await usuarioDeNegocio("Nina");
  enviados.length = 0;
  await pedirRedefinicaoDeSenha(ctx, { email: nina.email });
  const token = tokenDoEmail(enviados[0]);

  expect(await emailDoLinkDeSenha(ctx, token)).toBe(nina.email);
  expect(await emailDoLinkDeSenha(ctx, "outro")).toBeNull();
  avancarHoras(2);
  expect(await emailDoLinkDeSenha(ctx, token)).toBeNull();
});

test("o link de redefinição expira em 1 hora", async () => {
  const nina = await usuarioDeNegocio("Nina");
  enviados.length = 0;
  await pedirRedefinicaoDeSenha(ctx, { email: nina.email });
  avancarHoras(2);

  await expect(
    definirSenhaComToken(ctx, { token: tokenDoEmail(enviados[0]), senha: SENHA }),
  ).rejects.toThrow("Este link é inválido ou expirou.");
});

test("pedir redefinição para e-mail desconhecido não envia nada e não acusa erro", async () => {
  await pedirRedefinicaoDeSenha(ctx, { email: "ninguem@exemplo.com" });

  expect(enviados).toHaveLength(0);
});

test("usuário desativado não entra, perde a sessão aberta e não recebe redefinição", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const sessao = await entrar(ctx, { email: nina.email, senha: SENHA });
  enviados.length = 0;

  await desativarUsuario(ctx, admin, nina.id);

  expect(await usuarioDaSessao(ctx, sessao.token)).toBeNull();
  await expect(entrar(ctx, { email: nina.email, senha: SENHA })).rejects.toThrow(
    CredenciaisInvalidas,
  );
  await pedirRedefinicaoDeSenha(ctx, { email: nina.email });
  expect(enviados).toHaveLength(0);
});

test("usuário desativado continua na lista do Administrador, marcado como desativado", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  await convidarUsuario(ctx, admin, { email: "davi@exemplo.com", nome: "Davi", papel: "desenvolvedor" });

  await desativarUsuario(ctx, admin, nina.id);

  expect(await listarUsuarios(ctx, admin)).toEqual([
    expect.objectContaining({ nome: "Ana Admin", situacao: "ativo" }),
    expect.objectContaining({ nome: "Davi", situacao: "convidado" }),
    expect.objectContaining({ nome: "Nina", situacao: "desativado" }),
  ]);
});

test("o Administrador não desativa a si mesmo", async () => {
  const admin = await administrador();

  await expect(desativarUsuario(ctx, admin, admin.id)).rejects.toThrow(
    "Você não pode desativar a si mesmo.",
  );
});

test("só o Administrador lista e desativa usuários", async () => {
  const davi = await desenvolvedor();
  const nina = await usuarioDeNegocio("Nina");

  await expect(listarUsuarios(ctx, davi)).rejects.toThrow(AcessoNegado);
  await expect(listarUsuarios(ctx, nina)).rejects.toThrow(AcessoNegado);
  await expect(desativarUsuario(ctx, davi, nina.id)).rejects.toThrow(AcessoNegado);
  await expect(desativarUsuario(ctx, nina, davi.id)).rejects.toThrow(AcessoNegado);
});

test("reenviar o convite com outro nome ou papel corrige os dados do convidado", async () => {
  const admin = await administrador();
  await convidarUsuario(ctx, admin, convite);

  await convidarUsuario(ctx, admin, { ...convite, nome: "Nina Souza", papel: "desenvolvedor" });

  expect(await listarUsuarios(ctx, admin)).toContainEqual(
    expect.objectContaining({ nome: "Nina Souza", papel: "desenvolvedor", situacao: "convidado" }),
  );
});

test("se o e-mail do convite falha, o Administrador é avisado e pode reenviar", async () => {
  const admin = await administrador();
  derrubarCorreio();

  await expect(convidarUsuario(ctx, admin, convite)).rejects.toThrow(
    "O convite foi registrado, mas o e-mail não pôde ser enviado. Use Reenviar convite.",
  );
  expect(await listarUsuarios(ctx, admin)).toContainEqual(
    expect.objectContaining({ nome: "Nina", situacao: "convidado" }),
  );
});

test("falha no e-mail de redefinição não aparece para quem pediu", async () => {
  const nina = await usuarioDeNegocio("Nina");
  derrubarCorreio();

  await expect(pedirRedefinicaoDeSenha(ctx, { email: nina.email })).resolves.toBeUndefined();
});

test("desativar com um id malformado é recusado sem quebrar", async () => {
  await expect(desativarUsuario(ctx, await administrador(), "nao-e-um-id")).rejects.toThrow(
    "Usuário não encontrado.",
  );
});

test("a partir do 4º pedido de redefinição na mesma hora, nada é enviado", async () => {
  const nina = await usuarioDeNegocio("Nina");
  enviados.length = 0;

  for (let i = 0; i < 4; i++) await pedirRedefinicaoDeSenha(ctx, { email: nina.email });
  expect(enviados).toHaveLength(3);

  avancarHoras(1.1);
  await pedirRedefinicaoDeSenha(ctx, { email: nina.email });
  expect(enviados).toHaveLength(4);
});

test("pedidos de redefinição pelo username contam junto com os pelo e-mail", async () => {
  const nina = await usuarioDeNegocio("Nina");
  enviados.length = 0;

  await pedirRedefinicaoDeSenha(ctx, { email: nina.email });
  await pedirRedefinicaoDeSenha(ctx, { email: nina.username });
  await pedirRedefinicaoDeSenha(ctx, { email: nina.email });
  await pedirRedefinicaoDeSenha(ctx, { email: nina.username });

  expect(enviados).toHaveLength(3);
});

test("muitos pedidos de redefinição da mesma origem bloqueiam essa origem, e só ela", async () => {
  const nina = await usuarioDeNegocio("Nina");
  for (let i = 0; i < 10; i++) {
    await pedirRedefinicaoDeSenha(ctx, { email: `x${i}@exemplo.com`, origem: "203.0.113.9" });
  }
  enviados.length = 0;

  await pedirRedefinicaoDeSenha(ctx, { email: nina.email, origem: "203.0.113.9" });
  expect(enviados).toHaveLength(0);

  await pedirRedefinicaoDeSenha(ctx, { email: nina.email, origem: "198.51.100.7" });
  expect(enviados).toHaveLength(1);
});

test("o username sugerido pelo e-mail perde acentos e caracteres fora do padrão", async () => {
  await convidarUsuario(ctx, await administrador(), {
    email: "Otávio+Silva@exemplo.com",
    nome: "Otávio",
    papel: "negocio",
  });

  const usuarios = await listarUsuarios(ctx, await administrador());
  expect(usuarios.find((u) => u.nome === "Otávio")).toMatchObject({ username: "otaviosilva" });
});

const cadastroDe = (u: { email: string; username: string; nome: string; papel: Papel }) => ({
  email: u.email,
  username: u.username,
  nome: u.nome,
  papel: u.papel,
});

test("o Administrador corrige nome, username, e-mail e papel", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");

  await editarUsuario(ctx, admin, nina.id, {
    nome: " Nina Souza ",
    username: "nina.souza",
    email: "Nina.Souza@Exemplo.com",
    papel: "gerente",
  });

  expect((await listarUsuarios(ctx, admin)).find((u) => u.id === nina.id)).toMatchObject({
    nome: "Nina Souza",
    username: "nina.souza",
    email: "nina.souza@exemplo.com",
    papel: "gerente",
    situacao: "ativo",
  });
  await expect(entrar(ctx, { email: "nina.souza", senha: SENHA })).resolves.toBeDefined();
});

test("trocar o e-mail encerra as sessões e invalida o convite enviado ao endereço antigo", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const sessao = await entrar(ctx, { email: nina.email, senha: SENHA });
  await convidarUsuario(ctx, admin, { email: "davi@exemplo.com", nome: "Davi", papel: "desenvolvedor" });
  const conviteAntigo = tokenDoEmail(enviados.at(-1)!);
  const davi = (await listarUsuarios(ctx, admin)).find((u) => u.nome === "Davi")!;

  await editarUsuario(ctx, admin, nina.id, { ...cadastroDe(nina), email: "nina@outro.com" });
  await editarUsuario(ctx, admin, davi.id, { ...cadastroDe(davi), email: "davi@outro.com" });

  expect(await usuarioDaSessao(ctx, sessao.token)).toBeNull();
  await expect(definirSenhaComToken(ctx, { token: conviteAntigo, senha: SENHA })).rejects.toThrow(
    "Este link é inválido ou expirou.",
  );
});

test("editar sem trocar o e-mail mantém as sessões", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const sessao = await entrar(ctx, { email: nina.email, senha: SENHA });

  await editarUsuario(ctx, admin, nina.id, { ...cadastroDe(nina), nome: "Nina Souza" });

  expect(await usuarioDaSessao(ctx, sessao.token)).toMatchObject({ nome: "Nina Souza" });
});

test("e-mail ou username de outra pessoa são recusados na edição", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  const davi = await desenvolvedor("Davi");

  await expect(
    editarUsuario(ctx, admin, nina.id, { ...cadastroDe(nina), email: davi.email }),
  ).rejects.toThrow("Já existe um usuário com este e-mail.");
  await expect(
    editarUsuario(ctx, admin, nina.id, { ...cadastroDe(nina), username: davi.username }),
  ).rejects.toThrow("Já existe um usuário com este username.");
});

test("o último Administrador ativo não deixa de ser Administrador", async () => {
  const admin = await administrador();

  await expect(
    editarUsuario(ctx, admin, admin.id, { ...cadastroDe(admin), papel: "gerente" }),
  ).rejects.toThrow("O Intervo precisa de ao menos um Administrador ativo.");

  await convidarUsuario(ctx, admin, { email: "bruno@exemplo.com", nome: "Bruno", papel: "administrador" });
  await definirSenhaComToken(ctx, { token: tokenDoEmail(enviados.at(-1)!), senha: SENHA });
  await editarUsuario(ctx, admin, admin.id, { ...cadastroDe(admin), papel: "gerente" });
  expect((await listarUsuarios(ctx, await entrarComoBruno())).find((u) => u.id === admin.id)).toMatchObject({
    papel: "gerente",
  });
});

async function entrarComoBruno() {
  const { token } = await entrar(ctx, { email: "bruno@exemplo.com", senha: SENHA });
  return (await usuarioDaSessao(ctx, token))!;
}

test("um Administrador convidado que nunca entrou não conta como Administrador ativo", async () => {
  const admin = await administrador();
  await convidarUsuario(ctx, admin, { email: "bruno@exemplo.com", nome: "Bruno", papel: "administrador" });

  await expect(
    editarUsuario(ctx, admin, admin.id, { ...cadastroDe(admin), papel: "desenvolvedor" }),
  ).rejects.toThrow("O Intervo precisa de ao menos um Administrador ativo.");
});

test("mudar o papel mantém os vínculos com os Projetos", async () => {
  const admin = await administrador();
  const davi = await desenvolvedor("Davi");
  await projetoCom("Portal", davi);

  await editarUsuario(ctx, admin, davi.id, { ...cadastroDe(davi), papel: "negocio" });
  await editarUsuario(ctx, admin, davi.id, { ...cadastroDe(davi), papel: "gerente" });

  const { token } = await entrar(ctx, { email: davi.email, senha: SENHA });
  const daviGerente = (await usuarioDaSessao(ctx, token))!;
  expect(daviGerente.papel).toBe("gerente");
  expect((await listarProjetos(ctx, daviGerente)).map((p) => p.nome)).toEqual(["Portal"]);
});

test("só o Administrador edita e reativa; Solicitante externo e papel externo ficam de fora", async () => {
  const admin = await administrador();
  const gil = await gerente("Gil");
  const nina = await usuarioDeNegocio("Nina");

  await expect(editarUsuario(ctx, gil, nina.id, cadastroDe(nina))).rejects.toThrow(AcessoNegado);
  await expect(reativarUsuario(ctx, gil, nina.id)).rejects.toThrow(AcessoNegado);
  await expect(
    editarUsuario(ctx, admin, nina.id, { ...cadastroDe(nina), papel: "externo" }),
  ).rejects.toThrow("Escolha um papel.");
});

test("reativado entra de novo com a senha que tinha", async () => {
  const admin = await administrador();
  const nina = await usuarioDeNegocio("Nina");
  await desativarUsuario(ctx, admin, nina.id);

  await reativarUsuario(ctx, admin, nina.id);

  await expect(entrar(ctx, { email: nina.email, senha: SENHA })).resolves.toBeDefined();
  expect((await listarUsuarios(ctx, admin)).find((u) => u.id === nina.id)?.situacao).toBe("ativo");
});

test("convidado desativado volta como convite pendente ao ser reativado", async () => {
  const admin = await administrador();
  await convidarUsuario(ctx, admin, { email: "davi@exemplo.com", nome: "Davi", papel: "desenvolvedor" });
  const davi = (await listarUsuarios(ctx, admin)).find((u) => u.nome === "Davi")!;
  await desativarUsuario(ctx, admin, davi.id);

  await reativarUsuario(ctx, admin, davi.id);

  expect((await listarUsuarios(ctx, admin)).find((u) => u.id === davi.id)?.situacao).toBe("convidado");
});
