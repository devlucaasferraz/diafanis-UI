import { z } from 'zod';

const email = z.string().trim().email('Informe um e-mail válido.');

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Informe sua senha.'),
});

const password = z
  .string()
  .min(8, 'Use pelo menos 8 caracteres.')
  .regex(/[a-zA-Z]/, 'Inclua pelo menos uma letra.')
  .regex(/[0-9]/, 'Inclua pelo menos um número.');

export const signupAccountSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Informe seu nome completo.')
      .max(100, 'Use até 100 caracteres.'),
    email,
    password,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'As senhas precisam ser iguais.',
  });

export const signupOrgSchema = z.object({
  escritorioNome: z
    .string()
    .trim()
    .min(2, 'Informe o nome do escritório.')
    .max(150, 'Use até 150 caracteres.'),
  cnpj: z
    .string()
    .trim()
    .optional()
    .default('')
    .refine((val) => {
      const digits = val.replace(/\D/g, '');
      return digits.length === 0 || digits.length === 14;
    }, 'Informe um CNPJ válido com 14 dígitos.'),
  telefone: z.string().trim().max(20, 'Use até 20 caracteres.').optional().default(''),
  endereco: z.string().trim().max(255, 'Use até 255 caracteres.').optional().default(''),
  cidade: z.string().trim().max(100, 'Use até 100 caracteres.').optional().default(''),
  uf: z
    .string()
    .trim()
    .optional()
    .default('')
    .refine((val) => val === '' || /^[a-zA-Z]{2}$/.test(val), 'Use 2 letras (ex.: PE).'),
  cep: z
    .string()
    .trim()
    .optional()
    .default('')
    .refine((val) => {
      const digits = val.replace(/\D/g, '');
      return digits.length === 0 || digits.length === 8;
    }, 'Informe um CEP com 8 dígitos.'),
  regOab: z.string().trim().max(12, 'Use até 12 caracteres.').optional().default(''),
});

export const signupInviteSchema = z.object({
  codigoConvite: z
    .string()
    .trim()
    .min(4, 'Informe o código de convite da organização.')
    .max(20, 'Código de convite muito longo.'),
  regOab: z.string().trim().max(12, 'Use até 12 caracteres.').optional().default(''),
});

// Alias mantido para compatibilidade
export const signupSchema = signupAccountSchema;

export const recoverySchema = z.object({ email });
export const resetSchema = z
  .object({ password, confirmPassword: z.string() })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'As senhas precisam ser iguais.',
  });

export const pinSchema = z.object({
  pin: z.string().regex(/^\d{6}$/, 'Informe os 6 dígitos do código.'),
});
