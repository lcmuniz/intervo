import type { Metadata } from "next";
import Link from "next/link";
import { LIMITES_DO_SOLICITANTE_EXTERNO } from "@/casos-de-uso/anexos-armazenados";
import { listarProjetosParaChamadoExterno } from "@/casos-de-uso/chamado-externo";
import { CampoDeAnexos } from "@/componentes/anexos";
import { Campo } from "@/componentes/campo";
import { CamposDoChamado } from "@/componentes/campos-do-chamado";
import { botaoDeAcao, campo, link, rotulo } from "@/componentes/estilos";
import { Formulario } from "@/componentes/formulario";
import { TelaDeAcesso } from "@/componentes/tela-de-acesso";
import { contexto } from "@/servidor/contexto";
import { CAMPO_CARIMBO, CAMPO_ISCA, carimboDeAgora } from "@/servidor/prova-de-pessoa";
import { acaoAbrirChamadoExterno } from "./acoes";

export const metadata: Metadata = { title: "Abrir Chamado" };

// a lista de Projetos muda: nada de página gerada no build
export const dynamic = "force-dynamic";

export default async function PaginaAbrirChamadoExterno({
  searchParams,
}: {
  searchParams: Promise<{ p?: string | string[] }>;
}) {
  const projetos = await listarProjetosParaChamadoExterno(contexto());
  // ?p=<id> vem de um link divulgado para um Projeto: só vale se for um Projeto da lista
  const { p } = await searchParams;
  const escolhido = projetos.find((projeto) => projeto.id === p)?.id ?? "";

  return (
    <TelaDeAcesso
      larga
      titulo="Abrir Chamado"
      descricao="Conte o que precisa. A equipe responsável analisa o pedido, e você acompanha tudo por um link enviado ao seu e-mail."
    >
      {projetos.length === 0 ? (
        <p>Nenhum Projeto aceita Chamados externos no momento.</p>
      ) : (
        <Formulario
          acao={acaoAbrirChamadoExterno}
          enviar="Enviar Chamado"
          classeDoBotao={`${botaoDeAcao} self-start`}
        >
          <input type="hidden" name={CAMPO_CARIMBO} value={carimboDeAgora()} />
          {/* isca para robôs: fora da tela, da leitura e do Tab; pessoas nunca a preenchem */}
          <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
            <label htmlFor={CAMPO_ISCA}>Deixe em branco</label>
            <input id={CAMPO_ISCA} name={CAMPO_ISCA} type="text" tabIndex={-1} autoComplete="off" />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="projetoId" className={rotulo}>
              Projeto
            </label>
            <select id="projetoId" name="projetoId" required defaultValue={escolhido} className={campo}>
              <option value="" disabled>
                Escolha…
              </option>
              {projetos.map((projeto) => (
                <option key={projeto.id} value={projeto.id}>
                  {projeto.nome}
                </option>
              ))}
            </select>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo nome="nome" titulo="Seu nome" required maxLength={200} autoComplete="name" />
            <Campo nome="email" titulo="Seu e-mail" type="email" required autoComplete="email" />
          </div>
          <CamposDoChamado comTipo />
          <CampoDeAnexos
            limites={LIMITES_DO_SOLICITANTE_EXTERNO}
            titulo="Imagens ou PDF (opcional)"
            tipos="Capturas de tela ou fotos (PNG, JPG, GIF ou WebP) e documentos PDF."
          />
        </Formulario>
      )}
      <p className="mt-5 text-sm">
        Tem conta no Intervo?{" "}
        <Link href="/entrar" className={link}>
          Entre
        </Link>
      </p>
    </TelaDeAcesso>
  );
}
