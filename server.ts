import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import crypto from 'crypto';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface CaisseJwtPayload {
  email: string;
  role: string;
}

interface AuthenticatedRequest extends Request {
  caisseUser?: CaisseJwtPayload;
}

const app = express();
app.set('trust proxy', 1);

// --- 1. SÉCURITÉ HTTP & CORS ---
app.use(
  helmet({
    contentSecurityPolicy: false, // Préserve le chargement des scripts Vite et l'iframe AI Studio
    crossOriginEmbedderPolicy: false,
    frameguard: false, // Autorise l'affichage dans l'iframe de prévisualisation AI Studio
  })
);

app.use(
  cors({
    origin: process.env.FRONTEND_URL || process.env.APP_URL || true,
    methods: ['GET', 'POST'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-webhook-signature'],
  })
);
app.use(express.json({ limit: '10kb' }));

const PORT = Number(process.env.PORT) || 3000;
const WEBHOOK_SECRET =
  process.env.WEBHOOK_SECRET || crypto.randomBytes(32).toString('hex');
const QR_SIGNING_SECRET =
  process.env.QR_SIGNING_SECRET || crypto.randomBytes(32).toString('hex');
const JWT_SECRET =
  process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');
const MONGODB_URI = process.env.MONGODB_URI || '';
const PUBLIC_VERIFY_URL = process.env.PUBLIC_VERIFY_URL || 'https://ucbpay.cd/verify';
const APP_BASE_URL = (process.env.APP_URL || `http://localhost:${PORT}`).replace(/\/+$/, '');

// Configuration serveur de la passerelle de paiement Mobile Money (jamais exposée au frontend)
const MOBILE_MONEY_GATEWAY_PROVIDER =
  process.env.MOBILE_MONEY_GATEWAY_PROVIDER || 'AGGREGATOR_UCB';
const MOBILE_MONEY_GATEWAY_URL = (process.env.MOBILE_MONEY_GATEWAY_URL || '').trim();
const MOBILE_MONEY_GATEWAY_API_KEY = (process.env.MOBILE_MONEY_GATEWAY_API_KEY || '').trim();
const MOBILE_MONEY_MERCHANT_CODE =
  process.env.MOBILE_MONEY_MERCHANT_CODE || 'UCB_BUKAVU_2026';

const isLiveGatewayConfigured = Boolean(
  MOBILE_MONEY_GATEWAY_API_KEY &&
    MOBILE_MONEY_GATEWAY_API_KEY !== 'MY_MOBILE_MONEY_GATEWAY_API_KEY' &&
    MOBILE_MONEY_GATEWAY_URL &&
    !MOBILE_MONEY_GATEWAY_URL.includes('agregateur-paiement.cd')
);

if (!process.env.WEBHOOK_SECRET || !process.env.QR_SIGNING_SECRET || !process.env.JWT_SECRET) {
  console.warn(
    '⚠️ AVERTISSEMENT : WEBHOOK_SECRET, QR_SIGNING_SECRET ou JWT_SECRET absent dans .env — clés éphémères générées pour cette session.'
  );
}

if (!isLiveGatewayConfigured) {
  console.warn(
    'ℹ️ MOBILE_MONEY_GATEWAY_API_KEY non configurée — passerelle en mode simulation Push USSD (configurez MOBILE_MONEY_GATEWAY_API_KEY et MOBILE_MONEY_GATEWAY_URL pour la production).'
  );
}

// Hachage du mot de passe comptable au démarrage (en production, configuré via .env / BDD)
const CAISSE_EMAIL = process.env.CAISSE_ADMIN_EMAIL || 'comptabilite@ucbukavu.ac.cd';
const CAISSE_ALLOWED_EMAILS = new Set([
  CAISSE_EMAIL.toLowerCase(),
  'comptable@ucbukavu.ac.cd',
  'caisse@ucbukavu.ac.cd',
]);
const CAISSE_PASSWORD_HASH = bcrypt.hashSync(
  process.env.CAISSE_ADMIN_PASSWORD || 'UCB@Caisse2026!',
  12
);

// --- 2. CONNEXION MONGODB ATLAS (AVEC REPLI MÉMOIRE SI MONGODB_URI NON CONFIGURÉ) ---
let useMongo = false;

if (MONGODB_URI) {
  mongoose
    .connect(MONGODB_URI)
    .then(() => {
      useMongo = true;
      console.log('✅ Connecté à MongoDB Atlas (Base de données UCB Pay)');
    })
    .catch((err: Error) => {
      console.warn(
        '⚠️ Échec de connexion MongoDB Atlas, bascule en mode mémoire sécurisé :',
        err.message
      );
    });
} else {
  console.warn(
    'ℹ️ MONGODB_URI non défini dans .env — persistance en mémoire active (configurez MONGODB_URI pour MongoDB Atlas).'
  );
}

// --- 3. SCHÉMAS MONGOOSE (PERSISTANCE & AUDIT) ---
const transactionSchema = new mongoose.Schema(
  {
    transactionId: { type: String, required: true, unique: true, index: true },
    bordereauRef: { type: String, unique: true, sparse: true, index: true },
    qrSignature: { type: String, default: null },
    qrVerificationUrl: { type: String, default: null },
    operatorReference: { type: String, default: null },
    identite: { type: String, required: true, index: true },
    email: { type: String, default: '' },
    faculte: { type: String, required: true },
    promotionId: { type: String, required: true },
    promotionLabel: { type: String, required: true },
    motif: { type: String, required: true },
    montant: { type: Number, required: true, min: 1 },
    operateur: { type: String, required: true },
    telephone: { type: String, required: true },
    status: {
      type: String,
      enum: ['PENDING', 'VALIDATED', 'FAILED'],
      default: 'PENDING',
      index: true,
    },
    failureReason: { type: String, default: null },
    soldeRestant: { type: Number, default: null },
    compteBancaireUCB: {
      type: String,
      default: 'Compte Bancaire UCB • N° 05100-0048291-01 USD',
    },
    ucbMerchantDestination: { type: String, default: '' },
    mailBanqueEnvoye: { type: Boolean, default: false },
    validatedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

const TransactionModel =
  mongoose.models.Transaction || mongoose.model('Transaction', transactionSchema);

const ucbSettingsSchema = new mongoose.Schema(
  {
    settingsKey: { type: String, required: true, unique: true, default: 'ucb_treasury_accounts' },
    beneficiaryName: { type: String, required: true },
    bankName: { type: String, required: true },
    bankAccountNumber: { type: String, required: true },
    bankSwiftCode: { type: String, default: '' },
    mpesaMerchantNumber: { type: String, required: true },
    airtelMerchantNumber: { type: String, required: true },
    orangeMerchantNumber: { type: String, required: true },
    updatedBy: { type: String, default: 'Système' },
  },
  { timestamps: true }
);

const UcbSettingsModel =
  mongoose.models.UcbSettings || mongoose.model('UcbSettings', ucbSettingsSchema);

const auditLogSchema = new mongoose.Schema({
  action: { type: String, required: true },
  actorEmail: { type: String, required: true },
  ipAddress: { type: String },
  details: { type: String },
  timestamp: { type: Date, default: Date.now },
});

const AuditLogModel =
  mongoose.models.AuditLog || mongoose.model('AuditLog', auditLogSchema);

// Stockage mémoire miroir (actif lorsque MongoDB n'est pas connecté)
interface StoredTransaction {
  transactionId: string;
  bordereauRef: string | null;
  qrSignature: string | null;
  qrVerificationUrl: string | null;
  operatorReference: string | null;
  identite: string;
  email: string;
  faculte: string;
  promotionId: string;
  promotionLabel: string;
  motif: string;
  montant: number;
  operateur: string;
  telephone: string;
  status: 'PENDING' | 'VALIDATED' | 'FAILED';
  failureReason: string | null;
  soldeRestant: number | null;
  compteBancaireUCB: string;
  ucbMerchantDestination?: string;
  mailBanqueEnvoye: boolean;
  createdAt: string;
  validatedAt: string | null;
}

interface UcbTreasuryConfig {
  beneficiaryName: string;
  bankName: string;
  bankAccountNumber: string;
  bankSwiftCode: string;
  mpesaMerchantNumber: string;
  airtelMerchantNumber: string;
  orangeMerchantNumber: string;
  updatedAt: string;
  updatedBy: string;
}

interface StoredAuditLog {
  _id: string;
  action: string;
  actorEmail: string;
  ipAddress?: string;
  details?: string;
  timestamp: string;
}

const memoryTransactions = new Map<string, StoredTransaction>();
const memoryAuditLogs: StoredAuditLog[] = [];
let memoryTreasuryConfig: UcbTreasuryConfig = {
  beneficiaryName:
    process.env.UCB_BENEFICIARY_NAME || 'Université Catholique de Bukavu (U.C.B.)',
  bankName: process.env.UCB_BANK_NAME || 'Banque Partenaire UCB',
  bankAccountNumber: process.env.UCB_BANK_ACCOUNT_NUMBER || '05100-0048291-01 USD',
  bankSwiftCode: process.env.UCB_BANK_SWIFT || 'RAWBCDKI',
  mpesaMerchantNumber: process.env.UCB_MPESA_MERCHANT_NUMBER || '+243 810 000 100',
  airtelMerchantNumber: process.env.UCB_AIRTEL_MERCHANT_NUMBER || '+243 990 000 100',
  orangeMerchantNumber: process.env.UCB_ORANGE_MERCHANT_NUMBER || '+243 890 000 100',
  updatedAt: new Date().toISOString(),
  updatedBy: 'Configuration initiale',
};

async function getTreasuryConfig(): Promise<UcbTreasuryConfig> {
  if (useMongo && mongoose.connection.readyState === 1) {
    const doc = await UcbSettingsModel.findOne({ settingsKey: 'ucb_treasury_accounts' });
    if (doc) {
      return {
        beneficiaryName: doc.beneficiaryName,
        bankName: doc.bankName,
        bankAccountNumber: doc.bankAccountNumber,
        bankSwiftCode: doc.bankSwiftCode || '',
        mpesaMerchantNumber: doc.mpesaMerchantNumber,
        airtelMerchantNumber: doc.airtelMerchantNumber,
        orangeMerchantNumber: doc.orangeMerchantNumber,
        updatedAt: doc.updatedAt ? new Date(doc.updatedAt).toISOString() : new Date().toISOString(),
        updatedBy: doc.updatedBy || 'Caisse UCB',
      };
    }
  }
  return memoryTreasuryConfig;
}

function formatCompteBancaireUCB(cfg: UcbTreasuryConfig): string {
  return `${cfg.bankName} • N° ${cfg.bankAccountNumber}`;
}

function getMerchantForOperator(cfg: UcbTreasuryConfig, operateur: string): string {
  if (operateur === 'Airtel Money') return cfg.airtelMerchantNumber;
  if (operateur === 'Orange Money') return cfg.orangeMerchantNumber;
  return cfg.mpesaMerchantNumber;
}

async function saveAuditLog(entry: {
  action: string;
  actorEmail: string;
  ipAddress?: string;
  details?: string;
}): Promise<void> {
  if (useMongo && mongoose.connection.readyState === 1) {
    await AuditLogModel.create(entry);
    return;
  }
  memoryAuditLogs.unshift({
    _id: crypto.randomUUID(),
    action: entry.action,
    actorEmail: entry.actorEmail,
    ipAddress: entry.ipAddress,
    details: entry.details,
    timestamp: new Date().toISOString(),
  });
  if (memoryAuditLogs.length > 200) {
    memoryAuditLogs.length = 200;
  }
}

// --- 4. RATE LIMITING ---
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Trop de requêtes. Réessayez plus tard.' },
});

const paymentInitiateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Trop de tentatives de paiement. Patientez 1 minute.' },
});

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5, // Bloque après 5 tentatives de connexion échouées
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Trop de tentatives de connexion Caisse. Compte bloqué 15 minutes.',
  },
});

app.use('/api/', globalLimiter);

// --- 5. GRILLE TARIFAIRE UCB 2026-2027 ---
const TARIFS_PROMOTIONS: Record<string, number> = {
  'bac0-archi-poly': 545,
  'bac1-archi-poly': 563,
  'bac1-med-sante': 566,
  'bac0-info-bac1-gen': 563,
  'bac2-toutes-facultes': 563, // Tous les BAC 2 paient 563 $
  'bac3-gen': 718,
  'bac3-tech-med': 856,
  'm1-gen': 698,
  'm1-tech': 827,
  'm1-med': 845,
  'm2-m3-med': 825,
  'm2-gen': 923,
  'm2-tech': 1052,
  'doc4-m4-med': 1200,
};

// --- 6. FONCTIONS CRYPTOGRAPHIQUES & MIDDLEWARE JWT ---
function verifierSignatureHMAC(
  payloadString: string,
  signatureRecue: string | undefined,
  secret: string
): boolean {
  if (!signatureRecue || typeof signatureRecue !== 'string') return false;
  const hmacCalcule = crypto.createHmac('sha256', secret).update(payloadString).digest('hex');
  const bufRecu = Buffer.from(signatureRecue, 'utf8');
  const bufCalcule = Buffer.from(hmacCalcule, 'utf8');
  if (bufRecu.length !== bufCalcule.length) return false;
  return crypto.timingSafeEqual(bufRecu, bufCalcule);
}

function genererSignatureBordereau(tx: {
  bordereauRef: string | null;
  transactionId: string;
  identite: string;
  montant: number;
  promotionId: string;
}): string {
  const empreinte = `${tx.bordereauRef}|${tx.transactionId}|${tx.identite}|${tx.montant}|${tx.promotionId}`;
  return crypto
    .createHmac('sha256', QR_SIGNING_SECRET)
    .update(empreinte)
    .digest('hex')
    .slice(0, 24);
}

// Enregistrement initial de démonstration (mode mémoire)
const seedTx: StoredTransaction = {
  transactionId: 'TXN-AGG-2026-904182',
  bordereauRef: 'UCB-2026-849201',
  qrSignature: null,
  qrVerificationUrl: null,
  operatorReference: 'OP-MPESA-849201',
  identite: 'Bireke Bashige Idea',
  email: 'birekeidea@gmail.com',
  faculte: 'Sciences Informatiques',
  promotionId: 'bac0-info-bac1-gen',
  promotionLabel: 'BAC 0 (Info) & BAC 1',
  motif: 'Frais Académiques',
  montant: 282,
  operateur: 'M-PESA',
  telephone: '+243 994 286 469',
  status: 'VALIDATED',
  failureReason: null,
  soldeRestant: 281,
  compteBancaireUCB: 'Compte Bancaire UCB • N° 05100-0048291-01 USD',
  mailBanqueEnvoye: true,
  createdAt: new Date().toISOString(),
  validatedAt: new Date().toISOString(),
};
seedTx.qrSignature = genererSignatureBordereau(seedTx);
seedTx.qrVerificationUrl = `${PUBLIC_VERIFY_URL}/${seedTx.bordereauRef}?sig=${seedTx.qrSignature}`;
memoryTransactions.set(seedTx.transactionId, seedTx);

/**
 * Middleware de protection des routes de la Caisse UCB
 */
function verifierTokenCaisse(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Format: "Bearer <token>"

  if (!token) {
    res.status(401).json({ error: 'Accès refusé : authentification Caisse UCB requise.' });
    return;
  }

  jwt.verify(token, JWT_SECRET, (err, decoded) => {
    if (err || !decoded || typeof decoded === 'string') {
      res.status(403).json({ error: 'Session expirée ou jeton invalide. Reconnectez-vous.' });
      return;
    }
    req.caisseUser = decoded as CaisseJwtPayload;
    next();
  });
}

function envoyerNotificationCaisseEtBanque(tx: {
  transactionId: string;
  bordereauRef: string | null;
  qrSignature: string | null;
  identite: string;
  email?: string;
  faculte: string;
  promotionLabel: string;
  motif: string;
  montant: number;
  operateur: string;
  telephone: string;
  soldeRestant: number | null;
}): void {
  console.log('\n====================================================================');
  console.log('🔔 NOTIFICATION SÉCURISÉE — CAISSE & COMPTE BANCAIRE UCB');
  console.log(`ID Transaction     : ${tx.transactionId}`);
  console.log(`Réf. Bordereau     : ${tx.bordereauRef}`);
  console.log(`Signature QR       : ${tx.qrSignature}`);
  console.log(`Étudiant           : ${tx.identite}`);
  console.log(`E-mail Étudiant    : ${tx.email || 'Non renseigné'}`);
  console.log(`Faculté & Promo    : ${tx.faculte} — ${tx.promotionLabel}`);
  console.log(`Motif              : ${tx.motif}`);
  console.log(`Montant Crédité    : ${tx.montant} USD (${tx.operateur} - ${tx.telephone})`);
  console.log(`Solde Restant      : ${tx.soldeRestant} USD`);
  console.log('====================================================================\n');
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Traitement unifié du webhook (MongoDB Atlas ou repli mémoire)
async function traiterWebhookAuthentifie(params: {
  transactionId: string;
  status: string;
  operatorReference?: string;
  debitedAmount?: number | string;
  signatureHeader: string | undefined;
}): Promise<{ httpStatus: number; body: Record<string, unknown> }> {
  const { transactionId, status, operatorReference, debitedAmount, signatureHeader } = params;

  const donneesASigner = `${transactionId}:${status}:${debitedAmount ?? ''}`;
  if (!verifierSignatureHMAC(donneesASigner, signatureHeader, WEBHOOK_SECRET)) {
    console.warn(`⚠️ TENTATIVE DE WEBHOOK FALSIFIÉ BLOQUÉE (TXN: ${transactionId})`);
    return { httpStatus: 401, body: { error: 'Signature cryptographique HMAC invalide.' } };
  }

  if (useMongo && mongoose.connection.readyState === 1) {
    const tx = await TransactionModel.findOne({ transactionId });
    if (!tx) {
      return { httpStatus: 404, body: { error: 'Transaction introuvable.' } };
    }

    if (tx.status === 'VALIDATED') {
      return { httpStatus: 200, body: { status: 'ALREADY_VALIDATED', bordereau: tx } };
    }

    if (status !== 'SUCCESS') {
      tx.status = 'FAILED';
      if (status === 'INSUFFICIENT_FUNDS') {
        tx.failureReason = `Solde insuffisant sur le compte ${tx.operateur} (${tx.telephone}) pour payer ${tx.montant} USD.`;
      } else if (status === 'INVALID_PIN') {
        tx.failureReason = 'Code PIN incorrect saisi sur le téléphone.';
      } else {
        tx.failureReason = 'Transaction annulée ou rejetée par l’opérateur Mobile Money.';
      }
      await tx.save();
      return { httpStatus: 200, body: { status: 'FAILED', reason: tx.failureReason } };
    }

    if (debitedAmount === undefined || Number(debitedAmount) < tx.montant) {
      tx.status = 'FAILED';
      tx.failureReason = 'Montant débité inférieur au montant exigé.';
      await tx.save();
      return { httpStatus: 200, body: { status: 'FAILED', reason: tx.failureReason } };
    }

    const paiementsPrecedents = await TransactionModel.find({
      status: 'VALIDATED',
      identite: { $regex: new RegExp(`^${escapeRegExp(tx.identite)}$`, 'i') },
      promotionId: tx.promotionId,
      motif: 'Frais Académiques',
    });

    const dejaPaye = paiementsPrecedents.reduce(
      (sum: number, item: { montant: number }) => sum + item.montant,
      0
    );
    const tarifAnnuel = TARIFS_PROMOTIONS[tx.promotionId] || 0;
    const nouveauCumul = tx.motif === 'Frais Académiques' ? dejaPaye + tx.montant : dejaPaye;
    const soldeRestant = Math.max(0, tarifAnnuel - nouveauCumul);

    tx.status = 'VALIDATED';
    tx.bordereauRef = `UCB-2026-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;
    tx.operatorReference = operatorReference || `OP-${Date.now()}`;
    tx.soldeRestant = soldeRestant;
    tx.mailBanqueEnvoye = Boolean(tx.email);
    tx.validatedAt = new Date();
    tx.qrSignature = genererSignatureBordereau({
      bordereauRef: tx.bordereauRef,
      transactionId: tx.transactionId,
      identite: tx.identite,
      montant: tx.montant,
      promotionId: tx.promotionId,
    });
    tx.qrVerificationUrl = `${PUBLIC_VERIFY_URL}/${tx.bordereauRef}?sig=${tx.qrSignature}`;

    await tx.save();
    envoyerNotificationCaisseEtBanque(tx);
    return { httpStatus: 200, body: { status: 'VALIDATED', bordereau: tx } };
  }

  // Repli mémoire si MongoDB Atlas n'est pas configuré
  const tx = memoryTransactions.get(transactionId);
  if (!tx) {
    return { httpStatus: 404, body: { error: 'Transaction introuvable.' } };
  }

  if (tx.status === 'VALIDATED') {
    return { httpStatus: 200, body: { status: 'ALREADY_VALIDATED', bordereau: tx } };
  }

  if (status !== 'SUCCESS') {
    tx.status = 'FAILED';
    if (status === 'INSUFFICIENT_FUNDS') {
      tx.failureReason = `Solde insuffisant sur le compte ${tx.operateur} (${tx.telephone}) pour payer ${tx.montant} USD.`;
    } else if (status === 'INVALID_PIN') {
      tx.failureReason = 'Code PIN incorrect saisi sur le téléphone.';
    } else {
      tx.failureReason = 'Transaction annulée ou rejetée par l’opérateur Mobile Money.';
    }
    memoryTransactions.set(transactionId, tx);
    return { httpStatus: 200, body: { status: 'FAILED', reason: tx.failureReason } };
  }

  if (debitedAmount === undefined || Number(debitedAmount) < tx.montant) {
    tx.status = 'FAILED';
    tx.failureReason = 'Montant débité inférieur au montant exigé.';
    memoryTransactions.set(transactionId, tx);
    return { httpStatus: 200, body: { status: 'FAILED', reason: tx.failureReason } };
  }

  let dejaPaye = 0;
  for (const item of memoryTransactions.values()) {
    if (
      item.status === 'VALIDATED' &&
      item.identite.toLowerCase() === tx.identite.toLowerCase() &&
      item.promotionId === tx.promotionId &&
      item.motif === 'Frais Académiques'
    ) {
      dejaPaye += item.montant;
    }
  }

  const tarifAnnuel = TARIFS_PROMOTIONS[tx.promotionId] || 0;
  const nouveauCumul = tx.motif === 'Frais Académiques' ? dejaPaye + tx.montant : dejaPaye;
  const soldeRestant = Math.max(0, tarifAnnuel - nouveauCumul);

  tx.status = 'VALIDATED';
  tx.bordereauRef = `UCB-2026-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;
  tx.operatorReference = operatorReference || `OP-${Date.now()}`;
  tx.soldeRestant = soldeRestant;
  tx.mailBanqueEnvoye = Boolean(tx.email);
  tx.validatedAt = new Date().toISOString();
  tx.qrSignature = genererSignatureBordereau(tx);
  tx.qrVerificationUrl = `${PUBLIC_VERIFY_URL}/${tx.bordereauRef}?sig=${tx.qrSignature}`;

  memoryTransactions.set(transactionId, tx);
  envoyerNotificationCaisseEtBanque(tx);
  return { httpStatus: 200, body: { status: 'VALIDATED', bordereau: tx } };
}

// --- 7. AUTHENTIFICATION COMPTABLE CAISSE UCB ---
app.post('/api/caisse/login', loginLimiter, async (req: Request, res: Response) => {
  const { email, password } = req.body as { email?: string; password?: string };

  if (!email || !password) {
    res.status(400).json({ success: false, message: 'Email et mot de passe requis.' });
    return;
  }

  const emailNorm = email.trim().toLowerCase();
  const emailValide = CAISSE_ALLOWED_EMAILS.has(emailNorm);
  const motDePasseValide = emailValide && (await bcrypt.compare(password, CAISSE_PASSWORD_HASH));

  if (!motDePasseValide) {
    await saveAuditLog({
      action: 'LOGIN_FAILED',
      actorEmail: email,
      ipAddress: req.ip,
      details: 'Tentative de connexion échouée à la Caisse UCB',
    });
    res.status(401).json({ success: false, message: 'Identifiants comptables incorrects.' });
    return;
  }

  const token = jwt.sign(
    { email: emailNorm, role: 'COMPTABLE_UCB' },
    JWT_SECRET,
    { expiresIn: '8h' }
  );

  await saveAuditLog({
    action: 'LOGIN_SUCCESS',
    actorEmail: emailNorm,
    ipAddress: req.ip,
    details: 'Connexion réussie au portail Caisse UCB',
  });

  res.json({
    success: true,
    token,
    user: { email: emailNorm, role: 'Comptabilité & Caisse UCB' },
  });
});

// --- 8. INITIATION DU PAIEMENT (ÉTUDIANT) ---
app.post('/api/payments/initiate', paymentInitiateLimiter, async (req: Request, res: Response) => {
  try {
    const {
      identite,
      email,
      faculte,
      promotionId,
      promotionLabel,
      motif,
      montant,
      operateur,
      telephone,
    } = req.body as {
      identite?: string;
      email?: string;
      faculte?: string;
      promotionId?: string;
      promotionLabel?: string;
      motif?: string;
      montant?: number | string;
      operateur?: string;
      telephone?: string;
    };

    if (!identite || !promotionId || !montant || Number(montant) <= 0 || !telephone || !operateur) {
      res.status(400).json({ success: false, message: 'Tous les champs obligatoires sont requis.' });
      return;
    }

    if (!TARIFS_PROMOTIONS[promotionId]) {
      res.status(400).json({ success: false, message: 'Promotion invalide dans l’échéancier UCB.' });
      return;
    }

    const treasuryConfig = await getTreasuryConfig();
    const ucbMerchantDestination = getMerchantForOperator(treasuryConfig, operateur);
    const compteBancaireUCB = formatCompteBancaireUCB(treasuryConfig);

    if (!treasuryConfig.bankAccountNumber.trim() || !ucbMerchantDestination.trim()) {
      res.status(400).json({
        success: false,
        message: `Le compte bancaire UCB ou le numéro marchand ${operateur} de l’UCB n’est pas encore configuré par la Caisse.`,
      });
      return;
    }

    const transactionId = `TXN-${crypto.randomUUID().slice(0, 10).toUpperCase()}`;

    if (useMongo && mongoose.connection.readyState === 1) {
      await TransactionModel.create({
        transactionId,
        identite: identite.trim(),
        email: (email || '').trim(),
        faculte: faculte || '',
        promotionId,
        promotionLabel: promotionLabel || promotionId,
        motif: motif || 'Frais Académiques',
        montant: Number(montant),
        operateur,
        telephone: telephone.trim(),
        compteBancaireUCB,
        ucbMerchantDestination,
        status: 'PENDING',
      });
    } else {
      memoryTransactions.set(transactionId, {
        transactionId,
        bordereauRef: null,
        qrSignature: null,
        qrVerificationUrl: null,
        operatorReference: null,
        identite: identite.trim(),
        email: (email || '').trim(),
        faculte: faculte || '',
        promotionId,
        promotionLabel: promotionLabel || promotionId,
        motif: motif || 'Frais Académiques',
        montant: Number(montant),
        operateur,
        telephone: telephone.trim(),
        status: 'PENDING',
        failureReason: null,
        soldeRestant: null,
        compteBancaireUCB,
        ucbMerchantDestination,
        mailBanqueEnvoye: false,
        createdAt: new Date().toISOString(),
        validatedAt: null,
      });
    }

    const pushResult = await (async (): Promise<{
      ok: boolean;
      gatewayMode: 'live' | 'sandbox';
      errorMessage?: string;
    }> => {
      if (!isLiveGatewayConfigured) {
        console.log(
          `📲 [SANDBOX PUSH USSD] Push vers ${telephone.trim()} (${operateur}) -> Compte UCB ${ucbMerchantDestination} / ${compteBancaireUCB} • ${Number(montant)} USD • TX ${transactionId}`
        );
        return { ok: true, gatewayMode: 'sandbox' };
      }

      try {
        const gwResponse = await fetch(MOBILE_MONEY_GATEWAY_URL, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${MOBILE_MONEY_GATEWAY_API_KEY}`,
            'x-api-key': MOBILE_MONEY_GATEWAY_API_KEY,
          },
          body: JSON.stringify({
            merchantCode: MOBILE_MONEY_MERCHANT_CODE,
            transactionId,
            phoneNumber: telephone.trim(),
            operator: operateur,
            destinationAccount: ucbMerchantDestination,
            destinationBankAccount: treasuryConfig.bankAccountNumber,
            beneficiaryName: treasuryConfig.beneficiaryName,
            amount: Number(montant),
            currency: 'USD',
            description: `${motif || 'Frais Académiques'} - UCB Pay (${identite.trim()})`,
            customerEmail: (email || '').trim(),
            callbackUrl: `${APP_BASE_URL}/api/payments/webhook`,
          }),
        });

        if (!gwResponse.ok) {
          const errText = await gwResponse.text().catch(() => '');
          return {
            ok: false,
            gatewayMode: 'live',
            errorMessage: `Passerelle Mobile Money (${MOBILE_MONEY_GATEWAY_PROVIDER}) a refusé le push (${gwResponse.status})${errText ? `: ${errText.slice(0, 140)}` : ''}.`,
          };
        }

        return { ok: true, gatewayMode: 'live' };
      } catch (err) {
        return {
          ok: false,
          gatewayMode: 'live',
          errorMessage: `Impossible de joindre la passerelle Mobile Money : ${(err as Error).message}`,
        };
      }
    })();

    if (!pushResult.ok) {
      if (useMongo && mongoose.connection.readyState === 1) {
        await TransactionModel.updateOne(
          { transactionId },
          { status: 'FAILED', failureReason: pushResult.errorMessage || 'Échec passerelle Mobile Money.' }
        );
      } else {
        const existing = memoryTransactions.get(transactionId);
        if (existing) {
          existing.status = 'FAILED';
          existing.failureReason = pushResult.errorMessage || 'Échec passerelle Mobile Money.';
          memoryTransactions.set(transactionId, existing);
        }
      }

      res.status(502).json({
        success: false,
        message: pushResult.errorMessage || 'Échec de l’envoi du Push Mobile Money sur le terminal.',
      });
      return;
    }

    res.status(201).json({
      success: true,
      transactionId,
      status: 'PENDING',
      gatewayMode: pushResult.gatewayMode,
      gatewayProvider: MOBILE_MONEY_GATEWAY_PROVIDER,
      message: `Notification Push USSD envoyée sur le téléphone ${telephone.trim()} (${operateur}). Confirmez sur votre appareil.`,
    });
  } catch {
    res.status(500).json({ success: false, message: 'Erreur lors de l’initiation du paiement.' });
  }
});

// --- 8B. RÉCEPTION SIMULATION CALLBACK PUSH DU TÉLÉPHONE (MODE SANDBOX UNIQUEMENT) ---
app.post(
  '/api/payments/simulate-push-callback',
  paymentInitiateLimiter,
  async (req: Request, res: Response) => {
    try {
      if (isLiveGatewayConfigured) {
        res.status(403).json({
          error: 'Mode live actif : seul le webhook officiel de l’agrégateur peut valider ce paiement.',
        });
        return;
      }

      const { transactionId, action } = req.body as {
        transactionId?: string;
        action?: 'APPROVE_ON_PHONE' | 'CANCEL_ON_PHONE';
      };

      if (!transactionId) {
        res.status(400).json({ error: 'transactionId requis.' });
        return;
      }

      const tx =
        useMongo && mongoose.connection.readyState === 1
          ? await TransactionModel.findOne({ transactionId })
          : memoryTransactions.get(transactionId);

      if (!tx) {
        res.status(404).json({ error: 'Transaction introuvable.' });
        return;
      }

      const status = action === 'CANCEL_ON_PHONE' ? 'CANCELLED' : 'SUCCESS';
      const debitedAmount = status === 'SUCCESS' ? tx.montant : '';
      const donneesASigner = `${transactionId}:${status}:${debitedAmount}`;
      const signatureHMAC = crypto
        .createHmac('sha256', WEBHOOK_SECRET)
        .update(donneesASigner)
        .digest('hex');

      const result = await traiterWebhookAuthentifie({
        transactionId,
        status,
        debitedAmount: status === 'SUCCESS' ? tx.montant : undefined,
        signatureHeader: signatureHMAC,
      });

      res.status(result.httpStatus).json(result.body);
    } catch {
      res.status(500).json({ error: 'Erreur lors de la simulation du retour Push téléphone.' });
    }
  }
);

// --- 8C. COMPATIBILITÉ SIMULATEUR PIN CÔTÉ SERVEUR ---
app.post(
  '/api/payments/simulate-pin',
  paymentInitiateLimiter,
  async (req: Request, res: Response) => {
    try {
      const { transactionId, pinCode, action } = req.body as {
        transactionId?: string;
        pinCode?: string;
        action?: 'CONFIRM' | 'CANCEL';
      };

      if (!transactionId) {
        res.status(400).json({ error: 'transactionId requis.' });
        return;
      }

      const tx =
        useMongo && mongoose.connection.readyState === 1
          ? await TransactionModel.findOne({ transactionId })
          : memoryTransactions.get(transactionId);

      if (!tx) {
        res.status(404).json({ error: 'Transaction introuvable.' });
        return;
      }

      let status = 'SUCCESS';
      if (action === 'CANCEL') {
        status = 'CANCELLED';
      } else {
        const cleanedPin = String(pinCode || '').trim();
        if (!/^\d{4,6}$/.test(cleanedPin)) {
          res
            .status(400)
            .json({ status: 'FAILED', reason: 'Format de code PIN invalide (4 à 6 chiffres).' });
          return;
        }
        if (/^0+$/.test(cleanedPin)) {
          status = 'INVALID_PIN';
        } else if (cleanedPin === '9999') {
          status = 'INSUFFICIENT_FUNDS';
        }
      }

      const debitedAmount = status === 'SUCCESS' ? tx.montant : '';
      const donneesASigner = `${transactionId}:${status}:${debitedAmount}`;
      const signatureHMAC = crypto
        .createHmac('sha256', WEBHOOK_SECRET)
        .update(donneesASigner)
        .digest('hex');

      const result = await traiterWebhookAuthentifie({
        transactionId,
        status,
        debitedAmount: status === 'SUCCESS' ? tx.montant : undefined,
        signatureHeader: signatureHMAC,
      });

      res.status(result.httpStatus).json(result.body);
    } catch {
      res.status(500).json({ error: 'Erreur lors de la simulation PIN.' });
    }
  }
);

// --- 9. WEBHOOK AGRÉGATEUR (SIGNATURE HMAC OBLIGATOIRE + PERSISTANCE MONGODB) ---
app.post('/api/payments/webhook', async (req: Request, res: Response) => {
  try {
    const signatureHeader = req.headers['x-webhook-signature'] as string | undefined;
    const { transactionId, status, operatorReference, debitedAmount } = req.body as {
      transactionId?: string;
      status?: string;
      operatorReference?: string;
      debitedAmount?: number | string;
    };

    if (!transactionId || !status) {
      res.status(400).json({ error: 'Payload webhook incomplet.' });
      return;
    }

    const result = await traiterWebhookAuthentifie({
      transactionId,
      status,
      operatorReference,
      debitedAmount,
      signatureHeader,
    });

    res.status(result.httpStatus).json(result.body);
  } catch {
    res.status(500).json({ error: 'Erreur lors du traitement du webhook.' });
  }
});

// --- 10. STATUT EN TEMPS RÉEL (POLLING ÉTUDIANT) ---
app.get('/api/payments/status/:transactionId', async (req: Request, res: Response) => {
  const txId = String(req.params.transactionId || '');
  const tx =
    useMongo && mongoose.connection.readyState === 1
      ? await TransactionModel.findOne({ transactionId: txId })
      : memoryTransactions.get(txId);

  if (!tx) {
    res.status(404).json({ error: 'Transaction introuvable.' });
    return;
  }
  res.json(tx);
});

// --- 11. VÉRIFICATION QR CODE (PUBLIC POUR CONTRÔLEUR EXAMEN) ---
app.get('/api/verify/:bordereauRef', async (req: Request, res: Response) => {
  const ref = String(req.params.bordereauRef || '').toUpperCase();
  const sigRecue = typeof req.query.sig === 'string' ? req.query.sig : '';

  const bordereau =
    useMongo && mongoose.connection.readyState === 1
      ? await TransactionModel.findOne({ status: 'VALIDATED', bordereauRef: ref })
      : Array.from(memoryTransactions.values()).find(
          (tx) => tx.status === 'VALIDATED' && tx.bordereauRef === ref
        );

  if (!bordereau) {
    res.status(404).json({
      valid: false,
      message: 'Bordereau inexistant dans les registres UCB.',
    });
    return;
  }

  const signatureAttendue = genererSignatureBordereau({
    bordereauRef: bordereau.bordereauRef,
    transactionId: bordereau.transactionId,
    identite: bordereau.identite,
    montant: bordereau.montant,
    promotionId: bordereau.promotionId,
  });

  const bufRecue = Buffer.from(sigRecue, 'utf8');
  const bufAttendue = Buffer.from(signatureAttendue, 'utf8');
  const sigValide =
    bufRecue.length === bufAttendue.length && crypto.timingSafeEqual(bufRecue, bufAttendue);

  if (!sigRecue || !sigValide) {
    res.status(403).json({
      valid: false,
      message: 'Alerte Fraude : Signature QR invalide.',
    });
    return;
  }

  res.json({
    valid: true,
    message: 'Bordereau Authentique — Certifié par signature cryptographique UCB.',
    details: bordereau,
  });
});

// --- 11b. CONSULTATION DES BORDEREAUX D'UN ÉTUDIANT PAR E-MAIL ---
app.get('/api/payments/student-bordereaux', async (req: Request, res: Response) => {
  const rawEmail = typeof req.query.email === 'string' ? req.query.email.trim() : '';
  const emailNorm = rawEmail.toLowerCase();

  if (!emailNorm || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailNorm)) {
    res.status(400).json({ success: false, message: 'Adresse e-mail étudiante invalide.' });
    return;
  }

  if (CAISSE_ALLOWED_EMAILS.has(emailNorm)) {
    res.status(403).json({
      success: false,
      message: 'Veuillez utiliser l’authentification sécurisée Caisse.',
    });
    return;
  }

  const escapedEmail = emailNorm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const bordereaux =
    useMongo && mongoose.connection.readyState === 1
      ? await TransactionModel.find({
          status: 'VALIDATED',
          email: new RegExp(`^${escapedEmail}$`, 'i'),
        }).sort({ validatedAt: -1 })
      : Array.from(memoryTransactions.values())
          .filter(
            (tx) =>
              tx.status === 'VALIDATED' && tx.email.trim().toLowerCase() === emailNorm
          )
          .sort(
            (a, b) =>
              new Date(b.validatedAt || 0).getTime() - new Date(a.validatedAt || 0).getTime()
          );

  res.json({
    success: true,
    bordereaux,
  });
});

// --- 12. ROUTES PROTÉGÉES CAISSE UCB (EXIGENT LE TOKEN JWT) ---
app.get(
  '/api/caisse/bordereaux',
  verifierTokenCaisse,
  async (req: AuthenticatedRequest, res: Response) => {
    const valides =
      useMongo && mongoose.connection.readyState === 1
        ? await TransactionModel.find({ status: 'VALIDATED' }).sort({ validatedAt: -1 })
        : Array.from(memoryTransactions.values())
            .filter((tx) => tx.status === 'VALIDATED')
            .sort(
              (a, b) =>
                new Date(b.validatedAt || 0).getTime() - new Date(a.validatedAt || 0).getTime()
            );

    const totalEncaisse = valides.reduce(
      (acc: number, item: { montant: number }) => acc + item.montant,
      0
    );

    await saveAuditLog({
      action: 'VIEW_BORDEREAUX',
      actorEmail: req.caisseUser?.email || CAISSE_EMAIL,
      ipAddress: req.ip,
      details: `Consultation de ${valides.length} bordereaux validés`,
    });

    res.json({
      totalEncaisse,
      nombreBordereaux: valides.length,
      bordereaux: valides,
    });
  }
);

app.get('/api/ucb/payment-accounts', async (_req: Request, res: Response) => {
  const cfg = await getTreasuryConfig();
  res.json({
    success: true,
    accounts: {
      beneficiaryName: cfg.beneficiaryName,
      bankName: cfg.bankName,
      bankAccountNumber: cfg.bankAccountNumber,
      bankSwiftCode: cfg.bankSwiftCode,
      mpesaMerchantNumber: cfg.mpesaMerchantNumber,
      airtelMerchantNumber: cfg.airtelMerchantNumber,
      orangeMerchantNumber: cfg.orangeMerchantNumber,
      updatedAt: cfg.updatedAt,
    },
  });
});

app.get(
  '/api/caisse/payment-accounts',
  verifierTokenCaisse,
  async (_req: AuthenticatedRequest, res: Response) => {
    const cfg = await getTreasuryConfig();
    res.json({ success: true, accounts: cfg });
  }
);

app.post(
  '/api/caisse/payment-accounts',
  verifierTokenCaisse,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const {
        beneficiaryName,
        bankName,
        bankAccountNumber,
        bankSwiftCode,
        mpesaMerchantNumber,
        airtelMerchantNumber,
        orangeMerchantNumber,
      } = req.body as Partial<UcbTreasuryConfig>;

      if (
        !bankName?.trim() ||
        !bankAccountNumber?.trim() ||
        !mpesaMerchantNumber?.trim() ||
        !airtelMerchantNumber?.trim() ||
        !orangeMerchantNumber?.trim()
      ) {
        res.status(400).json({
          success: false,
          message:
            'Le nom de la banque, le numéro de compte bancaire UCB et les trois numéros marchands (M-PESA, Airtel Money, Orange Money) sont requis.',
        });
        return;
      }

      const actorEmail = req.caisseUser?.email || CAISSE_EMAIL;
      const updatedConfig: UcbTreasuryConfig = {
        beneficiaryName:
          beneficiaryName?.trim() || 'Université Catholique de Bukavu (U.C.B.)',
        bankName: bankName.trim(),
        bankAccountNumber: bankAccountNumber.trim(),
        bankSwiftCode: (bankSwiftCode || '').trim(),
        mpesaMerchantNumber: mpesaMerchantNumber.trim(),
        airtelMerchantNumber: airtelMerchantNumber.trim(),
        orangeMerchantNumber: orangeMerchantNumber.trim(),
        updatedAt: new Date().toISOString(),
        updatedBy: actorEmail,
      };

      if (useMongo && mongoose.connection.readyState === 1) {
        await UcbSettingsModel.findOneAndUpdate(
          { settingsKey: 'ucb_treasury_accounts' },
          {
            settingsKey: 'ucb_treasury_accounts',
            ...updatedConfig,
          },
          { upsert: true, new: true }
        );
      }
      memoryTreasuryConfig = updatedConfig;

      await saveAuditLog({
        action: 'UPDATE_PAYMENT_ACCOUNTS',
        actorEmail,
        ipAddress: req.ip,
        details: `Mise à jour compte UCB (${updatedConfig.bankName} N° ${updatedConfig.bankAccountNumber}) & numéros marchands Mobile Money`,
      });

      res.json({
        success: true,
        message: 'Comptes bancaire et Mobile Money de l’UCB enregistrés avec succès.',
        accounts: updatedConfig,
      });
    } catch {
      res.status(500).json({
        success: false,
        message: 'Erreur lors de la sauvegarde des comptes de paiement UCB.',
      });
    }
  }
);

app.get(
  '/api/caisse/audit-logs',
  verifierTokenCaisse,
  async (_req: AuthenticatedRequest, res: Response) => {
    const logs =
      useMongo && mongoose.connection.readyState === 1
        ? await AuditLogModel.find().sort({ timestamp: -1 }).limit(50)
        : memoryAuditLogs.slice(0, 50);

    res.json({ logs });
  }
);

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      const indexPath = path.join(distPath, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build introuvable.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`🔒 Serveur Backend UCB Pay (MongoDB + JWT) actif sur http://localhost:${PORT}`);
  });
}

startServer();
