import { campo, rotulo } from "./estilos";

export function Campo({
  nome,
  titulo,
  ...resto
}: { nome: string; titulo: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={nome} className={rotulo}>
        {titulo}
      </label>
      <input id={nome} name={nome} className={campo} {...resto} />
    </div>
  );
}
