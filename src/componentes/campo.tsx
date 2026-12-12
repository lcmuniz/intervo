import { campo, rotulo } from "./estilos";

export function Campo({
  nome,
  titulo,
  dica,
  ...resto
}: {
  nome: string;
  titulo: string;
  /** Texto de ajuda abaixo do campo, lido junto com ele por leitores de tela. */
  dica?: string;
} & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={nome} className={rotulo}>
        {titulo}
      </label>
      <input
        id={nome}
        name={nome}
        className={campo}
        // fora das telas de acesso, o gerenciador de senhas não deve oferecer preenchimento
        autoComplete="off"
        spellCheck={resto.type === "email" ? false : undefined}
        aria-describedby={dica ? `dica-${nome}` : undefined}
        {...resto}
      />
      {dica && (
        <p id={`dica-${nome}`} className="text-sm text-apoio">
          {dica}
        </p>
      )}
    </div>
  );
}
