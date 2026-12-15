import Image from "next/image";
import { secoesDoPapel, type IdDoTopico } from "@/ajuda/topicos";
import type { Papel } from "@/db/esquema";

/** `**assim**` vira negrito; o resto é texto puro. */
const comDestaques = (texto: string) =>
  texto.split("**").map((parte, i) =>
    i % 2 ? (
      <strong key={i} className="font-semibold">
        {parte}
      </strong>
    ) : (
      parte
    ),
  );

/** As seções de um tópico que valem para o papel. O título do tópico é de quem chama. */
export function TopicoDeAjuda({ id, papel }: { id: IdDoTopico; papel: Papel }) {
  return (
    <div className="flex flex-col gap-6">
      {secoesDoPapel(id, papel).map((secao) => (
        <section key={secao.titulo}>
          <h3 className="font-semibold">{secao.titulo}</h3>
          {secao.texto && <p className="mt-1 max-w-prose">{comDestaques(secao.texto)}</p>}
          {secao.passos && (
            <ul className="mt-2 flex max-w-prose list-disc flex-col gap-1.5 pl-5 marker:text-apoio">
              {secao.passos.map((passo) => (
                <li key={passo}>{comDestaques(passo)}</li>
              ))}
            </ul>
          )}
          {secao.imagem && (
            <a
              href={`/ajuda/${secao.imagem.arquivo}.png`}
              target="_blank"
              aria-label={`Ampliar em nova aba: ${secao.imagem.alt}`}
              className="mt-3 block overflow-hidden rounded-lg border border-linha"
            >
              {/* unoptimized: em produção a pasta .next é só de leitura, e o otimizador não teria onde guardar */}
              <Image
                unoptimized
                src={`/ajuda/${secao.imagem.arquivo}.png`}
                alt={secao.imagem.alt}
                width={1280}
                height={800}
                className="h-auto w-full"
              />
            </a>
          )}
        </section>
      ))}
    </div>
  );
}
