import { type listarComentarios, TAMANHO_MAXIMO_DO_COMENTARIO } from "@/casos-de-uso/comentarios";
import type { EstadoDaAcao } from "@/servidor/acao";
import { ListaDeAnexos } from "./anexos";
import { dataEHora } from "./chamados";
import { botaoPrimario, botaoSecundario, campo, rotulo } from "./estilos";
import { Formulario } from "./formulario";
import { Janela } from "./janela";
import { TextoComMencoes } from "./texto-com-mencoes";

/** A conversa de um Chamado ou de um Item. Cada pessoa edita só os próprios comentários. */
export function ListaDeComentarios({
  comentarios,
  acaoEditar,
}: {
  comentarios: Awaited<ReturnType<typeof listarComentarios>>;
  acaoEditar: (estado: EstadoDaAcao, formulario: FormData) => Promise<EstadoDaAcao>;
}) {
  if (comentarios.length === 0) return <p className="mt-2 text-apoio">Nenhum comentário ainda.</p>;
  return (
    <ol className="mt-3 flex flex-col gap-3">
      {comentarios.map((comentario) => (
        <li
          key={comentario.id}
          className={`rounded-lg border p-3 ${
            comentario.interno
              ? "border-aviso/40 bg-aviso-fundo"
              : "border-linha bg-fundo"
          }`}
        >
          <p className="text-sm">
            <span className="font-medium">{comentario.autor}</span>
            {comentario.doTime && <span className="text-apoio"> (Time)</span>}
            {comentario.doSolicitanteExterno && (
              <span className="text-apoio"> (Solicitante externo)</span>
            )}{" "}
            <span className="text-apoio tabular-nums">em {dataEHora(comentario.criadoEm)}</span>
            {comentario.editadoEm && (
              <span className="text-apoio" title={`Editado em ${dataEHora(comentario.editadoEm)}`}>
                {" "}
                (editado)
              </span>
            )}
            {comentario.paraOSolicitante && (
              <span className="ml-2 rounded-full bg-papel px-2 py-0.5 text-xs font-semibold text-teal-escuro">
                Enviado ao Solicitante
              </span>
            )}
            {comentario.interno && (
              <span className="ml-2 rounded-full bg-papel px-2 py-0.5 text-xs font-semibold text-aviso">
                Interno: só o Time vê
              </span>
            )}
          </p>
          <p className="mt-1 max-w-prose break-words whitespace-pre-wrap">
            <TextoComMencoes texto={comentario.texto} />
          </p>
          <ListaDeAnexos anexos={comentario.anexos} />
          {comentario.doAtor && (
            <div className="mt-2">
              <Janela abrir="Editar" titulo="Editar comentário" classeDoBotao={botaoSecundario}>
                <Formulario
                  acao={acaoEditar}
                  enviar="Salvar comentário"
                  classeDoBotao={`${botaoPrimario} self-start`}
                >
                  <input type="hidden" name="comentarioId" value={comentario.id} />
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor={`texto-${comentario.id}`} className={rotulo}>
                      Texto
                    </label>
                    <textarea
                      id={`texto-${comentario.id}`}
                      name="texto"
                      rows={4}
                      required
                      maxLength={TAMANHO_MAXIMO_DO_COMENTARIO}
                      defaultValue={comentario.texto}
                      className={campo}
                    />
                  </div>
                </Formulario>
              </Janela>
            </div>
          )}
        </li>
      ))}
    </ol>
  );
}
