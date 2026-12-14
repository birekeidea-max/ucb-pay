import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  ShieldCheck,
  Smartphone,
  CheckCircle2,
  ArrowRight,
  RotateCcw,
  Building2,
  UserCheck,
  Download,
  Search,
  Bell,
  Landmark,
  XCircle,
  Mail,
  LogOut,
  LogIn,
  FileText,
  X
} from 'lucide-react';
import mobilePaymentHand from './assets/images/mobile_payment_hand_1795643844578.jpg';
import { CaisseLoginModal } from './components/CaisseLoginModal';

// --- 1. DONNÉES OFFICIELLES DE L'ÉCHÉANCIER UCB 2026-2027 ---
interface PromotionTarif {
  id: string;
  promotion: string;
  facultes: string[];
  montantTotal: number;
}

const ECHEANCIER_UCB: PromotionTarif[] = [
  {
    id: 'bac0-archi-poly',
    promotion: 'BAC 0 (A0, P0)',
    facultes: ['Architecture', 'Polytechnique'],
    montantTotal: 545,
  },
  {
    id: 'bac1-archi-poly',
    promotion: 'BAC 1 (A1, P1)',
    facultes: ['Architecture', 'Polytechnique'],
    montantTotal: 563,
  },
  {
    id: 'bac1-med-sante',
    promotion: 'BAC 1',
    facultes: ['Médecine', 'Santé Publique', 'Sciences Infirmières et Nutrition'],
    montantTotal: 566,
  },
  {
    id: 'bac0-info-bac1-gen',
    promotion: 'BAC 0 (Info) & BAC 1',
    facultes: [
      'Sciences Informatiques',
      'Économie',
      'Droit',
      'Agronomie',
      'Environnement',
      'Sciences Sociales',
      'Criminologie',
    ],
    montantTotal: 563,
  },
  {
    id: 'bac2-toutes-facultes',
    promotion: 'BAC 2',
    facultes: [
      'Médecine',
      'Santé Publique',
      'Sciences Infirmières et Nutrition',
      'Économie',
      'Droit',
      'Sciences Informatiques',
      'Agronomie',
      'Environnement',
      'Sciences Sociales',
      'Criminologie',
      'Architecture',
      'Polytechnique',
    ],
    montantTotal: 563, // Correction appliquée : tous les BAC 2 paient 563 $
  },
  {
    id: 'bac3-gen',
    promotion: 'BAC 3',
    facultes: ['Économie', 'Droit', 'Sciences Informatiques', 'Sciences Sociales', 'Criminologie'],
    montantTotal: 718,
  },
  {
    id: 'bac3-tech-med',
    promotion: 'BAC 3',
    facultes: ['Agronomie', 'Environnement', 'Architecture', 'Polytechnique', 'Médecine'],
    montantTotal: 856,
  },
  {
    id: 'm1-gen',
    promotion: 'M1',
    facultes: ['Économie', 'Droit', 'Sciences Informatiques', 'Sciences Sociales', 'Criminologie'],
    montantTotal: 698,
  },
  {
    id: 'm1-tech',
    promotion: 'M1',
    facultes: ['Agronomie', 'Environnement', 'Architecture', 'Polytechnique'],
    montantTotal: 827,
  },
  {
    id: 'm1-med',
    promotion: 'M1 (Médecine)',
    facultes: ['Médecine'],
    montantTotal: 845,
  },
  {
    id: 'm2-m3-med',
    promotion: 'M2 & M3 (Médecine)',
    facultes: ['Médecine'],
    montantTotal: 825,
  },
  {
    id: 'm2-gen',
    promotion: 'M2',
    facultes: ['Économie', 'Droit', 'Sciences Informatiques', 'Sciences Sociales', 'Criminologie'],
    montantTotal: 923,
  },
  {
    id: 'm2-tech',
    promotion: 'M2',
    facultes: ['Agronomie', 'Environnement', 'Architecture'],
    montantTotal: 1052,
  },
  {
    id: 'doc4-m4-med',
    promotion: 'Doc 4 & M4 (Médecine)',
    facultes: ['Médecine'],
    montantTotal: 1200,
  },
];

const FACULTES_UCB = [
  'Sciences Informatiques',
  'Économie',
  'Droit',
  'Médecine',
  'Santé Publique',
  'Sciences Infirmières et Nutrition',
  'Agronomie',
  'Environnement',
  'Architecture',
  'Polytechnique',
  'Sciences Sociales',
  'Criminologie',
];

const MOTIFS_PAIEMENT = [
  'Frais Académiques',
  "Frais d'Inscription ou Réinscription",
  'Frais de Passation des Sessions',
];

const OPERATEURS_SIM = [
  {
    id: 'M-PESA' as const,
    nom: 'M-PESA',
    reseau: 'Vodacom RDC',
    prefixe: '*1122#',
    accent: 'border-red-500/60 bg-red-500/10 text-red-400',
    badge: 'bg-red-600',
  },
  {
    id: 'Airtel Money' as const,
    nom: 'Airtel Money',
    reseau: 'Airtel RDC',
    prefixe: '*501#',
    accent: 'border-rose-500/60 bg-rose-500/10 text-rose-400',
    badge: 'bg-rose-600',
  },
  {
    id: 'Orange Money' as const,
    nom: 'Orange Money',
    reseau: 'Orange RDC',
    prefixe: '#144#',
    accent: 'border-amber-500/60 bg-amber-500/10 text-amber-400',
    badge: 'bg-amber-600',
  },
];

interface AuditLogEntry {
  _id?: string;
  action: string;
  actorEmail: string;
  ipAddress?: string;
  details?: string;
  timestamp: string;
}

interface TransactionRecord {
  transactionId: string;
  reference: string;
  identite: string;
  email: string;
  faculte: string;
  promotion: string;
  motif: string;
  montant: number;
  operateur: string;
  telephone: string;
  soldeRestant: number;
  date: string;
  compteBancaireUCB: string;
  statutAgregateur: string;
  mailBanqueEnvoye: boolean;
  qrSignature?: string;
  qrVerificationUrl?: string;
}

interface PendingPaymentRequest {
  webhookId: string;
  identite: string;
  email: string;
  faculte: string;
  promotion: string;
  promotionId: string;
  motif: string;
  montant: number;
  operateur: 'M-PESA' | 'Airtel Money' | 'Orange Money';
  telephone: string;
  tarifTotal: number;
  gatewayMode?: 'live' | 'sandbox';
  gatewayProvider?: string;
}

interface UcbPaymentAccounts {
  beneficiaryName: string;
  bankName: string;
  bankAccountNumber: string;
  bankSwiftCode: string;
  mpesaMerchantNumber: string;
  airtelMerchantNumber: string;
  orangeMerchantNumber: string;
  updatedAt?: string;
  updatedBy?: string;
}

// --- 2. COMPOSANT LOGO OFFICIEL UCB (SVG HAUTE DÉFINITION) ---
const UCBLogo = ({ className = 'w-14 h-14' }: { className?: string }) => (
  <svg viewBox="0 0 120 130" className={className} xmlns="http://www.w3.org/2000/svg">
    <path
      d="M10 12 H110 V68 C110 98 60 122 60 122 C60 122 10 98 10 68 Z"
      fill="#FFFFFF"
      stroke="#D4AF37"
      strokeWidth="5"
    />
    <path d="M13 15 H107 V34 H13 Z" fill="#B91C1C" />
    <text
      x="60"
      y="28"
      textAnchor="middle"
      fill="#FFFFFF"
      fontSize="13"
      fontWeight="bold"
      fontFamily="Times New Roman, serif"
      letterSpacing="1.5"
    >
      U.C.B.
    </text>
    <path d="M13 34 H107 V66 H13 Z" fill="#38BDF8" />
    <polygon points="13,66 42,42 70,66" fill="#15803D" />
    <polygon points="48,66 80,39 107,66" fill="#166534" />
    <rect x="58" y="36" width="4" height="14" fill="#FACC15" />
    <rect x="54" y="40" width="12" height="3.5" fill="#FACC15" />
    <path
      d="M13 66 H107 V68 C107 95 60 118 60 118 C60 118 13 95 13 68 Z"
      fill="#14532D"
    />
    <path
      d="M32 74 Q46 70 60 76 Q74 70 88 74 V94 Q74 90 60 96 Q46 90 32 94 Z"
      fill="#FFFFFF"
      stroke="#D4AF37"
      strokeWidth="1.5"
    />
    <line x1="60" y1="76" x2="60" y2="96" stroke="#94A3B8" strokeWidth="1.5" />
    <text
      x="60"
      y="107"
      textAnchor="middle"
      fill="#FDE047"
      fontSize="6.5"
      fontWeight="bold"
      fontFamily="Times New Roman, serif"
    >
      BUKAVU • RDC
    </text>
  </svg>
);

// --- 3. QR CODE VISUEL DYNAMIQUE ---
const DynamicQRCode = ({ value }: { value: string }) => {
  const cells = useMemo(() => {
    const grid: boolean[] = [];
    let seed = value.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
    for (let i = 0; i < 121; i++) {
      seed = (seed * 9301 + 49297) % 233280;
      grid.push(seed / 233280 > 0.48);
    }
    return grid;
  }, [value]);

  return (
    <div className="p-2 bg-white rounded-xl border border-zinc-200 inline-block shadow-sm">
      <div className="grid grid-cols-11 gap-[2px] w-24 h-24">
        {cells.map((filled, idx) => {
          const row = Math.floor(idx / 11);
          const col = idx % 11;
          const isCorner =
            (row < 3 && col < 3) ||
            (row < 3 && col > 7) ||
            (row > 7 && col < 3);
          return (
            <div
              key={idx}
              className={`rounded-[1px] ${
                isCorner || filled ? 'bg-zinc-900' : 'bg-transparent'
              }`}
            />
          );
        })}
      </div>
    </div>
  );
};

// --- 4. APPLICATION PRINCIPALE UCB PAY ---
export default function App() {
  const [activeTab, setActiveTab] = useState<'etudiant' | 'caisse'>('etudiant');

  // Authentification JWT Comptable / Chargé de la Caisse (restaurée depuis sessionStorage)
  const [caisseUser, setCaisseUser] = useState<{ email: string; role: string } | null>(() => {
    try {
      const token = sessionStorage.getItem('ucb_caisse_token');
      const email = sessionStorage.getItem('ucb_caisse_user');
      return token && email ? { email, role: 'Comptabilité & Caisse UCB' } : null;
    } catch {
      return null;
    }
  });
  const [caisseToken, setCaisseToken] = useState<string | null>(() => {
    try {
      return sessionStorage.getItem('ucb_caisse_token');
    } catch {
      return null;
    }
  });
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [pendingCaisseEmail, setPendingCaisseEmail] = useState('');
  const [caisseSubTab, setCaisseSubTab] = useState<'bordereaux' | 'comptes' | 'audit'>('bordereaux');
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [ucbAccounts, setUcbAccounts] = useState<UcbPaymentAccounts>({
    beneficiaryName: 'Université Catholique de Bukavu (U.C.B.)',
    bankName: 'Banque Partenaire UCB',
    bankAccountNumber: '05100-0048291-01 USD',
    bankSwiftCode: 'RAWBCDKI',
    mpesaMerchantNumber: '+243 810 000 100',
    airtelMerchantNumber: '+243 990 000 100',
    orangeMerchantNumber: '+243 890 000 100',
  });
  const [ucbAccountsForm, setUcbAccountsForm] = useState<UcbPaymentAccounts>({
    beneficiaryName: 'Université Catholique de Bukavu (U.C.B.)',
    bankName: 'Banque Partenaire UCB',
    bankAccountNumber: '05100-0048291-01 USD',
    bankSwiftCode: 'RAWBCDKI',
    mpesaMerchantNumber: '+243 810 000 100',
    airtelMerchantNumber: '+243 990 000 100',
    orangeMerchantNumber: '+243 890 000 100',
  });
  const [savingAccounts, setSavingAccounts] = useState(false);
  const [accountsFeedback, setAccountsFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Authentification par e-mail de l'étudiant avant accès au formulaire de paiement et aux bordereaux
  const [studentSubTab, setStudentSubTab] = useState<'paiement' | 'bordereau'>('paiement');
  const [studentEmailConnected, setStudentEmailConnected] = useState<string | null>(null);
  const [studentLoginEmailInput, setStudentLoginEmailInput] = useState('');
  const [studentLoginError, setStudentLoginError] = useState('');
  const [studentBordereaux, setStudentBordereaux] = useState<TransactionRecord[]>([]);
  const [loadingStudentBordereaux, setLoadingStudentBordereaux] = useState(false);
  const [studentBordereauSearch, setStudentBordereauSearch] = useState('');
  const [savedDeviceEmails, setSavedDeviceEmails] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('ucb_pay_device_emails');
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
    } catch {
      return [];
    }
  });

  // Champs du formulaire étudiant
  const [identite, setIdentite] = useState('');
  const [emailEtudiant, setEmailEtudiant] = useState('');
  const [faculte, setFaculte] = useState('Sciences Informatiques');
  const [promotionId, setPromotionId] = useState('bac0-info-bac1-gen');
  const [montant, setMontant] = useState('282');
  const [motif, setMotif] = useState(MOTIFS_PAIEMENT[0]);
  const [operateur, setOperateur] = useState<'M-PESA' | 'Airtel Money' | 'Orange Money'>('M-PESA');
  const [telephone, setTelephone] = useState('+243 ');

  const [step, setStep] = useState<
    | 'landing'
    | 'student_login'
    | 'form'
    | 'aggregator_dispatch'
    | 'awaiting_phone_push'
    | 'aggregator_verify'
    | 'receipt'
    | 'rejected'
  >('landing');
  const [pendingRequest, setPendingRequest] = useState<PendingPaymentRequest | null>(null);
  const [checkingPushStatus, setCheckingPushStatus] = useState(false);
  const [paymentSuccessNotification, setPaymentSuccessNotification] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');

  const [dernierRecu, setDernierRecu] = useState<TransactionRecord | null>(null);
  const [qrVerifyResult, setQrVerifyResult] = useState<{
    valid: boolean;
    message: string;
  } | null>(null);
  const [showEmailModal, setShowEmailModal] = useState(false);
  const [notificationCaisse, setNotificationCaisse] = useState<TransactionRecord | null>(null);
  const [nouvellesNotifications, setNouvellesNotifications] = useState<number>(0);

  const [cumulParEtudiant, setCumulParEtudiant] = useState<Record<string, number>>({});
  const [rechercheCaisse, setRechercheCaisse] = useState('');
  const [transactionsCaisse, setTransactionsCaisse] = useState<TransactionRecord[]>([
    {
      transactionId: 'TXN-AGG-2026-904182',
      reference: 'UCB-2026-849201',
      identite: 'Bireke Bashige Idea',
      email: 'birekeidea@gmail.com',
      faculte: 'Sciences Informatiques',
      promotion: 'BAC 0 (Info) & BAC 1',
      motif: 'Frais Académiques',
      montant: 282,
      operateur: 'M-PESA',
      telephone: '+243 994 286 469',
      soldeRestant: 281,
      date: "Aujourd'hui, 10:15",
      compteBancaireUCB: 'Compte Bancaire UCB • N° 05100-0048291-01 USD',
      statutAgregateur: 'Confirmé par Agrégateur & Notifié Caisse/Banque',
      mailBanqueEnvoye: true,
    },
  ]);

  const promotionsDisponibles = useMemo(() => {
    return ECHEANCIER_UCB.filter((item) => item.facultes.includes(faculte));
  }, [faculte]);

  const handleFaculteChange = (nouvelleFaculte: string) => {
    setFaculte(nouvelleFaculte);
    const dispos = ECHEANCIER_UCB.filter((item) => item.facultes.includes(nouvelleFaculte));
    if (dispos.length > 0) {
      setPromotionId(dispos[0].id);
    }
  };

  const promotionActuelle = useMemo(() => {
    return promotionsDisponibles.find((p) => p.id === promotionId) || promotionsDisponibles[0];
  }, [promotionsDisponibles, promotionId]);

  const tarifTotal = promotionActuelle?.montantTotal || 0;
  const montantSaisi = Math.max(0, Number(montant) || 0);
  const emailValide = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailEtudiant.trim());
  const telephoneValide = telephone.replace(/\D/g, '').length >= 9;

  const soldeEstimeAvantPaiement = useMemo(() => {
    if (!promotionActuelle) return 0;
    const cle = `${identite.trim().toLowerCase()}_${promotionActuelle.id}`;
    const dejaPaye =
      cumulParEtudiant[cle] ||
      (identite.trim().toLowerCase() === 'bireke bashige idea' &&
      promotionActuelle.id === 'bac0-info-bac1-gen'
        ? 282
        : 0);
    return Math.max(0, tarifTotal - dejaPaye);
  }, [identite, promotionActuelle, cumulParEtudiant, tarifTotal]);

  const mapServerRecordToTransaction = useCallback(
    (b: {
      transactionId: string;
      bordereauRef?: string | null;
      identite: string;
      email?: string;
      faculte: string;
      promotionLabel: string;
      motif: string;
      montant: number;
      operateur: string;
      telephone: string;
      soldeRestant?: number | null;
      validatedAt?: string | null;
      compteBancaireUCB?: string;
      mailBanqueEnvoye?: boolean;
      qrSignature?: string | null;
      qrVerificationUrl?: string | null;
    }): TransactionRecord => ({
      transactionId: b.transactionId,
      reference: b.bordereauRef || '',
      identite: b.identite,
      email: b.email || '',
      faculte: b.faculte,
      promotion: b.promotionLabel,
      motif: b.motif,
      montant: b.montant,
      operateur: b.operateur,
      telephone: b.telephone,
      soldeRestant: b.soldeRestant ?? 0,
      date: b.validatedAt
        ? new Date(b.validatedAt).toLocaleString('fr-FR', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          })
        : "À l'instant",
      compteBancaireUCB:
        b.compteBancaireUCB || 'Compte Bancaire UCB • N° 05100-0048291-01 USD',
      statutAgregateur: 'Confirmé par Agrégateur & Notifié Caisse/Banque',
      mailBanqueEnvoye: Boolean(b.mailBanqueEnvoye ?? b.email),
      qrSignature: b.qrSignature || undefined,
      qrVerificationUrl: b.qrVerificationUrl || undefined,
    }),
    []
  );

  const handleLogoutCaisse = useCallback(() => {
    sessionStorage.removeItem('ucb_caisse_token');
    sessionStorage.removeItem('ucb_caisse_user');
    setCaisseToken(null);
    setCaisseUser(null);
    setAuditLogs([]);
    setActiveTab('etudiant');
  }, []);

  const chargerBordereauxCaisse = useCallback(
    async (tokenOverride?: string) => {
      const token = tokenOverride || caisseToken;
      if (!token) return;
      try {
        const res = await fetch('/api/caisse/bordereaux', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.status === 401 || res.status === 403) {
          handleLogoutCaisse();
          return;
        }
        if (!res.ok) return;
        const data = await res.json();
        if (Array.isArray(data.bordereaux)) {
          setTransactionsCaisse(data.bordereaux.map(mapServerRecordToTransaction));
        }
      } catch {
        // Conserve l'état local en cas d'erreur réseau temporaire
      }
    },
    [caisseToken, handleLogoutCaisse, mapServerRecordToTransaction]
  );

  const fetchAuditLogs = useCallback(
    async (tokenOverride?: string) => {
      const token = tokenOverride || caisseToken;
      if (!token) return;
      try {
        const res = await fetch('/api/caisse/audit-logs', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.status === 401 || res.status === 403) {
          handleLogoutCaisse();
          return;
        }
        if (!res.ok) return;
        const data = await res.json();
        if (Array.isArray(data.logs)) {
          setAuditLogs(data.logs);
        }
      } catch {
        // Ignore transient network errors
      }
    },
    [caisseToken, handleLogoutCaisse]
  );

  const fetchUcbPaymentAccounts = useCallback(async () => {
    try {
      const res = await fetch('/api/ucb/payment-accounts');
      if (!res.ok) return;
      const data = await res.json();
      if (data?.accounts) {
        setUcbAccounts(data.accounts);
        setUcbAccountsForm(data.accounts);
      }
    } catch {
      // Conserve la configuration par défaut en cas d'erreur réseau
    }
  }, []);

  useEffect(() => {
    fetchUcbPaymentAccounts();
  }, [fetchUcbPaymentAccounts]);

  const fetchCaissePaymentAccounts = useCallback(
    async (tokenOverride?: string) => {
      const token = tokenOverride || caisseToken;
      if (!token) return;
      try {
        const res = await fetch('/api/caisse/payment-accounts', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.status === 401 || res.status === 403) {
          handleLogoutCaisse();
          return;
        }
        if (!res.ok) return;
        const data = await res.json();
        if (data?.accounts) {
          setUcbAccounts(data.accounts);
          setUcbAccountsForm(data.accounts);
        }
      } catch {
        // Ignore transient network errors
      }
    },
    [caisseToken, handleLogoutCaisse]
  );

  const handleSaveUcbAccounts = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!caisseToken) return;
    setSavingAccounts(true);
    setAccountsFeedback(null);
    try {
      const res = await fetch('/api/caisse/payment-accounts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${caisseToken}`,
        },
        body: JSON.stringify(ucbAccountsForm),
      });
      if (res.status === 401 || res.status === 403) {
        handleLogoutCaisse();
        return;
      }
      const data = await res.json();
      if (!res.ok || !data.success) {
        setAccountsFeedback({
          type: 'error',
          message: data.message || 'Impossible d’enregistrer les comptes UCB.',
        });
        return;
      }
      setUcbAccounts(data.accounts);
      setUcbAccountsForm(data.accounts);
      setAccountsFeedback({
        type: 'success',
        message: data.message || 'Comptes bancaire et Mobile Money UCB mis à jour.',
      });
    } catch {
      setAccountsFeedback({
        type: 'error',
        message: 'Erreur réseau lors de la sauvegarde des comptes UCB.',
      });
    } finally {
      setSavingAccounts(false);
    }
  };

  useEffect(() => {
    if (caisseToken && activeTab === 'caisse') {
      chargerBordereauxCaisse();
      if (caisseSubTab === 'audit') {
        fetchAuditLogs();
      } else if (caisseSubTab === 'comptes') {
        fetchCaissePaymentAccounts();
      }
    }
  }, [
    caisseToken,
    activeTab,
    caisseSubTab,
    chargerBordereauxCaisse,
    fetchAuditLogs,
    fetchCaissePaymentAccounts,
  ]);

  const handleOpenCaisse = () => {
    if (caisseToken) {
      setActiveTab('caisse');
      setNouvellesNotifications(0);
      chargerBordereauxCaisse(caisseToken);
    } else {
      setIsLoginModalOpen(true);
    }
  };

  const chargerBordereauxEtudiant = useCallback(
    async (emailOverride?: string) => {
      const targetEmail = (emailOverride || studentEmailConnected || '').trim();
      if (!targetEmail) return;
      setLoadingStudentBordereaux(true);
      try {
        const res = await fetch(
          `/api/payments/student-bordereaux?email=${encodeURIComponent(targetEmail)}`
        );
        if (!res.ok) {
          setLoadingStudentBordereaux(false);
          return;
        }
        const data = await res.json();
        if (Array.isArray(data.bordereaux)) {
          setStudentBordereaux(data.bordereaux.map(mapServerRecordToTransaction));
        }
      } catch {
        // Ignore transient network errors
      } finally {
        setLoadingStudentBordereaux(false);
      }
    },
    [studentEmailConnected, mapServerRecordToTransaction]
  );

  const COMPTABLE_EMAILS = [
    'comptabilite@ucbukavu.ac.cd',
    'comptable@ucbukavu.ac.cd',
    'caisse@ucbukavu.ac.cd',
  ];

  const connectStudentWithEmail = (rawEmail: string) => {
    const emailNorm = rawEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailNorm)) {
      setStudentLoginError('Veuillez saisir ou sélectionner une adresse e-mail valide.');
      return;
    }

    setStudentLoginError('');

    // Si l'e-mail saisi correspond au comptable ou chargé de la caisse,
    // exiger le mot de passe comptable avant d'afficher l'onglet Caisse UCB
    if (COMPTABLE_EMAILS.includes(emailNorm.toLowerCase())) {
      setPendingCaisseEmail(emailNorm.toLowerCase());
      setStudentLoginEmailInput('');
      setIsLoginModalOpen(true);
      return;
    }

    setStudentEmailConnected(emailNorm);
    setEmailEtudiant(emailNorm);
    setStudentLoginEmailInput('');

    setSavedDeviceEmails((prev) => {
      const updated = [emailNorm, ...prev.filter((e) => e.toLowerCase() !== emailNorm.toLowerCase())].slice(0, 4);
      try {
        localStorage.setItem('ucb_pay_device_emails', JSON.stringify(updated));
      } catch {
        // Ignore storage quota errors
      }
      return updated;
    });

    chargerBordereauxEtudiant(emailNorm);
    if (studentSubTab === 'paiement') {
      setStep('form');
    }
  };

  const handleStudentEmailLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    connectStudentWithEmail(studentLoginEmailInput);
  };

  const handleOpenPaymentFlow = () => {
    if (studentEmailConnected) {
      setEmailEtudiant(studentEmailConnected);
      setStep('form');
    } else {
      setStudentLoginError('');
      setStep('student_login');
    }
  };

  // Étape 1 : Initiation du paiement côté serveur -> envoi du Push USSD sur le téléphone de l'étudiant
  const handleInitiatePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!identite.trim() || !emailValide || montantSaisi <= 0 || !promotionActuelle || !telephoneValide) {
      return;
    }

    setPaymentSuccessNotification(null);
    setRejectionReason('');
    setStep('aggregator_dispatch');

    try {
      const res = await fetch('/api/payments/initiate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identite: identite.trim(),
          email: emailEtudiant.trim(),
          faculte,
          promotionId: promotionActuelle.id,
          promotionLabel: promotionActuelle.promotion,
          motif,
          montant: montantSaisi,
          operateur,
          telephone: telephone.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success || !data.transactionId) {
        setRejectionReason(data.message || "Impossible d'initier la transaction auprès du serveur.");
        setStep('rejected');
        return;
      }

      const demande: PendingPaymentRequest = {
        webhookId: data.transactionId,
        identite: identite.trim(),
        email: emailEtudiant.trim(),
        faculte,
        promotion: promotionActuelle.promotion,
        promotionId: promotionActuelle.id,
        motif,
        montant: montantSaisi,
        operateur,
        telephone: telephone.trim(),
        tarifTotal,
        gatewayMode: data.gatewayMode === 'live' ? 'live' : 'sandbox',
        gatewayProvider: data.gatewayProvider,
      };

      setPendingRequest(demande);
      setStep('awaiting_phone_push');
    } catch {
      setRejectionReason('Erreur réseau lors de la sollicitation du serveur de paiement.');
      setStep('rejected');
    }
  };

  const finaliserPaiementValide = useCallback(
    async (bordereauServeur: Record<string, unknown>, demande: PendingPaymentRequest) => {
      const nouveauRecu = mapServerRecordToTransaction(
        bordereauServeur as Parameters<typeof mapServerRecordToTransaction>[0]
      );

      const cle = `${demande.identite.toLowerCase()}_${demande.promotionId}`;
      if (demande.motif === 'Frais Académiques') {
        const nouveauCumul = Math.max(0, demande.tarifTotal - nouveauRecu.soldeRestant);
        setCumulParEtudiant((prev) => ({ ...prev, [cle]: nouveauCumul }));
      }

      setDernierRecu(nouveauRecu);
      setQrVerifyResult(null);
      setPaymentSuccessNotification(
        `Paiement réussi avec succès ! Votre versement de ${nouveauRecu.montant} USD via ${nouveauRecu.operateur} (${nouveauRecu.telephone}) a été confirmé.`
      );
      setStudentBordereaux((prev) => [
        nouveauRecu,
        ...prev.filter((t) => t.transactionId !== nouveauRecu.transactionId),
      ]);
      if (caisseToken) {
        await chargerBordereauxCaisse(caisseToken);
      } else {
        setTransactionsCaisse((prev) => [
          nouveauRecu,
          ...prev.filter((t) => t.transactionId !== nouveauRecu.transactionId),
        ]);
      }
      setNotificationCaisse(nouveauRecu);
      setNouvellesNotifications((n) => n + 1);
      setStep('receipt');
    },
    [caisseToken, chargerBordereauxCaisse, mapServerRecordToTransaction]
  );

  // Vérification en temps réel du statut de confirmation Push sur le terminal de l'étudiant
  const verifierStatutPush = useCallback(async () => {
    if (!pendingRequest) return;
    setCheckingPushStatus(true);
    try {
      const statusRes = await fetch(
        `/api/payments/status/${encodeURIComponent(pendingRequest.webhookId)}`
      );
      if (!statusRes.ok) {
        setCheckingPushStatus(false);
        return;
      }
      const statusData = await statusRes.json();
      if (statusData?.status === 'VALIDATED') {
        await finaliserPaiementValide(statusData, pendingRequest);
      } else if (statusData?.status === 'FAILED') {
        setRejectionReason(
          statusData?.failureReason ||
            'La transaction a été refusée ou annulée sur votre téléphone.'
        );
        setStep('rejected');
      }
    } catch {
      // Ignore transient polling error
    } finally {
      setCheckingPushStatus(false);
    }
  }, [pendingRequest, finaliserPaiementValide]);

  useEffect(() => {
    if (step !== 'awaiting_phone_push' || !pendingRequest) return;
    const intervalId = window.setInterval(() => {
      verifierStatutPush();
    }, 2500);
    return () => window.clearInterval(intervalId);
  }, [step, pendingRequest, verifierStatutPush]);

  // Simulation du retour webhook Push téléphone (disponible uniquement si clé API passerelle non configurée)
  const handleSimulerReponsePushTelephone = async (
    action: 'APPROVE_ON_PHONE' | 'CANCEL_ON_PHONE'
  ) => {
    if (!pendingRequest) return;
    setStep('aggregator_verify');
    try {
      const simRes = await fetch('/api/payments/simulate-push-callback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          transactionId: pendingRequest.webhookId,
          action,
        }),
      });
      const simData = await simRes.json();

      const statusRes = await fetch(
        `/api/payments/status/${encodeURIComponent(pendingRequest.webhookId)}`
      );
      const statusData = statusRes.ok ? await statusRes.json() : null;

      if (simData.status !== 'VALIDATED' && simData.status !== 'ALREADY_VALIDATED') {
        setRejectionReason(
          statusData?.failureReason ||
            simData.reason ||
            'La demande Push Mobile Money a été refusée ou annulée sur votre téléphone.'
        );
        setStep('rejected');
        return;
      }

      const bordereauServeur =
        statusData?.status === 'VALIDATED' ? statusData : simData.bordereau;
      await finaliserPaiementValide(bordereauServeur, pendingRequest);
    } catch {
      setRejectionReason('Erreur lors de la réception du webhook de confirmation.');
      setStep('rejected');
    }
  };

  const handleVerifyQr = async (recu: TransactionRecord) => {
    try {
      const sigParam = recu.qrSignature ? `?sig=${encodeURIComponent(recu.qrSignature)}` : '';
      const res = await fetch(`/api/verify/${encodeURIComponent(recu.reference)}${sigParam}`);
      const data = await res.json();
      setQrVerifyResult({
        valid: Boolean(data.valid),
        message: data.message || 'Vérification terminée.',
      });
    } catch {
      setQrVerifyResult({
        valid: false,
        message: 'Impossible de contacter le service de vérification cryptographique.',
      });
    }
  };

  const handleCancelPushPrompt = async () => {
    if (pendingRequest && pendingRequest.gatewayMode === 'sandbox') {
      try {
        await fetch('/api/payments/simulate-push-callback', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            transactionId: pendingRequest.webhookId,
            action: 'CANCEL_ON_PHONE',
          }),
        });
      } catch {
        // Ignore network error on cancellation
      }
    }
    setRejectionReason(
      "Demande de paiement annulée par l'étudiant. Aucune somme n'a été débitée."
    );
    setStep('rejected');
  };

  const handleDownloadReceipt = (recu: TransactionRecord) => {
    const contenu = [
      '====================================================',
      '      UNIVERSITE CATHOLIQUE DE BUKAVU (U.C.B.)      ',
      '    BORDEREAU BANCAIRE & REÇU DE PAIEMENT - UCB PAY ',
      '====================================================',
      `ID Transaction  : ${recu.transactionId}`,
      `Référence Bord. : ${recu.reference}`,
      `Date & Heure    : ${recu.date}`,
      `Étudiant / Mat. : ${recu.identite}`,
      `Email Étudiant  : ${recu.email}`,
      `Faculté         : ${recu.faculte}`,
      `Promotion       : ${recu.promotion}`,
      `Motif           : ${recu.motif}`,
      `Opérateur SIM   : ${recu.operateur} (${recu.telephone})`,
      `Compte Crédité  : ${recu.compteBancaireUCB}`,
      '----------------------------------------------------',
      `Montant Versé   : ${recu.montant} USD`,
      `Solde Restant   : ${recu.soldeRestant} USD`,
      '----------------------------------------------------',
      `Statut          : ${recu.statutAgregateur}`,
      '====================================================',
    ].join('\n');

    const blob = new Blob([contenu], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${recu.reference}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const resetFormForNewPayment = () => {
    setStep('form');
    setPendingRequest(null);
    setPaymentSuccessNotification(null);
    setRejectionReason('');
    setDernierRecu(null);
    setShowEmailModal(false);
  };


  const totalEncaisseCaisse = transactionsCaisse.reduce((sum, t) => sum + t.montant, 0);

  const transactionsFiltrees = useMemo(() => {
    const q = rechercheCaisse.trim().toLowerCase();
    if (!q) return transactionsCaisse;
    return transactionsCaisse.filter(
      (t) =>
        t.reference.toLowerCase().includes(q) ||
        t.transactionId.toLowerCase().includes(q) ||
        t.identite.toLowerCase().includes(q) ||
        t.email.toLowerCase().includes(q) ||
        t.faculte.toLowerCase().includes(q) ||
        t.promotion.toLowerCase().includes(q) ||
        t.operateur.toLowerCase().includes(q)
    );
  }, [transactionsCaisse, rechercheCaisse]);

  const operateurActuel = OPERATEURS_SIM.find((op) => op.id === operateur) || OPERATEURS_SIM[0];

  return (
    <div
      className="min-h-screen bg-[#0A0A0A] text-white flex flex-col text-[12px]"
      style={{ fontFamily: '"Times New Roman", Times, serif' }}
    >
      {/* HEADER INSTITUTIONNEL AVEC LOGO UCB AGRANDI */}
      <header className="border-b border-zinc-800/90 bg-[#111111]/95 backdrop-blur-md px-4 py-2.5 sticky top-0 z-20">
        <div className="max-w-lg mx-auto flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              setActiveTab('etudiant');
              setStudentSubTab('paiement');
              if (step === 'form') setStep('landing');
            }}
            className="flex items-center gap-3 text-left cursor-pointer"
          >
            <UCBLogo className="w-14 h-14 shrink-0" />
            <div className="h-10 w-[1px] bg-zinc-700" />
            <div>
              <div className="flex items-baseline gap-1.5">
                <span className="ucb-brand-title text-white tracking-tight">UCB</span>
                <span className="ucb-brand-title text-emerald-400 tracking-tight">Pay</span>
              </div>
              <p className="text-[12px] text-zinc-400">
                Portail Académique de Paiement
              </p>
            </div>
          </button>

          <div className="flex items-center gap-1.5 shrink-0">
            {caisseUser ? (
              <div className="flex items-center gap-1 bg-[#0A0A0A] p-1 rounded-full border border-zinc-800">
                <button
                  type="button"
                  onClick={() => setActiveTab('etudiant')}
                  className={`px-2.5 py-1 rounded-full text-[12px] font-medium transition cursor-pointer ${
                    activeTab === 'etudiant'
                      ? 'bg-[#2E6F40] text-white'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Étudiant
                </button>
                <button
                  type="button"
                  onClick={handleOpenCaisse}
                  className={`px-2.5 py-1 rounded-full text-[12px] font-medium transition flex items-center gap-1.5 cursor-pointer ${
                    activeTab === 'caisse'
                      ? 'bg-emerald-600 text-white'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  <span>Caisse UCB</span>
                  {nouvellesNotifications > 0 ? (
                    <span className="px-1.5 rounded-full bg-emerald-400 text-zinc-950 font-bold text-[12px] leading-tight">
                      {nouvellesNotifications}
                    </span>
                  ) : (
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleLogoutCaisse}
                  title="Déconnexion Caisse"
                  className="p-1.5 rounded-full text-zinc-400 hover:text-red-400 transition cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : studentEmailConnected ? (
              <button
                type="button"
                onClick={() => {
                  setStudentSubTab('paiement');
                  setStudentLoginEmailInput(studentEmailConnected);
                  setStudentLoginError('');
                  setStep('student_login');
                }}
                className="px-3 py-1.5 rounded-full bg-[#0A0A0A] border border-zinc-800 hover:border-emerald-500/60 text-zinc-200 hover:text-white flex items-center gap-1.5 transition cursor-pointer max-w-[170px]"
              >
                <Mail className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span className="truncate">{studentEmailConnected}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setStudentSubTab('paiement');
                  setStudentLoginError('');
                  setStep('student_login');
                }}
                className="px-3 py-1.5 rounded-full bg-[#0A0A0A] border border-zinc-800 hover:border-emerald-500/60 text-zinc-300 hover:text-white flex items-center gap-1.5 transition cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5 text-emerald-400" />
                <span>Connexion</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* NOTIFICATION INSTANTANÉE VISIBLE UNIQUEMENT POUR LE COMPTABLE / CHARGÉ DE CAISSE CONNECTÉ */}
      {caisseUser && notificationCaisse && (
        <div className="max-w-lg w-full mx-auto px-4 pt-3">
          <div className="bg-emerald-950/50 border border-emerald-500/40 rounded-xl p-2.5 flex items-start justify-between gap-3">
            <div className="flex items-start gap-2">
              <Bell className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <div className="text-[12px]">
                <p className="font-bold text-emerald-300">
                  Notification Caisse & Compte Bancaire UCB
                </p>
                <p className="text-zinc-200">
                  {notificationCaisse.identite} • {notificationCaisse.montant} USD • Réf.{' '}
                  {notificationCaisse.reference} • ID {notificationCaisse.transactionId}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setNotificationCaisse(null)}
              className="text-zinc-400 hover:text-white text-[12px] shrink-0 cursor-pointer"
            >
              Fermer
            </button>
          </div>
        </div>
      )}

      {/* CONTENU PRINCIPAL */}
      <main className="flex-1 max-w-lg w-full mx-auto p-3.5">
        {activeTab === 'etudiant' || !caisseUser ? (
          <>
            {/* PETIT ONGLET BORDEREAU SUR L'INTERFACE ÉTUDIANT */}
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="inline-flex items-center gap-1 bg-[#141414] border border-zinc-800 p-1 rounded-full">
                <button
                  type="button"
                  onClick={() => setStudentSubTab('paiement')}
                  className={`px-3 py-1 rounded-full text-[12px] font-semibold transition cursor-pointer ${
                    studentSubTab === 'paiement'
                      ? 'bg-[#2E6F40] text-white'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Paiement
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStudentSubTab('bordereau');
                    if (studentEmailConnected) {
                      chargerBordereauxEtudiant(studentEmailConnected);
                    }
                  }}
                  className={`px-3 py-1 rounded-full text-[12px] font-semibold transition flex items-center gap-1.5 cursor-pointer ${
                    studentSubTab === 'bordereau'
                      ? 'bg-[#2E6F40] text-white'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  <FileText className="w-3 h-3" />
                  <span>Bordereau</span>
                  {studentEmailConnected && studentBordereaux.length > 0 && (
                    <span className="px-1.5 rounded-full bg-emerald-400 text-zinc-950 font-bold text-[12px] leading-tight">
                      {studentBordereaux.length}
                    </span>
                  )}
                </button>
              </div>
              {studentEmailConnected && (
                <span className="text-[12px] text-zinc-400 truncate max-w-[170px]">
                  {studentEmailConnected}
                </span>
              )}
            </div>

            {studentSubTab === 'bordereau' ? (
              <section className="space-y-3 text-[12px]">
                {!studentEmailConnected ? (
                  <form
                    onSubmit={handleStudentEmailLoginSubmit}
                    className="bg-[#141414] border border-zinc-800/90 rounded-2xl p-5 space-y-4 shadow-2xl"
                  >
                    <div className="flex items-center gap-2.5 border-b border-zinc-800 pb-3">
                      <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center">
                        <FileText className="w-4 h-4 text-emerald-400" />
                      </div>
                      <div>
                        <h2 className="font-bold text-white">Mes Bordereaux de Paiement</h2>
                        <p className="text-zinc-400">
                          Connectez votre e-mail pour consulter et télécharger vos bordereaux
                        </p>
                      </div>
                    </div>

                    {savedDeviceEmails.length > 0 && (
                      <div className="space-y-1.5">
                        <p className="text-zinc-400 font-bold">
                          E-mails disponibles sur cet appareil :
                        </p>
                        <div className="grid grid-cols-1 gap-1.5">
                          {savedDeviceEmails.map((saved) => (
                            <button
                              key={saved}
                              type="button"
                              onClick={() => connectStudentWithEmail(saved)}
                              className="w-full bg-[#0A0A0A] hover:bg-emerald-950/40 border border-zinc-800 hover:border-emerald-500/50 rounded-xl px-3 py-2 text-left text-white flex items-center justify-between transition cursor-pointer"
                            >
                              <span className="flex items-center gap-2">
                                <Mail className="w-3.5 h-3.5 text-emerald-400" />
                                <span>{saved}</span>
                              </span>
                              <span className="text-emerald-400 font-bold">Voir mes bordereaux →</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <div>
                      <label className="block text-zinc-400 mb-1">
                        Votre adresse e-mail étudiante
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="email"
                          name="email"
                          autoComplete="email"
                          inputMode="email"
                          value={studentLoginEmailInput}
                          onChange={(e) => {
                            setStudentLoginEmailInput(e.target.value);
                            if (studentLoginError) setStudentLoginError('');
                          }}
                          placeholder="nom.etudiant@exemple.com"
                          className="w-full bg-[#0A0A0A] border border-zinc-800 rounded-xl pl-10 pr-3.5 py-2.5 text-[12px] text-white placeholder:text-zinc-600 focus:outline-none focus:border-emerald-500 transition"
                          required
                        />
                      </div>
                      {studentLoginError && (
                        <p className="text-red-400 mt-1.5">{studentLoginError}</p>
                      )}
                    </div>

                    <button
                      type="submit"
                      className="w-full bg-[#2E6F40] hover:bg-emerald-600 text-white font-bold py-2.5 px-4 rounded-xl flex items-center justify-center gap-2 transition cursor-pointer"
                    >
                      <span>Afficher mes bordereaux</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </form>
                ) : (
                  <>
                    <div className="bg-[#141414] border border-zinc-800/90 rounded-2xl p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <h2 className="font-bold text-white flex items-center gap-1.5">
                            <FileText className="w-4 h-4 text-emerald-400" />
                            <span>Mes Bordereaux UCB</span>
                          </h2>
                          <p className="text-zinc-400 mt-0.5">
                            Compte : <strong className="text-zinc-200">{studentEmailConnected}</strong>
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => chargerBordereauxEtudiant(studentEmailConnected)}
                            className="px-2.5 py-1.5 rounded-xl bg-[#0A0A0A] border border-zinc-800 hover:border-emerald-500/60 text-zinc-300 hover:text-white flex items-center gap-1 transition cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3 text-emerald-400" />
                            <span>Actualiser</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setStudentEmailConnected(null);
                              setStudentBordereaux([]);
                              setStudentLoginEmailInput('');
                            }}
                            className="text-emerald-400 hover:underline cursor-pointer"
                          >
                            Changer
                          </button>
                        </div>
                      </div>

                      {studentBordereaux.length > 0 && (
                        <div className="relative">
                          <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            value={studentBordereauSearch}
                            onChange={(e) => setStudentBordereauSearch(e.target.value)}
                            placeholder="Filtrer par référence, motif ou promotion..."
                            className="w-full bg-[#0A0A0A] border border-zinc-800 rounded-xl pl-8 pr-3 py-2 text-[12px] text-white placeholder:text-zinc-600 focus:outline-none focus:border-emerald-500"
                          />
                        </div>
                      )}
                    </div>

                    {loadingStudentBordereaux ? (
                      <div className="bg-[#141414] border border-zinc-800/90 rounded-2xl p-6 text-center text-zinc-400">
                        Chargement de vos bordereaux...
                      </div>
                    ) : studentBordereaux.length === 0 ? (
                      <div className="bg-[#141414] border border-zinc-800/90 rounded-2xl p-6 text-center space-y-3">
                        <p className="text-zinc-400">
                          Aucun bordereau validé n'est encore enregistré pour{' '}
                          <strong className="text-zinc-200">{studentEmailConnected}</strong>.
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setStudentSubTab('paiement');
                            setEmailEtudiant(studentEmailConnected);
                            setStep('form');
                          }}
                          className="bg-[#2E6F40] hover:bg-emerald-600 text-white font-bold py-2 px-4 rounded-xl inline-flex items-center gap-1.5 transition cursor-pointer"
                        >
                          <span>Effectuer un paiement</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {studentBordereaux
                          .filter((tx) => {
                            const q = studentBordereauSearch.trim().toLowerCase();
                            if (!q) return true;
                            return (
                              tx.reference.toLowerCase().includes(q) ||
                              tx.transactionId.toLowerCase().includes(q) ||
                              tx.motif.toLowerCase().includes(q) ||
                              tx.promotion.toLowerCase().includes(q) ||
                              tx.faculte.toLowerCase().includes(q)
                            );
                          })
                          .map((tx) => (
                            <div
                              key={tx.transactionId}
                              className="bg-[#141414] border border-zinc-800/90 rounded-2xl p-4 space-y-2.5 hover:border-zinc-700 transition"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <div className="flex items-center gap-1.5">
                                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                                    <span className="font-bold text-white">{tx.reference}</span>
                                  </div>
                                  <p className="text-zinc-400 mt-0.5">
                                    {tx.identite} • {tx.faculte} • {tx.promotion}
                                  </p>
                                </div>
                                <div className="text-right">
                                  <span className="font-bold text-emerald-400">
                                    {tx.montant} USD
                                  </span>
                                  <p className="text-zinc-500">{tx.date}</p>
                                </div>
                              </div>

                              <div className="bg-[#0A0A0A] border border-zinc-800/80 rounded-xl p-2.5 space-y-1">
                                <div className="flex justify-between gap-2">
                                  <span className="text-zinc-500">Motif :</span>
                                  <span className="text-zinc-200">{tx.motif}</span>
                                </div>
                                <div className="flex justify-between gap-2">
                                  <span className="text-zinc-500">Opérateur :</span>
                                  <span className="text-zinc-200">
                                    {tx.operateur} ({tx.telephone})
                                  </span>
                                </div>
                                <div className="flex justify-between gap-2">
                                  <span className="text-zinc-500">ID Transaction :</span>
                                  <span className="text-zinc-300 font-semibold">{tx.transactionId}</span>
                                </div>
                                <div className="flex justify-between gap-2">
                                  <span className="text-zinc-500">Solde restant :</span>
                                  <span
                                    className={`font-semibold ${
                                      tx.soldeRestant === 0 ? 'text-emerald-400' : 'text-amber-400'
                                    }`}
                                  >
                                    {tx.soldeRestant} USD
                                  </span>
                                </div>
                              </div>

                              <div className="grid grid-cols-2 gap-2 pt-0.5">
                                <button
                                  type="button"
                                  onClick={() => handleDownloadReceipt(tx)}
                                  className="bg-[#2E6F40] hover:bg-emerald-600 text-white font-bold py-2 px-3 rounded-xl flex items-center justify-center gap-1.5 transition cursor-pointer"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                  <span>Télécharger</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setDernierRecu(tx);
                                    setQrVerifyResult(null);
                                    setStudentSubTab('paiement');
                                    setStep('receipt');
                                  }}
                                  className="bg-[#0A0A0A] border border-zinc-700 hover:border-emerald-500/60 text-zinc-200 font-semibold py-2 px-3 rounded-xl flex items-center justify-center gap-1.5 transition cursor-pointer"
                                >
                                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                                  <span>Reçu &amp; QR</span>
                                </button>
                              </div>
                            </div>
                          ))}
                      </div>
                    )}
                  </>
                )}
              </section>
            ) : (
              <>
            {step === 'landing' && (
              <section className="bg-[#141414] border border-zinc-800/90 rounded-2xl p-6 space-y-5 shadow-2xl text-[12px]">
                <div className="text-center space-y-2">
                  <div className="flex justify-center">
                    <UCBLogo className="w-16 h-16" />
                  </div>
                  <h1 className="font-bold text-white">
                    Bienvenue sur le Portail Officiel de Paiement de l'Université Catholique de Bukavu
                  </h1>
                  <p className="text-zinc-300 leading-relaxed">
                    <strong>UCB Pay</strong> permet aux étudiants de régler leurs frais académiques,
                    frais d'inscription ou de réinscription et frais de passation des sessions en
                    toute sécurité, selon l'échéancier officiel 2026–2027.
                  </p>
                </div>

                <div className="relative overflow-hidden bg-[#141414] border border-zinc-800/90 rounded-xl p-4">
                  <img
                    src={mobilePaymentHand}
                    alt="Main tenant un téléphone effectuant un paiement mobile"
                    className="absolute inset-0 w-full h-full object-cover object-center opacity-100 brightness-150 contrast-110 saturate-110 pointer-events-none select-none"
                  />
                  <div className="absolute inset-0 bg-black/25 pointer-events-none" />

                  <div className="relative z-10 grid grid-cols-1 gap-3 text-white [text-shadow:0_1px_3px_rgba(0,0,0,0.98),0_0_10px_rgba(0,0,0,0.9)]">
                    <div className="flex items-start gap-2.5">
                      <Smartphone className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5 drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]" />
                      <p>
                        <strong className="text-white">Paiement Mobile Money (M-PESA, Airtel Money, Orange Money) :</strong>{' '}
                        validation sécurisée directement par votre code PIN sur votre carte SIM.
                      </p>
                    </div>
                    <div className="flex items-start gap-2.5">
                      <Mail className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5 drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]" />
                      <p>
                        <strong className="text-white">Reçu & Bordereau bancaire par e-mail :</strong>{' '}
                        après confirmation de votre paiement, recevez instantanément votre reçu et votre bordereau officiel depuis la banque.
                      </p>
                    </div>
                    <div className="flex items-start gap-2.5">
                      <ShieldCheck className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5 drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]" />
                      <p>
                        <strong className="text-white">Suivi automatique du solde :</strong>{' '}
                        calcul en temps réel du montant annuel restant selon votre faculté et votre promotion.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex justify-center pt-1 pb-1">
                  <button
                    type="button"
                    onClick={handleOpenPaymentFlow}
                    className="bg-[#2E6F40] hover:bg-emerald-600 text-white font-bold py-3.5 px-7 rounded-xl text-[12px] flex items-center justify-center gap-2 transition shadow-lg shadow-emerald-950/60 cursor-pointer"
                  >
                    <span>Payez vos frais académiques</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </section>
            )}

            {step === 'student_login' && (
              <form
                onSubmit={handleStudentEmailLoginSubmit}
                className="bg-[#141414] border border-zinc-800/90 rounded-2xl p-5 space-y-4 shadow-2xl text-[12px]"
              >
                <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center">
                      <Mail className="w-4 h-4 text-emerald-400" />
                    </div>
                    <div>
                      <h2 className="font-bold text-white">Connexion par E-mail</h2>
                      <p className="text-zinc-400">
                        Requise pour accéder au paiement ou à votre espace
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStep('landing')}
                    className="text-zinc-400 hover:text-emerald-400 transition cursor-pointer"
                  >
                    ← Accueil
                  </button>
                </div>

                <p className="text-zinc-300 leading-relaxed">
                  Veuillez sélectionner votre adresse e-mail enregistrée sur votre téléphone ou la saisir manuellement ci-dessous pour accéder au formulaire de paiement et recevoir votre reçu et votre bordereau depuis la banque.
                </p>

                {savedDeviceEmails.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-zinc-400 font-bold">
                      E-mails disponibles sur cet appareil :
                    </p>
                    <div className="grid grid-cols-1 gap-1.5">
                      {savedDeviceEmails.map((saved) => (
                        <button
                          key={saved}
                          type="button"
                          onClick={() => connectStudentWithEmail(saved)}
                          className="w-full bg-[#0A0A0A] hover:bg-emerald-950/40 border border-zinc-800 hover:border-emerald-500/50 rounded-xl px-3 py-2 text-left text-white flex items-center justify-between transition cursor-pointer"
                        >
                          <span className="flex items-center gap-2">
                            <Mail className="w-3.5 h-3.5 text-emerald-400" />
                            <span>{saved}</span>
                          </span>
                          <span className="text-emerald-400 font-bold">Utiliser →</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-zinc-400 mb-1">
                    Votre adresse e-mail (saisie manuelle ou remplissage auto du téléphone)
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      name="email"
                      autoComplete="email"
                      inputMode="email"
                      value={studentLoginEmailInput}
                      onChange={(e) => {
                        setStudentLoginEmailInput(e.target.value);
                        if (studentLoginError) setStudentLoginError('');
                      }}
                      placeholder="nom.etudiant@exemple.com"
                      autoFocus
                      className="w-full bg-[#0A0A0A] border border-zinc-800 rounded-xl pl-10 pr-3.5 py-2.5 text-[12px] text-white placeholder:text-zinc-600 focus:outline-none focus:border-emerald-500 transition"
                      required
                    />
                  </div>
                  {studentLoginError && (
                    <p className="text-red-400 mt-1.5">{studentLoginError}</p>
                  )}
                </div>

                <button
                  type="submit"
                  className="w-full bg-[#2E6F40] hover:bg-emerald-600 text-white font-bold py-3 px-4 rounded-xl text-[12px] flex items-center justify-center gap-2 transition shadow-lg shadow-emerald-950/50 cursor-pointer"
                >
                  <span>Valider mon e-mail et continuer</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            )}

            {step === 'form' && (
              <form
                onSubmit={handleInitiatePayment}
                className="bg-[#222725] border border-zinc-600/80 rounded-2xl p-4 space-y-3.5 shadow-2xl"
              >
                {/* 1. IDENTIFICATION & PARCOURS (COMPACT) */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-[12px] font-bold text-white">1. Identification & Parcours</h2>
                    <div className="flex items-center gap-3">
                      {studentEmailConnected && (
                        <button
                          type="button"
                          onClick={() => {
                            setStudentLoginEmailInput(studentEmailConnected);
                            setStep('student_login');
                          }}
                          className="text-[12px] text-emerald-300 hover:underline cursor-pointer"
                        >
                          Changer d'e-mail
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setStep('landing')}
                        className="text-[12px] text-zinc-200 hover:text-emerald-300 transition cursor-pointer"
                      >
                        ← Accueil
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[12px] text-zinc-200 mb-0.5">
                        Nom Complet ou Matricule
                      </label>
                      <input
                        type="text"
                        value={identite}
                        onChange={(e) => setIdentite(e.target.value)}
                        placeholder="Ex: UCB-2026-001 ou Bashige Idea"
                        className="w-full bg-[#2E3431] border border-zinc-500/80 rounded-xl px-3 py-2 text-[12px] text-white placeholder:text-zinc-400 focus:outline-none focus:border-emerald-400 focus:bg-[#343B37] transition"
                        required
                      />
                    </div>

                    <div>
                      <label className="block text-[12px] text-zinc-200 mb-0.5">
                        E-mail (Reçu & Bordereau banque)
                      </label>
                      <div className="relative">
                        <Mail className="w-3.5 h-3.5 text-zinc-300 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="email"
                          value={emailEtudiant}
                          onChange={(e) => setEmailEtudiant(e.target.value)}
                          placeholder="etudiant@exemple.com"
                          className="w-full bg-[#2E3431] border border-zinc-500/80 rounded-xl pl-8 pr-3 py-2 text-[12px] text-white placeholder:text-zinc-400 focus:outline-none focus:border-emerald-400 focus:bg-[#343B37] transition"
                          required
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[12px] text-zinc-200 mb-0.5">Faculté</label>
                      <select
                        value={faculte}
                        onChange={(e) => handleFaculteChange(e.target.value)}
                        className="w-full bg-[#2E3431] border border-zinc-500/80 rounded-xl px-2.5 py-2 text-[12px] text-white focus:outline-none focus:border-emerald-400 focus:bg-[#343B37]"
                      >
                        {FACULTES_UCB.map((fac) => (
                          <option key={fac} value={fac} className="bg-[#222725] text-white">
                            {fac}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[12px] text-zinc-200 mb-0.5">Promotion</label>
                      <select
                        value={promotionActuelle?.id || ''}
                        onChange={(e) => setPromotionId(e.target.value)}
                        className="w-full bg-[#2E3431] border border-zinc-500/80 rounded-xl px-2.5 py-2 text-[12px] text-white focus:outline-none focus:border-emerald-400 focus:bg-[#343B37]"
                      >
                        {promotionsDisponibles.map((promo) => (
                          <option key={promo.id} value={promo.id} className="bg-[#222725] text-white">
                            {promo.promotion} ({promo.montantTotal}$)
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                {/* 2. TRANSACTION DÉTAILS (COMPACT) */}
                <div className="space-y-2 pt-2 border-t border-zinc-600/60">
                  <div className="flex items-center justify-between">
                    <h2 className="text-[12px] font-bold text-white">2. Détails du Paiement</h2>
                    {promotionActuelle && (
                      <span className="text-[12px] text-zinc-200">
                        Total : <strong className="text-emerald-300">{tarifTotal} USD</strong>
                        {motif === 'Frais Académiques' && (
                          <>
                            {' • '}Solde après :{' '}
                            <strong className="text-white">
                              {Math.max(0, soldeEstimeAvantPaiement - montantSaisi)} USD
                            </strong>
                          </>
                        )}
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[12px] text-zinc-200 mb-0.5">Montant (USD)</label>
                      <input
                        type="number"
                        value={montant}
                        onChange={(e) => setMontant(e.target.value)}
                        min="1"
                        max={2000}
                        placeholder="Montant (USD)"
                        className="w-full bg-[#2E3431] border border-zinc-500/80 rounded-xl px-3 py-2 text-[12px] font-bold text-white placeholder:text-zinc-400 focus:outline-none focus:border-emerald-400 focus:bg-[#343B37]"
                        required
                      />
                    </div>

                    <div>
                      <label className="block text-[12px] text-zinc-200 mb-0.5">Motif</label>
                      <select
                        value={motif}
                        onChange={(e) => setMotif(e.target.value)}
                        className="w-full bg-[#2E3431] border border-zinc-500/80 rounded-xl px-2.5 py-2 text-[12px] text-white focus:outline-none focus:border-emerald-400 focus:bg-[#343B37]"
                      >
                        {MOTIFS_PAIEMENT.map((m) => (
                          <option key={m} value={m} className="bg-[#222725] text-white">
                            {m}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                {/* 3. MÉTHODE DE PAIEMENT (CARTE SIM COMPACT) */}
                <div className="space-y-2 pt-2 border-t border-zinc-600/60">
                  <h2 className="text-[12px] font-bold text-white">3. Carte SIM Mobile Money</h2>

                  <div className="grid grid-cols-3 gap-2">
                    {OPERATEURS_SIM.map((op) => {
                      const active = operateur === op.id;
                      return (
                        <button
                          key={op.id}
                          type="button"
                          onClick={() => setOperateur(op.id)}
                          className={`rounded-xl p-2 border text-left transition cursor-pointer ${
                            active
                              ? `${op.accent} ring-1 ring-emerald-400/50`
                              : 'bg-[#2E3431] border-zinc-500/80 text-zinc-200 hover:border-zinc-400 hover:text-white'
                          }`}
                        >
                          <div className="flex items-center justify-between mb-0.5">
                            <span
                              className={`w-2 h-2 rounded-full ${
                                active ? op.badge : 'bg-zinc-500'
                              }`}
                            />
                            <span className="text-[12px] opacity-90">{op.prefixe}</span>
                          </div>
                          <p className="text-[12px] font-bold leading-tight text-white">{op.nom}</p>
                        </button>
                      );
                    })}
                  </div>

                  <div className="relative">
                    <Smartphone className="w-3.5 h-3.5 text-zinc-300 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="tel"
                      value={telephone}
                      onChange={(e) => setTelephone(e.target.value)}
                      placeholder="+243 994 000 000"
                      className="w-full bg-[#2E3431] border border-zinc-500/80 rounded-xl pl-9 pr-3 py-2 text-[12px] text-white placeholder:text-zinc-400 focus:outline-none focus:border-emerald-400 focus:bg-[#343B37] transition"
                      required
                    />
                  </div>

                  <div className="bg-[#1C211F] border border-zinc-600/60 rounded-xl px-3 py-2 text-[12px] text-zinc-200 space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-zinc-400">Compte bénéficiaire UCB :</span>
                      <span className="font-semibold text-emerald-300 text-right">
                        {ucbAccounts.bankName} • N° {ucbAccounts.bankAccountNumber}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-zinc-400">Réception {operateur} UCB :</span>
                      <span className="font-semibold text-white text-right">
                        {operateur === 'Airtel Money'
                          ? ucbAccounts.airtelMerchantNumber
                          : operateur === 'Orange Money'
                          ? ucbAccounts.orangeMerchantNumber
                          : ucbAccounts.mpesaMerchantNumber}
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={!identite.trim() || !emailValide || montantSaisi <= 0 || !telephoneValide}
                  className="w-full bg-[#2E6F40] hover:bg-emerald-600 disabled:bg-zinc-700 disabled:text-zinc-400 text-white font-bold py-3 px-4 rounded-xl text-[12px] flex items-center justify-center gap-2 transition shadow-lg shadow-emerald-950/50 cursor-pointer disabled:cursor-not-allowed"
                >
                  <span>Payer {montantSaisi > 0 ? `${montantSaisi} USD` : ''} via {operateur}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            )}

            {/* ÉTAPE 2A : SOLLICITATION DE LA PASSERELLE AGRÉGATEUR */}
            {step === 'aggregator_dispatch' && (
              <div className="bg-[#141414] border border-zinc-800/90 rounded-2xl p-6 text-center space-y-4 shadow-2xl text-[12px]">
                <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 mx-auto flex items-center justify-center">
                  <Smartphone className="w-7 h-7 text-emerald-400 animate-pulse" />
                </div>
                <div className="space-y-1.5">
                  <h2 className="font-bold text-white">
                    Envoi de la notification Push vers votre téléphone ({operateur})...
                  </h2>
                  <p className="text-zinc-400">
                    La passerelle de paiement Mobile Money transmet la requête vers le numéro{' '}
                    <span className="text-white font-semibold">{telephone}</span>.
                  </p>
                </div>
              </div>
            )}

            {/* ÉTAPE 2B : ATTENTE DE CONFIRMATION PUSH USSD SUR LE TERMINAL DE L'ÉTUDIANT */}
            {step === 'awaiting_phone_push' && pendingRequest && (
              <div className="bg-[#141414] border border-zinc-800/90 rounded-2xl p-5 space-y-4 shadow-2xl text-[12px]">
                <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-lg bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center">
                      <Smartphone className="w-4 h-4 text-emerald-400 animate-pulse" />
                    </div>
                    <div>
                      <h2 className="font-bold text-white">
                        Notification Push envoyée • {pendingRequest.operateur} ({operateurActuel.prefixe})
                      </h2>
                      <p className="text-zinc-400">
                        Terminal sollicité : <strong className="text-zinc-200">{pendingRequest.telephone}</strong>
                      </p>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300">
                    En attente téléphone
                  </span>
                </div>

                <div className="bg-[#0A0A0A] border border-emerald-500/35 rounded-xl p-3.5 space-y-2.5">
                  <p className="text-emerald-400 font-bold">
                    Veuillez confirmer directement sur votre téléphone ({pendingRequest.telephone})
                  </p>
                  <p className="text-zinc-200 leading-relaxed">
                    L'agrégateur de paiement a envoyé une fenêtre Push USSD sur votre téléphone pour régler{' '}
                    <span className="font-bold text-white">{pendingRequest.montant} USD</span> à l'
                    <span className="font-bold text-white">Université Catholique de Bukavu (UCB)</span>.
                    Saisissez votre code PIN Mobile Money <strong className="text-emerald-300">uniquement sur l'écran de votre téléphone</strong> (jamais dans cette application web).
                  </p>
                  <div className="pt-2 border-t border-zinc-800/80 space-y-1 text-zinc-400">
                    <div className="flex justify-between gap-2">
                      <span>Étudiant :</span>
                      <span className="text-zinc-200">{pendingRequest.identite}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span>Motif &amp; Parcours :</span>
                      <span className="text-zinc-200 text-right">
                        {pendingRequest.motif} • {pendingRequest.promotion}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span>E-mail de réception :</span>
                      <span className="text-zinc-200">{pendingRequest.email}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span>ID Transaction :</span>
                      <span className="text-zinc-200 font-semibold">{pendingRequest.webhookId}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between bg-[#0A0A0A] border border-zinc-800 rounded-xl px-3 py-2 text-zinc-300">
                  <span className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                    <span>Vérification automatique de la réponse Mobile Money...</span>
                  </span>
                  <button
                    type="button"
                    onClick={verifierStatutPush}
                    disabled={checkingPushStatus}
                    className="text-emerald-400 hover:underline font-semibold cursor-pointer"
                  >
                    {checkingPushStatus ? 'Vérification...' : 'Actualiser'}
                  </button>
                </div>

                {pendingRequest.gatewayMode === 'sandbox' && (
                  <div className="bg-zinc-900/70 border border-zinc-700/80 rounded-xl p-3 space-y-2">
                    <p className="text-zinc-300 leading-relaxed">
                      <strong className="text-amber-300">Mode Test Passerelle :</strong> la clé API de l'agrégateur (<code>MOBILE_MONEY_GATEWAY_API_KEY</code>) n'est pas encore renseignée sur le serveur. Simulez la réponse reçue depuis le téléphone :
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => handleSimulerReponsePushTelephone('APPROVE_ON_PHONE')}
                        className="bg-[#2E6F40] hover:bg-emerald-600 text-white font-bold py-2 px-3 rounded-xl flex items-center justify-center gap-1.5 transition cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Confirmer sur téléphone</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSimulerReponsePushTelephone('CANCEL_ON_PHONE')}
                        className="bg-[#0A0A0A] hover:bg-zinc-800 border border-zinc-700 text-zinc-300 font-semibold py-2 px-3 rounded-xl flex items-center justify-center gap-1.5 transition cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5 text-red-400" />
                        <span>Refuser sur téléphone</span>
                      </button>
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleCancelPushPrompt}
                  className="w-full bg-[#0A0A0A] hover:bg-zinc-900 border border-zinc-700 text-zinc-300 font-semibold py-2.5 px-3 rounded-xl flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <XCircle className="w-4 h-4 text-red-400" />
                  <span>Annuler la demande de paiement</span>
                </button>
              </div>
            )}

            {/* ÉTAPE 2C : VÉRIFICATION PAR L'AGRÉGATEUR */}
            {step === 'aggregator_verify' && pendingRequest && (
              <div className="bg-[#141414] border border-zinc-800/90 rounded-2xl p-6 text-center space-y-4 shadow-2xl text-[12px]">
                <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 mx-auto flex items-center justify-center">
                  <ShieldCheck className="w-7 h-7 text-emerald-400 animate-pulse" />
                </div>
                <div className="space-y-1.5">
                  <h2 className="font-bold text-white">
                    Validation du paiement auprès de l'agrégateur...
                  </h2>
                  <p className="text-zinc-400">
                    Confirmation sur {pendingRequest.operateur}, notification de la Caisse UCB et envoi du reçu par e-mail depuis la banque vers{' '}
                    <span className="text-white font-semibold">{pendingRequest.email}</span>.
                  </p>
                </div>
              </div>
            )}

            {/* ÉTAPE 2D : TRANSACTION ANNULÉE OU REJETÉE */}
            {step === 'rejected' && (
              <div className="bg-[#141414] border border-red-900/60 rounded-2xl p-5 space-y-4 shadow-2xl text-[12px]">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-red-500/10 border border-red-500/30 flex items-center justify-center shrink-0">
                    <XCircle className="w-5 h-5 text-red-400" />
                  </div>
                  <div>
                    <h2 className="font-bold text-red-400">Paiement non validé</h2>
                    <p className="text-zinc-300 mt-0.5">{rejectionReason}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={resetFormForNewPayment}
                  className="w-full bg-[#0A0A0A] hover:bg-zinc-900 border border-zinc-700 text-white font-bold py-3 px-4 rounded-xl flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Retourner au formulaire</span>
                </button>
              </div>
            )}

            {/* ÉTAPE 3 : NOTIFICATION PAIEMENT RÉUSSI + BORDEREAU CERTIFIÉ */}
            {step === 'receipt' && dernierRecu && (
              <div className="bg-[#141414] border border-zinc-800/90 rounded-2xl overflow-hidden shadow-2xl text-[12px]">
                <div className="bg-emerald-950/75 border-b border-emerald-500/50 px-4 py-3 flex items-start gap-2.5">
                  <Bell className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-emerald-300">
                      Paiement réussi avec succès !
                    </p>
                    <p className="text-zinc-200">
                      {paymentSuccessNotification ||
                        `Votre paiement de ${dernierRecu.montant} USD via ${dernierRecu.operateur} (${dernierRecu.telephone}) a été validé avec succès.`}
                    </p>
                  </div>
                </div>

                <div className="bg-gradient-to-r from-[#2E6F40]/30 via-emerald-900/20 to-[#141414] border-b border-zinc-800 p-4 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center">
                      <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                    </div>
                    <div>
                      <h2 className="font-bold text-white">Paiement Validé &amp; Confirmé</h2>
                      <p className="text-emerald-400">
                        Notifié à la Caisse &amp; au Compte Bancaire UCB
                      </p>
                    </div>
                  </div>
                  <UCBLogo className="w-11 h-11" />
                </div>

                <div className="p-4 space-y-3.5">
                  {/* Encadré confirmation e-mail depuis la banque */}
                  <div className="bg-emerald-950/40 border border-emerald-500/40 rounded-xl p-3 flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2">
                      <Mail className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-bold text-emerald-300">
                          E-mail envoyé depuis la banque à {dernierRecu.email}
                        </p>
                        <p className="text-zinc-300">
                          Confirmation de paiement, reçu officiel et bordereau bancaire transmis.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowEmailModal(true)}
                      className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold shrink-0 cursor-pointer flex items-center gap-1"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>Voir le mail</span>
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-3 bg-[#0A0A0A] border border-zinc-800 rounded-xl p-3">
                    <div className="space-y-0.5">
                      <p className="text-zinc-500">Référence Bordereau</p>
                      <p className="font-bold text-emerald-400">{dernierRecu.reference}</p>
                      <p className="text-zinc-500 pt-1">ID Unique Transaction</p>
                      <p className="font-bold text-white">{dernierRecu.transactionId}</p>
                      {dernierRecu.qrSignature && (
                        <>
                          <p className="text-zinc-500 pt-1">Signature QR (HMAC)</p>
                          <p className="font-bold text-emerald-300">{dernierRecu.qrSignature}</p>
                        </>
                      )}
                      <p className="text-zinc-400 pt-0.5">{dernierRecu.date}</p>
                      <button
                        type="button"
                        onClick={() => handleVerifyQr(dernierRecu)}
                        className="mt-1 px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/25 transition cursor-pointer"
                      >
                        Vérifier authenticité QR
                      </button>
                    </div>
                    <DynamicQRCode
                      value={
                        dernierRecu.qrVerificationUrl ||
                        `${dernierRecu.transactionId}|${dernierRecu.reference}|${dernierRecu.identite}|${dernierRecu.montant}`
                      }
                    />
                  </div>

                  {qrVerifyResult && (
                    <div
                      className={`rounded-xl p-2.5 border text-[12px] ${
                        qrVerifyResult.valid
                          ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-300'
                          : 'bg-red-950/40 border-red-500/40 text-red-300'
                      }`}
                    >
                      {qrVerifyResult.message}
                    </div>
                  )}

                  <div className="space-y-1.5 bg-[#0A0A0A] border border-zinc-800/80 rounded-xl p-3.5">
                    <div className="flex justify-between gap-2">
                      <span className="text-zinc-500">Étudiant</span>
                      <span className="font-semibold text-white text-right">
                        {dernierRecu.identite}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-zinc-500">E-mail</span>
                      <span className="text-zinc-200 text-right">{dernierRecu.email}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-zinc-500">Parcours</span>
                      <span className="text-zinc-200 text-right">
                        {dernierRecu.faculte} • {dernierRecu.promotion}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-zinc-500">Motif & Canal</span>
                      <span className="text-zinc-200 text-right">
                        {dernierRecu.motif} • {dernierRecu.operateur} ({dernierRecu.telephone})
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-zinc-500">Compte Bancaire</span>
                      <span className="text-emerald-300 text-right">
                        {dernierRecu.compteBancaireUCB}
                      </span>
                    </div>

                    <hr className="border-zinc-800 my-1" />

                    <div className="flex justify-between items-center">
                      <span className="text-zinc-400 font-medium">Montant Versé</span>
                      <span className="font-bold text-emerald-400">
                        {dernierRecu.montant} USD
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-zinc-400 font-medium">Solde Restant Annuel</span>
                      <span
                        className={`font-bold ${
                          dernierRecu.soldeRestant === 0 ? 'text-emerald-400' : 'text-amber-400'
                        }`}
                      >
                        {dernierRecu.soldeRestant === 0
                          ? '0 USD (Soldé)'
                          : `${dernierRecu.soldeRestant} USD`}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleDownloadReceipt(dernierRecu)}
                      className="bg-[#0A0A0A] hover:bg-zinc-900 border border-zinc-700 text-white font-semibold py-2.5 px-3 rounded-xl flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                      <Download className="w-4 h-4 text-emerald-400" />
                      <span>Télécharger</span>
                    </button>
                    <button
                      type="button"
                      onClick={resetFormForNewPayment}
                      className="bg-[#2E6F40] hover:bg-emerald-600 text-white font-bold py-2.5 px-3 rounded-xl flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>Nouveau paiement</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
              </>
            )}
          </>
        ) : (
          /* ONGLET CAISSE UCB (UNIQUEMENT VISIBLE SI COMPTABLE / CHARGÉ DE CAISSE CONNECTÉ) */
          <div className="space-y-3.5 text-[12px]">
            <div className="bg-[#141414] border border-zinc-800/90 rounded-2xl p-4 space-y-3.5 shadow-2xl">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center">
                    <Building2 className="w-5 h-5 text-emerald-400" />
                  </div>
                  <div>
                    <h2 className="font-bold text-white">Caisse Centrale & Banque UCB</h2>
                    <p className="text-zinc-400">
                      Connecté : {caisseUser.role} ({caisseUser.email})
                    </p>
                  </div>
                </div>
                <span className="font-semibold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded-full flex items-center gap-1.5 shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  En direct
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="bg-[#0A0A0A] border border-zinc-800 rounded-xl p-3">
                  <p className="text-zinc-500">Total Encaissé (Banque UCB)</p>
                  <p className="font-bold text-emerald-400 mt-0.5">
                    {totalEncaisseCaisse.toLocaleString('fr-FR')} USD
                  </p>
                </div>
                <div className="bg-[#0A0A0A] border border-zinc-800 rounded-xl p-3">
                  <p className="text-zinc-500">Bordereaux Confirmés</p>
                  <p className="font-bold text-white mt-0.5">
                    {transactionsCaisse.length}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setCaisseSubTab('bordereaux')}
                  className={`py-2 px-2.5 rounded-xl font-bold border transition cursor-pointer ${
                    caisseSubTab === 'bordereaux'
                      ? 'bg-[#2E6F40] border-emerald-500 text-white'
                      : 'bg-[#0A0A0A] border-zinc-800 text-zinc-400 hover:text-white'
                  }`}
                >
                  Bordereaux ({transactionsCaisse.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCaisseSubTab('comptes');
                    setAccountsFeedback(null);
                    fetchCaissePaymentAccounts();
                  }}
                  className={`py-2 px-2.5 rounded-xl font-bold border transition cursor-pointer ${
                    caisseSubTab === 'comptes'
                      ? 'bg-[#2E6F40] border-emerald-500 text-white'
                      : 'bg-[#0A0A0A] border-zinc-800 text-zinc-400 hover:text-white'
                  }`}
                >
                  Comptes UCB
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCaisseSubTab('audit');
                    fetchAuditLogs();
                  }}
                  className={`py-2 px-2.5 rounded-xl font-bold border transition cursor-pointer ${
                    caisseSubTab === 'audit'
                      ? 'bg-[#2E6F40] border-emerald-500 text-white'
                      : 'bg-[#0A0A0A] border-zinc-800 text-zinc-400 hover:text-white'
                  }`}
                >
                  Audit ({auditLogs.length})
                </button>
              </div>

              {caisseSubTab === 'bordereaux' && (
                <div className="relative">
                  <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={rechercheCaisse}
                    onChange={(e) => setRechercheCaisse(e.target.value)}
                    placeholder="Rechercher par ID, référence, nom, e-mail, faculté..."
                    className="w-full bg-[#0A0A0A] border border-zinc-800 rounded-xl pl-10 pr-3.5 py-2 text-[12px] text-white placeholder:text-zinc-600 focus:outline-none focus:border-emerald-500 transition"
                  />
                </div>
              )}
            </div>

            {caisseSubTab === 'bordereaux' ? (
              <div className="space-y-2.5">
                {transactionsFiltrees.length === 0 ? (
                  <div className="bg-[#141414] border border-zinc-800/90 rounded-2xl p-6 text-center text-zinc-500">
                    Aucun bordereau ne correspond à votre recherche.
                  </div>
                ) : (
                  transactionsFiltrees.map((tx) => (
                    <div
                      key={tx.transactionId}
                      className="bg-[#141414] border border-zinc-800/90 rounded-2xl p-4 space-y-2.5 hover:border-zinc-700 transition"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-1.5">
                            <UserCheck className="w-3.5 h-3.5 text-emerald-400" />
                            <span className="font-bold text-white">{tx.identite}</span>
                          </div>
                          <p className="text-zinc-400 mt-0.5">
                            {tx.faculte} • {tx.promotion} • {tx.email}
                          </p>
                        </div>
                        <div className="text-right">
                          <span className="font-bold text-emerald-400">
                            +{tx.montant} USD
                          </span>
                          <p className="text-zinc-500">{tx.date}</p>
                        </div>
                      </div>

                      <div className="bg-[#0A0A0A] border border-zinc-800/80 rounded-xl p-2.5 space-y-1">
                        <div className="flex justify-between gap-2">
                          <span className="text-zinc-500">ID Transaction :</span>
                          <span className="text-white font-bold">{tx.transactionId}</span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-zinc-500">Référence Bordereau :</span>
                          <span className="text-emerald-400 font-bold">{tx.reference}</span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-zinc-500">Détails Opération :</span>
                          <span className="text-zinc-200 text-right">
                            {tx.motif} • {tx.operateur} ({tx.telephone})
                          </span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-zinc-500 flex items-center gap-1">
                            <Landmark className="w-3 h-3 text-emerald-400" />
                            <span>Compte UCB :</span>
                          </span>
                          <span className="text-zinc-300 text-right">{tx.compteBancaireUCB}</span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1">
                        <span className="text-emerald-400">{tx.statutAgregateur}</span>
                        <span
                          className={`font-semibold ${
                            tx.soldeRestant === 0 ? 'text-emerald-400' : 'text-amber-400'
                          }`}
                        >
                          Solde restant : {tx.soldeRestant} USD
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            ) : caisseSubTab === 'comptes' ? (
              <form
                onSubmit={handleSaveUcbAccounts}
                className="bg-[#141414] border border-zinc-800/90 rounded-2xl p-4 space-y-3.5"
              >
                <div className="border-b border-zinc-800 pb-2.5">
                  <h3 className="font-bold text-white flex items-center gap-1.5">
                    <Landmark className="w-4 h-4 text-emerald-400" />
                    <span>Configuration Compte Bancaire &amp; Numéros Marchands UCB</span>
                  </h3>
                  <p className="text-zinc-400 mt-0.5">
                    Définissez le compte bancaire officiel de l'Université Catholique de Bukavu et les numéros Mobile Money qui reçoivent les paiements des étudiants.
                  </p>
                </div>

                {accountsFeedback && (
                  <div
                    className={`rounded-xl p-2.5 border ${
                      accountsFeedback.type === 'success'
                        ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-300'
                        : 'bg-red-950/50 border-red-500/40 text-red-300'
                    }`}
                  >
                    {accountsFeedback.message}
                  </div>
                )}

                <div className="space-y-2.5">
                  <div>
                    <label className="block text-zinc-300 font-semibold mb-1">
                      Titulaire / Bénéficiaire Officiel
                    </label>
                    <input
                      type="text"
                      value={ucbAccountsForm.beneficiaryName}
                      onChange={(e) =>
                        setUcbAccountsForm((prev) => ({
                          ...prev,
                          beneficiaryName: e.target.value,
                        }))
                      }
                      required
                      className="w-full bg-[#0A0A0A] border border-zinc-800 rounded-xl px-3 py-2 text-[12px] text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-zinc-300 font-semibold mb-1">
                        Nom de la Banque Partenaire
                      </label>
                      <input
                        type="text"
                        value={ucbAccountsForm.bankName}
                        onChange={(e) =>
                          setUcbAccountsForm((prev) => ({
                            ...prev,
                            bankName: e.target.value,
                          }))
                        }
                        placeholder="Ex: Rawbank / Equity BCDC"
                        required
                        className="w-full bg-[#0A0A0A] border border-zinc-800 rounded-xl px-3 py-2 text-[12px] text-white focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                    <div>
                      <label className="block text-zinc-300 font-semibold mb-1">
                        Code SWIFT / Agence
                      </label>
                      <input
                        type="text"
                        value={ucbAccountsForm.bankSwiftCode}
                        onChange={(e) =>
                          setUcbAccountsForm((prev) => ({
                            ...prev,
                            bankSwiftCode: e.target.value,
                          }))
                        }
                        placeholder="Ex: RAWBCDKI"
                        className="w-full bg-[#0A0A0A] border border-zinc-800 rounded-xl px-3 py-2 text-[12px] text-white focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-zinc-300 font-semibold mb-1">
                      Numéro de Compte Bancaire UCB (USD)
                    </label>
                    <input
                      type="text"
                      value={ucbAccountsForm.bankAccountNumber}
                      onChange={(e) =>
                        setUcbAccountsForm((prev) => ({
                          ...prev,
                          bankAccountNumber: e.target.value,
                        }))
                      }
                      placeholder="Ex: 05100-0048291-01 USD"
                      required
                      className="w-full bg-[#0A0A0A] border border-zinc-800 rounded-xl px-3 py-2 text-[12px] text-white font-semibold focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                <div className="border-t border-zinc-800 pt-3 space-y-2.5">
                  <p className="font-bold text-white">
                    Numéros / Codes Marchands Mobile Money de l'UCB
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div>
                      <label className="block text-zinc-400 mb-1">M-PESA UCB</label>
                      <input
                        type="text"
                        value={ucbAccountsForm.mpesaMerchantNumber}
                        onChange={(e) =>
                          setUcbAccountsForm((prev) => ({
                            ...prev,
                            mpesaMerchantNumber: e.target.value,
                          }))
                        }
                        placeholder="+243 810 000 100"
                        required
                        className="w-full bg-[#0A0A0A] border border-zinc-800 rounded-xl px-2.5 py-2 text-[12px] text-white focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                    <div>
                      <label className="block text-zinc-400 mb-1">Airtel Money UCB</label>
                      <input
                        type="text"
                        value={ucbAccountsForm.airtelMerchantNumber}
                        onChange={(e) =>
                          setUcbAccountsForm((prev) => ({
                            ...prev,
                            airtelMerchantNumber: e.target.value,
                          }))
                        }
                        placeholder="+243 990 000 100"
                        required
                        className="w-full bg-[#0A0A0A] border border-zinc-800 rounded-xl px-2.5 py-2 text-[12px] text-white focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                    <div>
                      <label className="block text-zinc-400 mb-1">Orange Money UCB</label>
                      <input
                        type="text"
                        value={ucbAccountsForm.orangeMerchantNumber}
                        onChange={(e) =>
                          setUcbAccountsForm((prev) => ({
                            ...prev,
                            orangeMerchantNumber: e.target.value,
                          }))
                        }
                        placeholder="+243 890 000 100"
                        required
                        className="w-full bg-[#0A0A0A] border border-zinc-800 rounded-xl px-2.5 py-2 text-[12px] text-white focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  </div>
                </div>

                {ucbAccounts.updatedBy && (
                  <p className="text-zinc-500">
                    Dernière mise à jour : {ucbAccounts.updatedBy}
                    {ucbAccounts.updatedAt
                      ? ` (${new Date(ucbAccounts.updatedAt).toLocaleString('fr-FR')})`
                      : ''}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={savingAccounts}
                  className="w-full bg-[#2E6F40] hover:bg-emerald-600 disabled:opacity-60 text-white font-bold py-2.5 px-4 rounded-xl transition cursor-pointer"
                >
                  {savingAccounts
                    ? 'Enregistrement en cours...'
                    : 'Enregistrer les comptes de paiement UCB'}
                </button>
              </form>
            ) : (
              <div className="space-y-2">
                {auditLogs.length === 0 ? (
                  <div className="bg-[#141414] border border-zinc-800/90 rounded-2xl p-6 text-center text-zinc-500">
                    Aucune entrée d'audit enregistrée pour le moment.
                  </div>
                ) : (
                  auditLogs.map((log, idx) => (
                    <div
                      key={log._id || `${log.timestamp}-${idx}`}
                      className="bg-[#141414] border border-zinc-800/90 rounded-xl p-3 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`font-bold ${
                            log.action === 'LOGIN_FAILED' ? 'text-red-400' : 'text-emerald-400'
                          }`}
                        >
                          {log.action}
                        </span>
                        <span className="text-zinc-500">
                          {new Date(log.timestamp).toLocaleString('fr-FR')}
                        </span>
                      </div>
                      <p className="text-zinc-200">{log.details}</p>
                      <p className="text-zinc-500">
                        Acteur : {log.actorEmail}
                        {log.ipAddress ? ` • IP : ${log.ipAddress}` : ''}
                      </p>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        )}
      </main>

      {/* MODAL CONNEXION COMPTABLE / CHARGÉ DE LA CAISSE */}
      <CaisseLoginModal
        isOpen={isLoginModalOpen}
        initialEmail={pendingCaisseEmail}
        onClose={() => {
          setIsLoginModalOpen(false);
          setPendingCaisseEmail('');
        }}
        onLoginSuccess={(token, userEmail) => {
          setCaisseToken(token);
          setCaisseUser({ email: userEmail, role: 'Comptabilité & Caisse UCB' });
          setPendingCaisseEmail('');
          setIsLoginModalOpen(false);
          setActiveTab('caisse');
          setNouvellesNotifications(0);
          chargerBordereauxCaisse(token);
        }}
      />

      {/* MODAL APERÇU DE L'E-MAIL BANCAIRE ENVOYÉ À L'ÉTUDIANT */}
      {showEmailModal && dernierRecu && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#141414] border border-zinc-800 rounded-2xl max-w-md w-full p-5 space-y-3 shadow-2xl text-[12px]">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-2.5">
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-emerald-400" />
                <h3 className="font-bold text-white">Confirmation Bancaire par E-mail</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowEmailModal(false)}
                className="text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-[#0A0A0A] border border-zinc-800 rounded-xl p-3 space-y-1 text-zinc-300">
              <p>
                <span className="text-zinc-500">De :</span> Banque Partenaire U.C.B. &lt;monetique@banque-ucb.cd&gt;
              </p>
              <p>
                <span className="text-zinc-500">À :</span> {dernierRecu.email}
              </p>
              <p>
                <span className="text-zinc-500">Objet :</span> Confirmation de paiement, Reçu & Bordereau ({dernierRecu.reference})
              </p>
            </div>

            <div className="bg-[#0A0A0A] border border-zinc-800 rounded-xl p-3.5 space-y-2 text-zinc-200 leading-relaxed">
              <p>Bonjour <strong>{dernierRecu.identite}</strong>,</p>
              <p>
                La banque confirme la réception et la validation de votre règlement de{' '}
                <strong className="text-emerald-400">{dernierRecu.montant} USD</strong> au crédit de l'Université Catholique de Bukavu ({dernierRecu.compteBancaireUCB}).
              </p>
              <div className="border-t border-zinc-800 pt-2 space-y-1">
                <p><strong>Reçu & Bordereau Certifié :</strong> {dernierRecu.reference}</p>
                <p><strong>ID Transaction Agrégateur :</strong> {dernierRecu.transactionId}</p>
                <p><strong>Parcours :</strong> {dernierRecu.faculte} • {dernierRecu.promotion}</p>
                <p><strong>Motif :</strong> {dernierRecu.motif}</p>
                <p><strong>Canal SIM :</strong> {dernierRecu.operateur} ({dernierRecu.telephone})</p>
                <p><strong>Solde restant annuel :</strong> {dernierRecu.soldeRestant} USD</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleDownloadReceipt(dernierRecu)}
                className="bg-[#2E6F40] hover:bg-emerald-600 text-white font-bold py-2 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Télécharger Bordereau</span>
              </button>
              <button
                type="button"
                onClick={() => setShowEmailModal(false)}
                className="bg-[#0A0A0A] border border-zinc-700 text-zinc-200 font-semibold py-2 rounded-xl cursor-pointer"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PIED DE PAGE INSTITUTIONNEL UCB */}
      <footer className="bg-[#0F1B14] border-t border-emerald-950/90 py-5 px-4 text-center text-[12px] text-zinc-300 space-y-2">
        <p className="font-bold text-white">Université Catholique de Bukavu</p>
        <p className="text-zinc-300">
          N° 02 Avenue de la Mission Bugabo, Bukavu, Province du Sud-Kivu, République Démocratique du Congo.
        </p>
        <p>
          <a
            href="mailto:info@ucbukavu.ac.cd"
            className="text-emerald-400 hover:text-emerald-300 underline"
          >
            info@ucbukavu.ac.cd
          </a>
        </p>
        <p>
          <a
            href="https://wa.me/243854893440"
            target="_blank"
            rel="noopener noreferrer"
            className="text-zinc-200 hover:text-emerald-300"
          >
            +(243) 854 893 440 (Whatsapp)
          </a>
        </p>
      </footer>
    </div>
  );
}
