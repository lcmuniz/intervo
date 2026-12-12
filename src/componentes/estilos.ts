// Classes compartilhadas. As cores são os tokens de globals.css; ver design-system/intervo/PLANO.md.

/** Alvo de toque de 44px no celular; mais compacto onde há ponteiro fino. */
const alvo = "min-h-11 sm:min-h-10";

const transicao = "transition-colors duration-150 motion-reduce:transition-none";

export const campo = `w-full ${alvo} rounded-lg border border-contorno bg-papel px-3 py-2 text-tinta placeholder:text-apoio ${transicao} hover:border-teal-escuro focus-visible:border-teal-escuro`;

const botao = `inline-flex ${alvo} items-center justify-center rounded-lg px-4 py-2 text-center font-semibold ${transicao} disabled:opacity-60`;

/** A ação principal da tela. Uma por tela. */
export const botaoDeAcao = `${botao} bg-acao text-white hover:bg-acao-escura`;

/** O botão que conclui um formulário. */
export const botaoPrimario = `${botao} bg-teal-escuro text-white hover:bg-tinta`;

/** Para o que não dá para desfazer: só aparece no passo de confirmação. */
export const botaoDePerigo = `${botao} bg-erro px-3 text-sm text-white hover:bg-tinta`;

export const botaoSecundario = `${botao} border border-linha bg-papel px-3 text-sm font-medium text-tinta hover:border-teal hover:bg-fundo`;

export const cartao = "rounded-xl border border-linha bg-papel p-5";

export const rotulo = "text-sm font-medium text-tinta";

export const link = `font-medium text-teal-escuro underline decoration-linha decoration-2 underline-offset-2 ${transicao} hover:decoration-teal-escuro`;

export const tituloDePagina = "text-2xl font-bold tracking-tight text-balance break-words text-tinta";
export const tituloDeSecao = "text-lg font-semibold text-tinta";
