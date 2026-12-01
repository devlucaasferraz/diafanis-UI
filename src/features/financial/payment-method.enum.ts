// Gerado por: python manage.py export_payment_methods --format typescript
// Fonte canônica: faturas.enums.FormaPagamento. Não editar manualmente.
export enum PaymentMethod {
  PIX = 'PIX',
  TRANSFERENCIA_BANCARIA = 'TRANSFERENCIA_BANCARIA',
  BOLETO = 'BOLETO',
  CARTAO_CREDITO = 'CARTAO_CREDITO',
  CARTAO_DEBITO = 'CARTAO_DEBITO',
  DINHEIRO = 'DINHEIRO',
  OUTRO = 'OUTRO',
}

export const paymentMethodDefinitions = [
  { value: PaymentMethod.PIX, label: "Pix" },
  { value: PaymentMethod.TRANSFERENCIA_BANCARIA, label: "Transferência bancária" },
  { value: PaymentMethod.BOLETO, label: "Boleto" },
  { value: PaymentMethod.CARTAO_CREDITO, label: "Cartão de crédito" },
  { value: PaymentMethod.CARTAO_DEBITO, label: "Cartão de débito" },
  { value: PaymentMethod.DINHEIRO, label: "Dinheiro" },
  { value: PaymentMethod.OUTRO, label: "Outro" },
] as const;
