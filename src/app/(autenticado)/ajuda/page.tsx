import { redirect } from "next/navigation";
import { exigirUsuario } from "@/servidor/sessao";

export default async function PaginaDeAjuda() {
  redirect(`/ajuda/${(await exigirUsuario()).papel}`);
}
