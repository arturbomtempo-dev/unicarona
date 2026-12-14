import {
    BadGatewayException,
    BadRequestException,
    ConflictException,
    ForbiddenException,
    Injectable,
    NotFoundException,
    PreconditionFailedException,
    ServiceUnavailableException,
    UnprocessableEntityException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import type { Env } from '../config/env.schema.js';
import { UsersRepository } from '../users/users.repository.js';
import { AsaasGateway, AsaasNotConfiguredError, AsaasRequestError } from './asaas/asaas-gateway.js';
import type { CreateWalletDto } from './dto/create-wallet.dto.js';
import type { WalletDetailsResponse, WalletResponse } from './dto/wallet-response.dto.js';
import { summarizeSplits } from './wallet-earnings.js';
import { describeOnboarding } from './wallet-onboarding.js';
import { WalletAlreadyExistsError, WalletsRepository } from './wallets.repository.js';
import type { Wallet } from './wallets.table.js';

const SIMULATED_MONTHLY_INCOME = 1000;
const CPF_IN_USE_PATTERN = /CPF.*já está em uso/i;

export const WALLET_NOT_FOUND_MESSAGE = 'Você ainda não criou a sua carteira.';
export const WALLET_ALREADY_EXISTS_MESSAGE = 'Você já criou a sua carteira.';
export const NOT_A_DRIVER_MESSAGE = 'Ative o modo motorista no seu perfil para criar a carteira.';
export const ASAAS_UNAVAILABLE_MESSAGE =
    'O serviço de carteira está indisponível no momento. Tente novamente mais tarde.';
export const ASAAS_FAILURE_MESSAGE =
    'Não foi possível falar com o Asaas agora. Tente novamente em instantes.';
export const WALLET_CPF_REQUIRED_MESSAGE = 'Informe o seu CPF no perfil para criar a carteira.';
export const WALLET_NOT_ACTIVE_MESSAGE = 'O cadastro da sua carteira ainda está em andamento.';
export const CPF_IN_USE_MESSAGE =
    'Já existe uma carteira no Asaas com este CPF. Para recuperá-la ou excluí-la, fale com o suporte do Asaas.';
export const ASAAS_REJECTED_MESSAGE = 'O Asaas não aceitou os dados informados.';

function maskCpf(cpf: string): string {
    return `***.${cpf.slice(3, 6)}.${cpf.slice(6, 9)}-**`;
}

@Injectable()
export class WalletsService {
    constructor(
        private readonly wallets: WalletsRepository,
        private readonly users: UsersRepository,
        private readonly asaas: AsaasGateway,
        private readonly config: ConfigService<Env, true>
    ) {}

    async getByUser(userId: string): Promise<WalletResponse> {
        const wallet = await this.wallets.findByUserId(userId);
        if (!wallet) {
            throw new NotFoundException(WALLET_NOT_FOUND_MESSAGE);
        }
        return this.toResponse(wallet);
    }

    async getDetails(userId: string): Promise<WalletDetailsResponse> {
        const wallet = await this.wallets.findByUserId(userId);
        if (!wallet) {
            throw new NotFoundException(WALLET_NOT_FOUND_MESSAGE);
        }
        if (this.toResponse(wallet).status !== 'active') {
            throw new ConflictException(WALLET_NOT_ACTIVE_MESSAGE);
        }

        const user = await this.users.findById(userId);
        if (!user) {
            throw new NotFoundException('Usuário não encontrado.');
        }

        const [accountNumber, splits] = await Promise.all([
            this.asaas.getAccountNumber(wallet.asaasAccountId),
            this.asaas.listSplitsPaidTo(wallet.asaasWalletId),
        ]).catch((error: unknown) => {
            throw this.translateAsaasFailure(error);
        });

        return {
            holder: { name: user.name, email: user.email, cpf: maskCpf(wallet.cpf) },
            account: accountNumber
                ? {
                      agency: accountNumber.agency,
                      number: accountNumber.account,
                      digit: accountNumber.digit,
                  }
                : null,
            asaasWalletId: wallet.asaasWalletId,
            earnings: summarizeSplits(splits),
            panelUrl: this.panelUrl(),
            createdAt: wallet.createdAt.toISOString(),
        };
    }

    async hasActiveWallet(userId: string): Promise<boolean> {
        const wallet = await this.wallets.findByUserId(userId);
        return wallet !== undefined && this.toResponse(wallet).status === 'active';
    }

    async create(userId: string, dto: CreateWalletDto): Promise<WalletResponse> {
        const user = await this.users.findById(userId);
        if (!user) {
            throw new NotFoundException('Usuário não encontrado.');
        }
        if (!user.offersRides) {
            throw new ForbiddenException(NOT_A_DRIVER_MESSAGE);
        }
        if (await this.wallets.findByUserId(userId)) {
            throw new ConflictException(WALLET_ALREADY_EXISTS_MESSAGE);
        }
        if (!user.cpf) {
            throw new PreconditionFailedException(WALLET_CPF_REQUIRED_MESSAGE);
        }

        const account = await this.asaas
            .createAccount({
                name: user.name,
                email: user.email,
                cpfCnpj: user.cpf,
                birthDate: dto.birthDate,
                mobilePhone: user.phone,
                incomeValue: SIMULATED_MONTHLY_INCOME,
                postalCode: dto.postalCode,
                address: dto.address,
                addressNumber: dto.addressNumber,
                complement: dto.complement,
                province: dto.province,
            })
            .catch((error: unknown) => {
                throw this.translateAsaasFailure(error);
            });

        try {
            const wallet = await this.wallets.create({
                id: randomUUID(),
                userId,
                cpf: user.cpf,
                birthDate: dto.birthDate,
                postalCode: dto.postalCode,
                address: dto.address,
                addressNumber: dto.addressNumber,
                complement: dto.complement,
                province: dto.province,
                asaasAccountId: account.id,
                asaasWalletId: account.walletId,
            });
            return this.toResponse(wallet);
        } catch (error) {
            if (error instanceof WalletAlreadyExistsError) {
                throw new ConflictException(WALLET_ALREADY_EXISTS_MESSAGE);
            }
            throw error;
        }
    }

    private panelUrl(): string {
        const apiUrl = this.config.get('ASAAS_API_URL', { infer: true });
        return apiUrl.includes('sandbox') ? 'https://sandbox.asaas.com' : 'https://www.asaas.com';
    }

    private toResponse(wallet: Wallet): WalletResponse {
        const onboarding = describeOnboarding(
            wallet.createdAt,
            new Date(),
            this.config.get('WALLET_ONBOARDING_SECONDS', { infer: true })
        );
        return {
            id: wallet.id,
            status: onboarding.status,
            asaasWalletId: wallet.asaasWalletId,
            steps: onboarding.steps,
            secondsRemaining: onboarding.secondsRemaining,
            createdAt: wallet.createdAt.toISOString(),
        };
    }

    private translateAsaasFailure(error: unknown): Error {
        if (error instanceof AsaasNotConfiguredError) {
            return new ServiceUnavailableException(ASAAS_UNAVAILABLE_MESSAGE);
        }
        if (error instanceof AsaasRequestError && error.status >= 400 && error.status < 500) {
            if (error.status === 401 || error.status === 403 || error.status === 429) {
                return new BadGatewayException(ASAAS_FAILURE_MESSAGE);
            }
            if (error.descriptions.some((description) => CPF_IN_USE_PATTERN.test(description))) {
                return new UnprocessableEntityException(CPF_IN_USE_MESSAGE);
            }
            return new BadRequestException(error.descriptions[0] ?? ASAAS_REJECTED_MESSAGE);
        }
        return new BadGatewayException(ASAAS_FAILURE_MESSAGE);
    }
}
