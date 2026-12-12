import type { Papel } from "@/db/esquema";

export const nomeDoPapel: Record<Papel, string> = {
  administrador: "Administrador",
  gerente: "Gerente",
  desenvolvedor: "Desenvolvedor",
  negocio: "Usuário de negócio",
  externo: "Solicitante externo",
};
