/** Desmarcado por padrão: o nome do Projeto só aparece na internet por decisão explícita. */
export function CampoProjetoPublico({ publico = false }: { publico?: boolean }) {
  return (
    <label className="flex min-h-11 items-start gap-2 text-sm sm:min-h-6">
      <input type="checkbox" name="publico" value="sim" defaultChecked={publico} className="mt-0.5" />
      Projeto público: aceita Chamados de pessoas sem conta, pelo formulário público
    </label>
  );
}
