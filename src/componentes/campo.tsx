import { campo, rotulo } from "./estilos";

export function Campo({
  nome,
  titulo,
  dica,
  id = nome,
  ...resto
}: {
  nome: string;
  /** Só quando o mesmo campo aparece mais de uma vez na página, como em formulários por linha. */
  id?: string;
  titulo: string;
  /** Texto de ajuda abaixo do campo, lido junto com ele por leitores de tela. */
  dica?: string;
} & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className={rotulo}>
        {titulo}
      </label>
      <input
        id={id}
        name={nome}
        className={campo}
        // fora das telas de acesso, o gerenciador de senhas não deve oferecer preenchimento
        autoComplete="off"
        spellCheck={resto.type === "email" ? false : undefined}
        aria-describedby={dica ? `dica-${id}` : undefined}
        {...resto}
      />
      {dica && (
        <p id={`dica-${id}`} className="text-sm text-apoio">
          {dica}
        </p>
      )}
    </div>
  );
}
