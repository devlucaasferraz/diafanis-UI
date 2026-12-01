export type PersonType = 'PF' | 'PJ';

export interface ClientAddress {
  cep: string; logradouro: string; numero: string; complemento: string; bairro: string; cidade: string; estado: string;
}

export interface ClientRecord {
  id: string;
  name: string;
  fullName: string;
  birthDate: string;
  phone: string;
  cpf: string;
  personType?: PersonType;
  cnpj?: string;
  address?: ClientAddress | null;
  createdAt?: string;
  updatedAt?: string;
}
