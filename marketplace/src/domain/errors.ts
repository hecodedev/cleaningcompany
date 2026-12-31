/** Tradução dos códigos de erro devolvidos pelas funções do banco. */
export const errorMessages: Record<string, string> = {
  not_authenticated: "Sua sessão expirou. Entre novamente.",
  account_suspended: "Sua conta está suspensa.",
  forbidden: "Você não tem permissão para fazer isso.",
  not_found: "Este item não existe mais ou você não tem acesso a ele.",
  invalid_location: "Localização inválida.",
  invalid_radius: "Raio de busca inválido.",
  invalid_date: "Escolha uma data entre hoje e os próximos 12 meses.",
  invalid_file: "Um dos arquivos enviados não foi encontrado. Envie novamente.",
  invalid_city: "Cidade indisponível.",
  invalid_category: "Categoria indisponível.",
  invalid_categories: "Escolha de 1 a 5 categorias disponíveis.",
  invalid_neighborhood: "Bairro indisponível.",
  invalid_service_areas: "Escolha bairros atendidos válidos.",
  invalid_prices: "Informe de 1 a 6 preços de referência.",
  invalid_rating: "Escolha de 1 a 5 estrelas.",
  invalid_target: "Não é possível denunciar este item.",
  invalid_action: "Esta ação não se aplica a este item.",
  invalid_transition: "Não é possível mudar para esse status agora.",
  contact_info_not_allowed: "Não inclua telefone ou e-mail no texto.",
  location_outside_neighborhood: "Escolha um ponto dentro do bairro selecionado.",
  too_many_photos: "Você atingiu o limite de fotos.",
  rate_limited: "Você atingiu o limite diário para esta ação. Tente novamente amanhã.",
  professional_required: "Crie e publique seu perfil profissional para continuar.",
  professional_unavailable: "Este profissional não está mais disponível.",
  verification_exists: "Sua verificação já foi enviada ou aprovada.",
  own_opportunity: "Você não pode enviar proposta para o seu próprio anúncio.",
  opportunity_closed: "Esta oportunidade não está mais recebendo propostas.",
  opportunity_locked: "Esta oportunidade não pode mais ser editada.",
  has_active_contracts: "Cancele as contratações ativas antes de encerrar o anúncio.",
  duplicate_proposal: "Você já enviou uma proposta para esta oportunidade.",
  proposal_not_pending: "Esta proposta já foi respondida ou retirada.",
  proposal_not_accepted: "A proposta precisa ser aceita antes da contratação.",
  proposal_changed: "O profissional alterou o preço. Revise a proposta e tente de novo.",
  capacity_reached: "Todas as vagas desta oportunidade já foram preenchidas.",
  address_required: "Informe o endereço completo para confirmar a contratação.",
  contract_not_found: "Contratação não encontrada.",
  contract_not_completed: "Só é possível avaliar depois que o serviço for concluído.",
  duplicate_review: "Você já avaliou esta contratação.",
  duplicate_report: "Você já denunciou este item. Nossa equipe vai analisar.",
  invalid_data: "Alguns dados são inválidos. Revise o formulário.",
  demo_mode: "Esta ação não está disponível no modo demonstração.",
  unavailable: "Não foi possível concluir agora. Tente novamente em instantes.",
};

export class AppError extends Error {
  constructor(public code: string, message?: string) {
    super(message ?? errorMessages[code] ?? errorMessages.unavailable);
    this.name = "AppError";
  }
}

export function fromDbError(error: { code?: string; message?: string }): AppError {
  const msg = error.message ?? "";
  if (error.code === "P0001" && msg in errorMessages) return new AppError(msg);
  if (error.code === "42501") return new AppError("forbidden");
  if (error.code === "PGRST301" || error.code === "PGRST303") return new AppError("not_authenticated");
  // Violações de restrição e formatos inválidos.
  if (error.code && /^(22|23)/.test(error.code)) return new AppError("invalid_data");
  return new AppError("unavailable");
}

const authMessages: Record<string, string> = {
  invalid_credentials: "E-mail ou senha incorretos.",
  email_not_confirmed: "Confirme seu e-mail antes de entrar. Verifique sua caixa de entrada.",
  user_already_exists: "Já existe uma conta com este e-mail.",
  email_exists: "Já existe uma conta com este e-mail.",
  weak_password: "Escolha uma senha mais forte, misturando letras e números.",
  same_password: "A nova senha precisa ser diferente da atual.",
  email_address_invalid: "Este e-mail não é aceito. Use outro endereço.",
  email_address_not_authorized: "O envio de e-mails para este endereço ainda não foi configurado.",
  over_email_send_rate_limit: "Muitos e-mails enviados. Aguarde alguns minutos e tente de novo.",
  over_request_rate_limit: "Muitas tentativas. Aguarde alguns minutos e tente de novo.",
  signup_disabled: "Novos cadastros estão desativados no momento.",
  user_banned: "Sua conta está suspensa.",
  otp_expired: "Este link expirou ou já foi usado. Peça um novo.",
  session_not_found: "Sua sessão expirou. Entre novamente.",
  reauthentication_needed: "Por segurança, peça um novo link de recuperação de senha.",
};

export function fromAuthError(error: { code?: string; status?: number }): AppError {
  if (error.code && authMessages[error.code]) return new AppError(error.code, authMessages[error.code]);
  if (error.status === 429) return new AppError("rate_limited", authMessages.over_request_rate_limit);
  return new AppError("unavailable");
}
