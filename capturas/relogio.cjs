// Desloca o relógio do servidor das capturas para o "hoje" dos dados de exemplo, para que
// prazos e previsões apareçam como no meio da Sprint, seja qual for o dia em que o comando rodar.
const DateReal = Date;
const deslocamento = DateReal.parse("2026-12-10T20:00:00Z") - DateReal.now();
globalThis.Date = class extends DateReal {
  constructor(...args) {
    if (args.length) super(...args);
    else super(DateReal.now() + deslocamento);
  }
  static now() {
    return DateReal.now() + deslocamento;
  }
};
