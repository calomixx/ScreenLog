import dns from 'node:dns/promises';
import {
  decryptSecret,
  encryptSecret,
  getStore,
  maskSecret,
  sanitizeText,
  saveStore,
} from '../routes/shared';

const credentialFields = [
  'stripeSecretKey',
  'stripeWebhookSecret',
  'smtpHost',
  'smtpPort',
  'smtpUser',
  'smtpPassword',
  'emailFrom',
] as const;

export interface OwnerService {
  getBilling(): Promise<any>;
  updateBilling(data: { planName?: string; planStatus?: string; stripePublishableKey?: string }): Promise<any>;
  getCredentials(): Promise<any>;
  updateCredentials(data: Record<string, string>): Promise<any>;
  testCredentials(provider: string): Promise<any>;
}

export class OwnerServiceImpl implements OwnerService {
  async getBilling(): Promise<any> {
    const store = await getStore();
    const stripeSecret = await decryptSecret(store.secrets.stripeSecretKey || '');
    return {
      ...store.billing,
      stripePublishableKey: maskSecret(store.billing.stripePublishableKey),
      stripeConfigured: Boolean(stripeSecret),
      webhookConfigured: Boolean(await decryptSecret(store.secrets.stripeWebhookSecret || '')),
    };
  }

  async updateBilling(data: {
    planName?: string;
    planStatus?: string;
    stripePublishableKey?: string;
  }): Promise<any> {
    const store = await getStore();
    if (typeof data.planName === 'string') store.billing.planName = sanitizeText(data.planName, 80);
    if (typeof data.planStatus === 'string') store.billing.planStatus = sanitizeText(data.planStatus, 80);
    if (typeof data.stripePublishableKey === 'string') {
      store.billing.stripePublishableKey = sanitizeText(data.stripePublishableKey, 200);
    }
    store.billing.updatedAt = new Date().toISOString();
    await saveStore();
    return { success: true, data: store.billing };
  }

  async getCredentials(): Promise<any> {
    const store = await getStore();
    const result: Record<string, { configured: boolean; masked: string }> = {};
    for (const field of credentialFields) {
      const value = await decryptSecret(store.secrets[field] || '');
      result[field] = { configured: Boolean(value), masked: value ? maskSecret(value) : '' };
    }
    return result;
  }

  async updateCredentials(data: Record<string, string>): Promise<any> {
    const store = await getStore();
    for (const field of credentialFields) {
      if (!(field in data)) continue;
      const raw = typeof data[field] === 'string' ? data[field].trim() : '';
      if (raw === '') {
        delete store.secrets[field];
      } else {
        store.secrets[field] = await encryptSecret(raw);
      }
    }
    await saveStore();
    return { success: true, message: 'Credenciales guardadas de forma cifrada.' };
  }

  async testCredentials(provider: string): Promise<any> {
    const store = await getStore();
    if (provider === 'stripe') {
      const secret = await decryptSecret(store.secrets.stripeSecretKey || '');
      if (!secret) return { ok: false, message: 'Stripe no está configurado.' };
      const valid = /^sk_(live|test)_[A-Za-z0-9]{10,}$/.test(secret);
      return {
        ok: valid,
        message: valid
          ? 'Clave de Stripe con formato válido.'
          : 'La clave de Stripe no tiene un formato válido.',
      };
    }
    if (provider === 'smtp') {
      const host = await decryptSecret(store.secrets.smtpHost || '');
      const user = await decryptSecret(store.secrets.smtpUser || '');
      const password = await decryptSecret(store.secrets.smtpPassword || '');
      if (!host || !user || !password) {
        return { ok: false, message: 'La configuración SMTP está incompleta.' };
      }
      try {
        await dns.lookup(host);
        return { ok: true, message: `Host SMTP resuelto correctamente (${host}).` };
      } catch {
        return { ok: false, message: 'No se pudo resolver el host SMTP.' };
      }
    }
    return { ok: false, message: `Proveedor no soportado: ${provider}` };
  }
}

export const ownerService = new OwnerServiceImpl();
export { ownerService as ownerServiceInstance };