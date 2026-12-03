# VeícMatch

A atualização da curadoria usa as abas **Catálogo** e **Justificativas das notas** da Central e a aba **Anúncios** do Motor 2. A exportação aceita justificativas com nota vigente idêntica, fundamento e fonte. A aba **Propostas** fica fora da exportação.

Para atualizar a prévia, execute `node exportar-curadoria.mjs` com as variáveis `VEICMATCH_CURADORIA_ID`, `VEICMATCH_MOTOR_PERFIL_ID` e `VEICMATCH_SHEETS_ACCESS_TOKEN`. O token do Google precisa ter acesso somente de leitura às duas planilhas e deve ficar no ambiente de execução. Revise os dois arquivos gerados antes de incorporá-los à branch.

O Motor 1 consulta os fundamentos pelo ID ou endereço do anúncio. Vínculos conflitantes ficam sem exibição. O Motor 2 também confere a nota apresentada pelo Apps Script antes de exibir seu fundamento.
