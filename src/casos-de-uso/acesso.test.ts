import { count } from "drizzle-orm";
import { expect, test } from "vitest";
import { tentativas } from "@/db/esquema";
import { contextoDeTeste } from "../../testes/contexto";
import {
  CredenciaisInvalidas,
  entrar,
  garantirAdministradorInicial,
  sair,
  usuarioDaSessao,
} from "./acesso";

const { ctx, avancarDias, avancarHoras } = contextoDeTeste();

const admin = {
  email: "admin@exemplo.com",
  nome: "Ana Admin",
  senha: "senha-bem-comprida",
};

test("o Administrador inicial entra com e-mail e senha", async () => {
  await garantirAdministradorInicial(ctx, admin);

  const sessao = await entrar(ctx, { email: admin.email, senha: admin.senha });

  expect(await usuarioDaSessao(ctx, sessao.token)).toMatchObject({
    email: "admin@exemplo.com",
    nome: "Ana Admin",
    papel: "administrador",
  });
});

test("o e-mail é aceito com maiúsculas e espaços em volta", async () => {
  await garantirAdministradorInicial(ctx, admin);

  const sessao = await entrar(ctx, {
    email: "  Admin@Exemplo.com ",
    senha: admin.senha,
  });

  expect(await usuarioDaSessao(ctx, sessao.token)).not.toBeNull();
});

test("senha errada e e-mail desconhecido são recusados com o mesmo erro", async () => {
  await garantirAdministradorInicial(ctx, admin);

  const senhaErrada = entrar(ctx, { email: admin.email, senha: "outra-senha" });
  const emailDesconhecido = entrar(ctx, {
    email: "ninguem@exemplo.com",
    senha: admin.senha,
  });

  await expect(senhaErrada).rejects.toThrow(CredenciaisInvalidas);
  await expect(emailDesconhecido).rejects.toThrow(CredenciaisInvalidas);
  await expect(senhaErrada).rejects.toThrow("E-mail, username ou senha incorretos.");
  await expect(emailDesconhecido).rejects.toThrow("E-mail, username ou senha incorretos.");
});

test("o usuário pode entrar usando o username em vez do e-mail", async () => {
  await garantirAdministradorInicial(ctx, admin);

  const sessao = await entrar(ctx, { email: "  ADMIN ", senha: admin.senha });

  expect(await usuarioDaSessao(ctx, sessao.token)).toMatchObject({
    email: "admin@exemplo.com",
    username: "admin",
    nome: "Ana Admin",
  });
});

test("um token que não corresponde a nenhuma sessão não identifica ninguém", async () => {
  await garantirAdministradorInicial(ctx, admin);

  expect(await usuarioDaSessao(ctx, "token-inventado")).toBeNull();
});

test("depois de sair, a sessão deixa de valer", async () => {
  await garantirAdministradorInicial(ctx, admin);
  const sessao = await entrar(ctx, { email: admin.email, senha: admin.senha });

  await sair(ctx, sessao.token);

  expect(await usuarioDaSessao(ctx, sessao.token)).toBeNull();
});

test("a sessão vale por 7 dias e depois expira", async () => {
  await garantirAdministradorInicial(ctx, admin);
  const sessao = await entrar(ctx, { email: admin.email, senha: admin.senha });

  avancarDias(6);
  expect(await usuarioDaSessao(ctx, sessao.token)).not.toBeNull();

  avancarDias(2);
  expect(await usuarioDaSessao(ctx, sessao.token)).toBeNull();
});

test("garantir o Administrador inicial de novo não troca a senha de quem já existe", async () => {
  await garantirAdministradorInicial(ctx, admin);
  await garantirAdministradorInicial(ctx, { ...admin, senha: "senha-nova-qualquer" });

  await expect(
    entrar(ctx, { email: admin.email, senha: "senha-nova-qualquer" }),
  ).rejects.toThrow(CredenciaisInvalidas);
  await expect(
    entrar(ctx, { email: admin.email, senha: admin.senha }),
  ).resolves.toBeDefined();
});

test("entrar de novo não derruba uma sessão ainda válida", async () => {
  await garantirAdministradorInicial(ctx, admin);
  const primeira = await entrar(ctx, { email: admin.email, senha: admin.senha });

  avancarDias(1);
  await entrar(ctx, { email: admin.email, senha: admin.senha });

  expect(await usuarioDaSessao(ctx, primeira.token)).not.toBeNull();
});

async function errarSenha(vezes: number, dados: { email: string; origem?: string }) {
  for (let i = 0; i < vezes; i++) {
    await expect(entrar(ctx, { ...dados, senha: "senha-errada" })).rejects.toThrow(
      CredenciaisInvalidas,
    );
  }
}

test("depois de 5 senhas erradas, até a senha certa é recusada com o mesmo erro", async () => {
  await garantirAdministradorInicial(ctx, admin);
  await errarSenha(5, { email: admin.email });

  await expect(entrar(ctx, { email: admin.email, senha: admin.senha })).rejects.toThrow(
    "E-mail, username ou senha incorretos.",
  );
});

test("senhas erradas simultâneas não passam juntas do limite", async () => {
  await garantirAdministradorInicial(ctx, admin);
  const resultados = await Promise.allSettled(
    Array.from({ length: 12 }, () => entrar(ctx, { email: admin.email, senha: "errada-de-proposito" })),
  );
  expect(resultados.every((r) => r.status === "rejected")).toBe(true);
  const [{ total }] = await ctx.db.select({ total: count() }).from(tentativas);
  // só 5 tentativas chegaram a ser gravadas: as outras foram barradas antes de conferir a senha
  expect(total).toBe(5);
});

test("o bloqueio por senhas erradas passa depois de 15 minutos", async () => {
  await garantirAdministradorInicial(ctx, admin);
  await errarSenha(5, { email: admin.email });

  avancarHoras(16 / 60);

  await expect(entrar(ctx, { email: admin.email, senha: admin.senha })).resolves.toBeDefined();
});

test("e-mail e username da mesma pessoa contam juntos para o bloqueio", async () => {
  await garantirAdministradorInicial(ctx, admin);
  await errarSenha(3, { email: admin.email });
  await errarSenha(2, { email: "admin" });

  await expect(entrar(ctx, { email: admin.email, senha: admin.senha })).rejects.toThrow(
    CredenciaisInvalidas,
  );
});

test("entrar com a senha certa zera as senhas erradas anteriores", async () => {
  await garantirAdministradorInicial(ctx, admin);
  await errarSenha(4, { email: admin.email });
  await entrar(ctx, { email: admin.email, senha: admin.senha });
  await errarSenha(4, { email: admin.email });

  await expect(entrar(ctx, { email: admin.email, senha: admin.senha })).resolves.toBeDefined();
});

test("muitas senhas erradas da mesma origem bloqueiam essa origem, e só ela", async () => {
  await garantirAdministradorInicial(ctx, admin);
  for (let i = 0; i < 20; i++) {
    await errarSenha(1, { email: `pessoa${i}@exemplo.com`, origem: "203.0.113.9" });
  }

  await expect(
    entrar(ctx, { email: admin.email, senha: admin.senha, origem: "203.0.113.9" }),
  ).rejects.toThrow(CredenciaisInvalidas);
  await expect(
    entrar(ctx, { email: admin.email, senha: admin.senha, origem: "198.51.100.7" }),
  ).resolves.toBeDefined();
});
