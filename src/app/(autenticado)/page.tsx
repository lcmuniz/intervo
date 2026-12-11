import { exigirUsuario } from "@/servidor/sessao";

export default async function PaginaInicial() {
  const usuario = await exigirUsuario();

  return (
    <>
      <h1 className="text-2xl font-semibold">Olá, {usuario.nome}</h1>
      <p className="mt-2 text-neutral-600">Ainda não há Projetos por aqui.</p>
    </>
  );
}
