import React, { useState, useEffect } from 'react';
import { 
  Search, 
  ShoppingBag, 
  User as UserIcon, 
  PlusCircle, 
  ChevronLeft,
  Bell,
  ShieldCheck,
  Star,
  MessageSquare,
  AlertCircle,
  CheckCircle2,
  Clock,
  ArrowRight,
  Camera,
  Filter,
  LogOut,
  Menu,
  X,
  Gavel,
  Scale,
  Handshake,
  FileText,
  Image as ImageIcon,
  Send,
  Sparkles,
  Zap,
  Target,
  Rocket,
  Wand2,
  ShieldAlert,
  History,
  Bot
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  signInWithPopup, 
  GoogleAuthProvider, 
  onAuthStateChanged, 
  signOut,
  User as FirebaseUser 
} from 'firebase/auth';
import { 
  collection, 
  query, 
  where, 
  onSnapshot, 
  addDoc, 
  updateDoc, 
  doc, 
  getDoc, 
  serverTimestamp,
  orderBy,
  limit,
  setDoc,
  getDocFromServer,
  deleteDoc
} from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { auth, db, storage } from './firebase';
import { cn } from './utils';
import { OrderStatus, UserProfile, Listing, Order, Dispute, Message, SubscriptionTier, Notification, Conversation, Review } from './types';
import { format } from 'date-fns';
import { Paywall } from './components/Paywall';
import { CampusAssistant } from './components/CampusAssistant';
import * as aiService from './services/aiService';
import { MapPin, ExternalLink, Loader2 } from 'lucide-react';

// --- Utils ---
const uploadFile = async (file: File, path: string): Promise<string> => {
  const storageRef = ref(storage, path);
  await uploadBytes(storageRef, file);
  return getDownloadURL(storageRef);
};

// --- Constants ---
const CATEGORIES = ['Food', 'Fashion', 'Books', 'Essentials', 'Services', 'Others'];
const CAMPUSES = ['Main Campus', 'North Campus', 'South Campus', 'East Campus', 'West Campus', 'Medical School', 'Engineering Annex'];
const COMMISSION_RATE = 0.07;

// --- Components ---

const Button = ({ 
  className, 
  variant = 'primary', 
  size = 'md', 
  ...props 
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { 
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
}) => {
  const variants = {
    primary: 'bg-black text-white hover:bg-zinc-800',
    secondary: 'bg-zinc-100 text-black hover:bg-zinc-200',
    outline: 'border border-zinc-200 text-black hover:bg-zinc-50',
    ghost: 'text-zinc-600 hover:bg-zinc-100',
    danger: 'bg-red-500 text-white hover:bg-red-600'
  };
  const sizes = {
    sm: 'px-3 py-1.5 text-sm',
    md: 'px-4 py-2',
    lg: 'px-6 py-3 text-lg font-medium'
  };
  return (
    <button 
      className={cn(
        'inline-flex items-center justify-center rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed',
        variants[variant],
        sizes[size],
        className
      )} 
      {...props} 
    />
  );
};

const Badge = ({ children, className, variant = 'default' }: { children: React.ReactNode, className?: string, variant?: 'default' | 'success' | 'warning' | 'error' | 'info' }) => {
  const variants = {
    default: 'bg-zinc-100 text-zinc-800',
    success: 'bg-emerald-100 text-emerald-800',
    warning: 'bg-amber-100 text-amber-800',
    error: 'bg-red-100 text-red-800',
    info: 'bg-blue-100 text-blue-800'
  };
  return (
    <span className={cn('px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider', variants[variant], className)}>
      {children}
    </span>
  );
};

// --- Dispute & Chat Components ---

const OrderChatView = ({ 
  order, 
  user, 
  messages, 
  onSendMessage, 
  onBack 
}: { 
  order: Order, 
  user: FirebaseUser, 
  messages: Message[], 
  onSendMessage: (text: string) => void, 
  onBack: () => void 
}) => {
  const [text, setText] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const scrollRef = React.useRef<HTMLDivElement>(null);

  const handleGetSuggestions = async () => {
    setAiLoading(true);
    try {
      const res = await aiService.getChatSuggestions(user.uid, 'starter', order, messages);
      setSuggestions(res.suggestions);
    } catch (error) {
      console.error(error);
    } finally {
      setAiLoading(false);
    }
  };

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = () => {
    if (!text.trim()) return;
    onSendMessage(text);
    setText('');
  };

  return (
    <motion.div 
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -20 }}
      className="flex flex-col h-[calc(100vh-120px)]"
    >
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <button onClick={onBack} className="p-2 hover:bg-zinc-100 rounded-full">
            <ChevronLeft className="w-5 h-5" />
          </button>
          <h2 className="font-bold">Order Chat #{order.id.slice(-6)}</h2>
        </div>
        <button 
          onClick={handleGetSuggestions}
          disabled={aiLoading}
          className="flex items-center gap-2 px-3 py-1.5 bg-amber-50 text-amber-600 rounded-full text-[10px] font-bold uppercase tracking-wider hover:bg-amber-100 transition-colors disabled:opacity-50"
        >
          <Sparkles className="w-3 h-3" />
          {aiLoading ? 'Thinking...' : 'AI Suggestions'}
        </button>
      </div>

      <div ref={scrollRef} className="flex-1 overflow-y-auto space-y-4 p-2 no-scrollbar">
        {messages.map((m) => (
          <div 
            key={m.id} 
            className={cn(
              "flex flex-col max-w-[80%] space-y-1",
              m.senderId === user.uid ? "ml-auto items-end" : "mr-auto items-start"
            )}
          >
            <div className={cn(
              "p-3 rounded-2xl text-sm",
              m.senderId === user.uid ? "bg-black text-white rounded-tr-none" : "bg-white border border-zinc-100 rounded-tl-none"
            )}>
              {m.text}
            </div>
            <span className="text-[10px] text-zinc-400">
              {m.createdAt?.seconds ? format(new Date(m.createdAt.seconds * 1000), 'HH:mm') : 'Sending...'}
            </span>
          </div>
        ))}
      </div>

      {suggestions.length > 0 && (
        <div className="py-2 flex gap-2 overflow-x-auto no-scrollbar">
          {suggestions.map((s, i) => (
            <button 
              key={i}
              onClick={() => {
                onSendMessage(s);
                setSuggestions([]);
              }}
              className="whitespace-nowrap px-3 py-1.5 bg-zinc-100 text-zinc-600 rounded-full text-[10px] font-medium hover:bg-zinc-200 transition-colors"
            >
              {s}
            </button>
          ))}
        </div>
      )}

      <div className="pt-4 flex gap-2">
        <input 
          type="text" 
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSend()}
          placeholder="Type a message..."
          className="flex-1 px-4 py-3 bg-white border border-zinc-200 rounded-2xl focus:outline-none"
        />
        <button 
          onClick={handleSend}
          className="p-3 bg-black text-white rounded-2xl hover:bg-zinc-800"
        >
          <Send className="w-5 h-5" />
        </button>
      </div>
    </motion.div>
  );
};

const DisputeForm = ({ 
  order, 
  user,
  profile,
  onSubmit, 
  onCancel,
  onShowPaywall
}: { 
  order: Order, 
  user: FirebaseUser,
  profile: UserProfile,
  onSubmit: (data: Partial<Dispute>) => void, 
  onCancel: () => void,
  onShowPaywall: (feature: string) => void
}) => {
  const [reason, setReason] = useState<Dispute['reason']>('item_not_delivered');
  const [explanation, setExplanation] = useState('');
  const [preferredResolution, setPreferredResolution] = useState<Dispute['preferredResolution']>('refund');
  const [evidence, setEvidence] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiAssist, setAiAssist] = useState<{ interpretation: string, suggestedExplanation: string, missingEvidence: string[], advice: string } | null>(null);

  const handleAIAssist = async () => {
    if (profile.subscriptionTier === 'free') {
      onShowPaywall('Dispute Assistant');
      return;
    }
    setAiLoading(true);
    try {
      const res = await aiService.getDisputeAssistance(user.uid, profile.subscriptionTier, { explanation, reason });
      setAiAssist(res);
    } catch (error) {
      console.error(error);
    } finally {
      setAiLoading(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && user) {
      setUploading(true);
      try {
        const url = await uploadFile(file, `disputes/${order.id}/${Date.now()}_${file.name}`);
        setEvidence([...evidence, url]);
      } catch (error) {
        console.error("Upload failed", error);
      } finally {
        setUploading(false);
      }
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white p-6 rounded-3xl border border-zinc-100 space-y-6"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3 text-red-600">
          <AlertCircle className="w-6 h-6" />
          <h2 className="text-xl font-bold">Open Dispute</h2>
        </div>
        <button 
          onClick={handleAIAssist}
          disabled={aiLoading || !explanation}
          className="flex items-center gap-2 px-3 py-1.5 bg-amber-50 text-amber-600 rounded-full text-[10px] font-bold uppercase tracking-wider hover:bg-amber-100 transition-colors disabled:opacity-50"
        >
          <Sparkles className="w-3 h-3" />
          {aiLoading ? 'Analyzing...' : 'AI Assist'}
        </button>
      </div>

      {aiAssist && (
        <motion.div 
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          className="p-4 bg-amber-50 rounded-2xl border border-amber-100 space-y-3"
        >
          <div className="flex items-center gap-2 text-amber-700 font-bold text-xs uppercase tracking-wider">
            <Sparkles className="w-3 h-3" />
            Gemini Dispute Assistant
          </div>
          <div className="space-y-3">
            <div>
              <p className="text-[10px] font-bold text-amber-800 uppercase mb-1">Interpretation:</p>
              <p className="text-xs text-amber-700">{aiAssist.interpretation}</p>
            </div>
            <div>
              <p className="text-[10px] font-bold text-amber-800 uppercase mb-1">Suggested Explanation:</p>
              <p className="text-xs text-amber-700 italic">"{aiAssist.suggestedExplanation}"</p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <p className="text-[10px] font-bold text-red-800 uppercase mb-1">Missing Evidence:</p>
                <ul className="list-disc list-inside">
                  {aiAssist.missingEvidence.map((m, i) => <li key={i} className="text-[9px] text-red-700">{m}</li>)}
                </ul>
              </div>
              <div>
                <p className="text-[10px] font-bold text-emerald-800 uppercase mb-1">Advice:</p>
                <p className="text-[9px] text-emerald-700">{aiAssist.advice}</p>
              </div>
            </div>
          </div>
          <Button 
            size="sm" 
            variant="ghost" 
            className="text-amber-600 hover:bg-amber-100 w-full"
            onClick={() => {
              setExplanation(aiAssist.suggestedExplanation);
              setAiAssist(null);
            }}
          >
            Use AI Suggestion
          </Button>
        </motion.div>
      )}

      <div className="space-y-4">
        <div className="space-y-2">
          <label className="text-xs font-bold uppercase text-zinc-500">Reason</label>
          <select 
            value={reason}
            onChange={(e) => setReason(e.target.value as any)}
            className="w-full p-3 bg-zinc-50 border border-zinc-200 rounded-xl focus:outline-none"
          >
            <option value="item_not_delivered">Item not delivered</option>
            <option value="wrong_item">Wrong item received</option>
            <option value="damaged">Item is damaged</option>
            <option value="not_as_described">Not as described</option>
            <option value="poor_quality">Poor quality</option>
            <option value="incomplete">Incomplete order</option>
            <option value="unresponsive">Seller is unresponsive</option>
            <option value="other">Other</option>
          </select>
        </div>

        <div className="space-y-2">
          <label className="text-xs font-bold uppercase text-zinc-500">Explanation</label>
          <textarea 
            value={explanation}
            onChange={(e) => setExplanation(e.target.value)}
            placeholder="Describe the issue in detail..."
            className="w-full p-3 bg-zinc-50 border border-zinc-200 rounded-xl focus:outline-none min-h-[100px]"
          />
        </div>

        <div className="space-y-2">
          <label className="text-xs font-bold uppercase text-zinc-500">Preferred Resolution</label>
          <div className="grid grid-cols-2 gap-2">
            {(['refund', 'replacement', 'partial_refund', 'follow_up'] as const).map((res) => (
              <button
                key={res}
                onClick={() => setPreferredResolution(res)}
                className={cn(
                  "p-3 rounded-xl text-xs font-bold border transition-all",
                  preferredResolution === res ? "bg-black text-white border-black" : "bg-white text-zinc-600 border-zinc-200"
                )}
              >
                {res.replace('_', ' ').toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-xs font-bold uppercase text-zinc-500">Evidence (Photos)</label>
          <div className="flex gap-2 overflow-x-auto pb-2">
            {evidence.map((img, i) => (
              <div key={i} className="w-20 h-20 rounded-xl overflow-hidden border border-zinc-200 shrink-0 relative">
                <img src={img} className="w-full h-full object-cover" alt="Evidence" />
                <button 
                  onClick={() => setEvidence(evidence.filter((_, idx) => idx !== i))}
                  className="absolute top-1 right-1 p-1 bg-black/50 text-white rounded-full"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}
            <label className="w-20 h-20 rounded-xl border-2 border-dashed border-zinc-200 flex flex-col items-center justify-center text-zinc-400 cursor-pointer hover:bg-zinc-50">
              {uploading ? (
                <div className="w-4 h-4 border-2 border-zinc-400 border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  <ImageIcon className="w-6 h-6" />
                  <span className="text-[10px] font-bold mt-1">Add</span>
                </>
              )}
              <input type="file" accept="image/*" className="hidden" onChange={handleFileChange} disabled={uploading} />
            </label>
          </div>
        </div>
      </div>

      <div className="flex gap-3 pt-4">
        <Button variant="outline" className="flex-1" onClick={onCancel}>Cancel</Button>
        <Button 
          variant="danger" 
          className="flex-1" 
          onClick={() => onSubmit({ reason, explanation, preferredResolution, evidence })}
          disabled={!explanation || evidence.length === 0}
        >
          Submit Dispute
        </Button>
      </div>
    </motion.div>
  );
};

const AdminDisputeReview = ({ 
  dispute, 
  order, 
  messages,
  user,
  profile,
  onResolve,
  onShowPaywall,
  onViewChat
}: { 
  dispute: Dispute, 
  order: Order, 
  messages: Message[],
  user: FirebaseUser,
  profile: UserProfile,
  onResolve: (res: Dispute['adminResolution'], notes: string, partial?: number) => void,
  onShowPaywall: (feature: string) => void,
  onViewChat: () => void
}) => {
  const [resolution, setResolution] = useState<Dispute['adminResolution']>('full_refund');
  const [notes, setNotes] = useState('');
  const [partialAmount, setPartialAmount] = useState<number>(0);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiSummary, setAiSummary] = useState<{ buyerSummary: string, sellerSummary: string, disagreementPoints: string[], nextStep: string, timeline: string[] } | null>(null);
  const [riskAnalysis, setRiskAnalysis] = useState<{ riskScore: number, riskSignals: string[], recommendation: string, fraudIndicators: string[] } | null>(null);

  const handleAISummary = async () => {
    if (profile.subscriptionTier === 'free') {
      onShowPaywall('Dispute Summary');
      return;
    }
    setAiLoading(true);
    try {
      const res = await aiService.getDisputeSummary(user.uid, profile.subscriptionTier, dispute, messages);
      setAiSummary(res);
    } catch (error) {
      console.error(error);
    } finally {
      setAiLoading(false);
    }
  };

  const handleRiskAnalysis = async () => {
    if (profile.subscriptionTier !== 'power') {
      onShowPaywall('Risk Analysis');
      return;
    }
    setAiLoading(true);
    try {
      const res = await aiService.getRiskAnalysis(user.uid, profile.subscriptionTier, { dispute, messages });
      setRiskAnalysis(res);
    } catch (error) {
      console.error(error);
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="p-6 bg-white border border-zinc-100 rounded-3xl space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Gavel className="w-6 h-6 text-red-600" />
            <h2 className="text-xl font-bold">Review Dispute</h2>
          </div>
          <div className="flex items-center gap-2">
            <button 
              onClick={handleAISummary}
              disabled={aiLoading}
              className="flex items-center gap-2 px-3 py-1.5 bg-amber-50 text-amber-600 rounded-full text-[10px] font-bold uppercase tracking-wider hover:bg-amber-100 transition-colors disabled:opacity-50"
            >
              <Sparkles className="w-3 h-3" />
              {aiLoading ? 'Analyzing...' : 'AI Summary'}
            </button>
            <button 
              onClick={handleRiskAnalysis}
              disabled={aiLoading}
              className="flex items-center gap-2 px-3 py-1.5 bg-red-50 text-red-600 rounded-full text-[10px] font-bold uppercase tracking-wider hover:bg-red-100 transition-colors disabled:opacity-50"
            >
              <ShieldAlert className="w-3 h-3" />
              {aiLoading ? 'Scanning...' : 'Risk Analysis'}
            </button>
            <Badge variant="error">OPEN</Badge>
          </div>
        </div>

        {riskAnalysis && (
          <motion.div 
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            className="p-4 bg-red-50 rounded-2xl border border-red-100 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-red-700 font-bold text-xs uppercase tracking-wider">
                <ShieldAlert className="w-3 h-3" />
                Gemini Risk Analysis
              </div>
              <div className={cn(
                "px-2 py-1 rounded-lg text-xs font-bold",
                riskAnalysis.riskScore > 70 ? "bg-red-600 text-white" : 
                riskAnalysis.riskScore > 40 ? "bg-amber-500 text-white" : "bg-emerald-500 text-white"
              )}>
                Risk Score: {riskAnalysis.riskScore}/100
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-[10px] font-bold text-red-800 uppercase mb-1">Risk Signals:</p>
                <ul className="list-disc list-inside">
                  {riskAnalysis.riskSignals.map((s, i) => <li key={i} className="text-[10px] text-red-700">{s}</li>)}
                </ul>
              </div>
              <div>
                <p className="text-[10px] font-bold text-red-800 uppercase mb-1">Fraud Indicators:</p>
                <ul className="list-disc list-inside">
                  {riskAnalysis.fraudIndicators.map((f, i) => <li key={i} className="text-[10px] text-red-700">{f}</li>)}
                </ul>
              </div>
            </div>

            <div className="p-2 bg-white/50 rounded-xl">
              <p className="text-[10px] font-bold text-red-800 uppercase mb-1">AI Recommendation:</p>
              <p className="text-[10px] text-red-900 font-medium">{riskAnalysis.recommendation}</p>
            </div>
          </motion.div>
        )}

        {aiSummary && (
          <motion.div 
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            className="p-4 bg-amber-50 rounded-2xl border border-amber-100 space-y-4"
          >
            <div className="flex items-center gap-2 text-amber-700 font-bold text-xs uppercase tracking-wider">
              <Sparkles className="w-3 h-3" />
              Gemini Dispute Summary
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-[10px] font-bold text-amber-800 uppercase mb-1">Buyer Side:</p>
                <p className="text-[10px] text-amber-700">{aiSummary.buyerSummary}</p>
              </div>
              <div>
                <p className="text-[10px] font-bold text-amber-800 uppercase mb-1">Seller Side:</p>
                <p className="text-[10px] text-amber-700">{aiSummary.sellerSummary}</p>
              </div>
            </div>
            <div>
              <p className="text-[10px] font-bold text-amber-800 uppercase mb-1">Key Disagreements:</p>
              <ul className="list-disc list-inside">
                {aiSummary.disagreementPoints.map((p, i) => <li key={i} className="text-[10px] text-amber-700">{p}</li>)}
              </ul>
            </div>
            <div className="p-2 bg-white/50 rounded-xl">
              <p className="text-[10px] font-bold text-amber-800 uppercase mb-1">Recommended Next Step:</p>
              <p className="text-[10px] text-amber-900 font-medium">{aiSummary.nextStep}</p>
            </div>
            {aiSummary.timeline && aiSummary.timeline.length > 0 && (
              <div>
                <p className="text-[10px] font-bold text-amber-800 uppercase mb-1">Event Timeline:</p>
                <div className="space-y-1">
                  {aiSummary.timeline.map((t, i) => <p key={i} className="text-[9px] text-amber-600 flex gap-2"><Clock className="w-2 h-2 mt-0.5" /> {t}</p>)}
                </div>
              </div>
            )}
          </motion.div>
        )}

        <div className="grid grid-cols-2 gap-4">
          <div className="p-4 bg-zinc-50 rounded-2xl">
            <h4 className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider mb-2">Buyer Claim</h4>
            <p className="text-sm font-bold">{dispute.reason.replace('_', ' ')}</p>
            <p className="text-xs text-zinc-600 mt-1">{dispute.explanation}</p>
            <div className="flex gap-1 mt-3">
              {dispute.evidence.map((img, i) => (
                <img key={i} src={img} className="w-10 h-10 rounded-lg object-cover border border-zinc-200" alt="Evidence" />
              ))}
            </div>
          </div>
          <div className="p-4 bg-zinc-50 rounded-2xl">
            <h4 className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider mb-2">Seller Response</h4>
            {dispute.sellerResponse ? (
              <>
                <p className="text-xs text-zinc-600">{dispute.sellerResponse}</p>
                <div className="flex gap-1 mt-3">
                  {dispute.sellerEvidence?.map((img, i) => (
                    <img key={i} src={img} className="w-10 h-10 rounded-lg object-cover border border-zinc-200" alt="Evidence" />
                  ))}
                </div>
              </>
            ) : (
              <p className="text-xs text-zinc-400 italic">No response yet</p>
            )}
          </div>
        </div>

        <Button 
          variant="outline" 
          className="w-full gap-2" 
          onClick={onViewChat}
        >
          <MessageSquare className="w-5 h-5" /> 
          View Chat History
        </Button>

        <div className="space-y-4 pt-4 border-t border-zinc-50">
          <h3 className="font-bold">Final Resolution</h3>
          
          <div className="grid grid-cols-2 gap-2">
            {(['full_refund', 'partial_refund', 'release_payment', 'seller_follow_up', 'cancel_order'] as const).map((res) => (
              <button
                key={res}
                onClick={() => setResolution(res)}
                className={cn(
                  "p-3 rounded-xl text-[10px] font-bold border transition-all text-left",
                  resolution === res ? "bg-black text-white border-black" : "bg-white text-zinc-600 border-zinc-200"
                )}
              >
                {res.replace('_', ' ').toUpperCase()}
              </button>
            ))}
          </div>

          {resolution === 'partial_refund' && (
            <div className="space-y-2">
              <label className="text-xs font-bold text-zinc-500">Partial Refund Amount (₦)</label>
              <input 
                type="number" 
                value={partialAmount}
                onChange={(e) => setPartialAmount(Number(e.target.value))}
                className="w-full p-3 bg-zinc-50 border border-zinc-200 rounded-xl focus:outline-none"
              />
            </div>
          )}

          <div className="space-y-2">
            <label className="text-xs font-bold text-zinc-500">Admin Notes (Visible to both parties)</label>
            <textarea 
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Explain the reason for this decision..."
              className="w-full p-3 bg-zinc-50 border border-zinc-200 rounded-xl focus:outline-none min-h-[80px]"
            />
          </div>

          <Button 
            className="w-full py-4 text-lg" 
            disabled={!notes}
            onClick={() => onResolve(resolution, notes, partialAmount)}
          >
            Execute Resolution
          </Button>
        </div>
      </div>
    </div>
  );
};

const SellerDisputeResponse = ({ 
  dispute, 
  user,
  profile,
  onRespond,
  onShowPaywall
}: { 
  dispute: Dispute, 
  user: FirebaseUser,
  profile: UserProfile,
  onRespond: (data: Partial<Dispute>) => void,
  onShowPaywall: (feature: string) => void
}) => {
  const [response, setResponse] = useState('');
  const [evidence, setEvidence] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiDraft, setAiDraft] = useState<{ interpretation: string, draftResponse: string, weakPoints: string[], fairOptions: string[] } | null>(null);

  const handleAIDraft = async () => {
    if (profile.subscriptionTier === 'free') {
      onShowPaywall('Seller Response Assistant');
      return;
    }
    setAiLoading(true);
    try {
      const res = await aiService.getSellerResponseAssistance(user.uid, profile.subscriptionTier, dispute);
      setAiDraft(res);
    } catch (error) {
      console.error(error);
    } finally {
      setAiLoading(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && user) {
      setUploading(true);
      try {
        const url = await uploadFile(file, `disputes/${dispute.orderId}/${Date.now()}_${file.name}`);
        setEvidence([...evidence, url]);
      } catch (error) {
        console.error("Upload failed", error);
      } finally {
        setUploading(false);
      }
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white p-6 rounded-3xl border border-zinc-100 space-y-6"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3 text-amber-600">
          <Scale className="w-6 h-6" />
          <h2 className="text-xl font-bold">Respond to Dispute</h2>
        </div>
        <button 
          onClick={handleAIDraft}
          disabled={aiLoading}
          className="flex items-center gap-2 px-3 py-1.5 bg-amber-50 text-amber-600 rounded-full text-[10px] font-bold uppercase tracking-wider hover:bg-amber-100 transition-colors disabled:opacity-50"
        >
          <Sparkles className="w-3 h-3" />
          {aiLoading ? 'Drafting...' : 'AI Draft Response'}
        </button>
      </div>

      {aiDraft && (
        <motion.div 
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          className="p-4 bg-amber-50 rounded-2xl border border-amber-100 space-y-3"
        >
          <div className="flex items-center gap-2 text-amber-700 font-bold text-xs uppercase tracking-wider">
            <Sparkles className="w-3 h-3" />
            Gemini Seller Assistant
          </div>
          <div className="space-y-3">
            <div>
              <p className="text-[10px] font-bold text-amber-800 uppercase mb-1">Interpretation:</p>
              <p className="text-xs text-amber-700">{aiDraft.interpretation}</p>
            </div>
            <div>
              <p className="text-[10px] font-bold text-amber-800 uppercase mb-1">Drafted Response:</p>
              <p className="text-xs text-amber-700 italic">"{aiDraft.draftResponse}"</p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <p className="text-[10px] font-bold text-red-800 uppercase mb-1">Potential Weak Points:</p>
                <ul className="list-disc list-inside">
                  {aiDraft.weakPoints.map((w, i) => <li key={i} className="text-[9px] text-red-700">{w}</li>)}
                </ul>
              </div>
              <div>
                <p className="text-[10px] font-bold text-emerald-800 uppercase mb-1">Fair Options:</p>
                <ul className="list-disc list-inside">
                  {aiDraft.fairOptions.map((o, i) => <li key={i} className="text-[9px] text-emerald-700">{o}</li>)}
                </ul>
              </div>
            </div>
          </div>
          <Button 
            size="sm" 
            variant="ghost" 
            className="text-amber-600 hover:bg-amber-100 w-full"
            onClick={() => {
              setResponse(aiDraft.draftResponse);
              setAiDraft(null);
            }}
          >
            Use AI Draft
          </Button>
        </motion.div>
      )}

      <div className="p-4 bg-red-50 rounded-2xl">
        <h4 className="text-[10px] font-bold text-red-400 uppercase tracking-wider mb-1">Buyer's Claim</h4>
        <p className="text-sm font-bold text-red-900">{dispute.reason.replace('_', ' ')}</p>
        <p className="text-xs text-red-700 mt-1">{dispute.explanation}</p>
      </div>

      <div className="space-y-4">
        <div className="space-y-2">
          <label className="text-xs font-bold uppercase text-zinc-500">Your Response</label>
          <textarea 
            value={response}
            onChange={(e) => setResponse(e.target.value)}
            placeholder="Provide your side of the story..."
            className="w-full p-3 bg-zinc-50 border border-zinc-200 rounded-xl focus:outline-none min-h-[100px]"
          />
        </div>

        <div className="space-y-2">
          <label className="text-xs font-bold uppercase text-zinc-500">Evidence (Photos)</label>
          <div className="flex gap-2 overflow-x-auto pb-2">
            {evidence.map((img, i) => (
              <div key={i} className="w-20 h-20 rounded-xl overflow-hidden border border-zinc-200 shrink-0 relative">
                <img src={img} className="w-full h-full object-cover" alt="Evidence" />
                <button 
                  onClick={() => setEvidence(evidence.filter((_, idx) => idx !== i))}
                  className="absolute top-1 right-1 p-1 bg-black/50 text-white rounded-full"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}
            <label className="w-20 h-20 rounded-xl border-2 border-dashed border-zinc-200 flex flex-col items-center justify-center text-zinc-400 cursor-pointer hover:bg-zinc-50">
              {uploading ? (
                <div className="w-4 h-4 border-2 border-zinc-400 border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  <ImageIcon className="w-6 h-6" />
                  <span className="text-[10px] font-bold mt-1">Add</span>
                </>
              )}
              <input type="file" accept="image/*" className="hidden" onChange={handleFileChange} disabled={uploading} />
            </label>
          </div>
        </div>
      </div>

      <Button 
        className="w-full py-4" 
        onClick={() => onRespond({ sellerResponse: response, sellerEvidence: evidence })}
        disabled={!response}
      >
        Submit Response
      </Button>
    </motion.div>
  );
};

const NotificationCenter = ({ 
  notifications, 
  onClose,
  onMarkAsRead
}: { 
  notifications: Notification[], 
  onClose: () => void,
  onMarkAsRead: (id: string) => void
}) => {
  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 10 }}
      className="absolute top-16 right-4 w-80 bg-white rounded-3xl border border-zinc-100 shadow-2xl z-50 overflow-hidden"
    >
      <div className="p-4 border-b border-zinc-50 flex items-center justify-between">
        <h3 className="font-bold">Notifications</h3>
        <button onClick={onClose} className="p-1 hover:bg-zinc-100 rounded-full">
          <X className="w-4 h-4 text-zinc-400" />
        </button>
      </div>
      <div className="max-h-96 overflow-y-auto">
        {notifications.length === 0 ? (
          <div className="p-8 text-center text-zinc-400">
            <Bell className="w-8 h-8 mx-auto mb-2 opacity-20" />
            <p className="text-xs font-medium">No notifications yet</p>
          </div>
        ) : (
          notifications.map(n => (
            <div 
              key={n.id} 
              onClick={() => onMarkAsRead(n.id)}
              className={cn(
                "p-4 border-b border-zinc-50 hover:bg-zinc-50 transition-colors cursor-pointer relative",
                !n.read && "bg-blue-50/30"
              )}
            >
              {!n.read && <div className="absolute left-2 top-1/2 -translate-y-1/2 w-1.5 h-1.5 bg-blue-500 rounded-full" />}
              <div className="flex gap-3">
                <div className={cn(
                  "w-8 h-8 rounded-full flex items-center justify-center shrink-0",
                  n.type === 'order' ? "bg-emerald-100 text-emerald-600" :
                  n.type === 'dispute' ? "bg-red-100 text-red-600" :
                  n.type === 'chat' ? "bg-blue-100 text-blue-600" : "bg-zinc-100 text-zinc-600"
                )}>
                  {n.type === 'order' ? <ShoppingBag className="w-4 h-4" /> :
                   n.type === 'dispute' ? <AlertCircle className="w-4 h-4" /> :
                   n.type === 'chat' ? <MessageSquare className="w-4 h-4" /> : <Bell className="w-4 h-4" />}
                </div>
                <div>
                  <h4 className="text-xs font-bold text-zinc-900">{n.title}</h4>
                  <p className="text-[10px] text-zinc-500 mt-0.5">{n.message}</p>
                  <p className="text-[9px] text-zinc-400 mt-1">
                    {n.createdAt?.seconds ? format(new Date(n.createdAt.seconds * 1000), 'MMM d, h:mm a') : 'Just now'}
                  </p>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </motion.div>
  );
};

const ChatView = ({ 
  conversation, 
  user, 
  onBack 
}: { 
  conversation: Conversation, 
  user: FirebaseUser, 
  onBack: () => void 
}) => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');

  useEffect(() => {
    const q = query(
      collection(db, 'conversations', conversation.id, 'messages'),
      orderBy('createdAt', 'asc')
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const m = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Message));
      setMessages(m);
    });
    return unsubscribe;
  }, [conversation.id]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim()) return;

    const msg = {
      senderId: user.uid,
      text: newMessage,
      createdAt: serverTimestamp(),
      conversationId: conversation.id
    };

    await addDoc(collection(db, 'conversations', conversation.id, 'messages'), msg);
    await updateDoc(doc(db, 'conversations', conversation.id), {
      lastMessage: newMessage,
      updatedAt: serverTimestamp()
    });
    setNewMessage('');
  };

  return (
    <div className="flex flex-col h-[calc(100vh-120px)] bg-white rounded-3xl border border-zinc-100 overflow-hidden">
      <div className="p-4 border-b border-zinc-50 flex items-center gap-3">
        <button onClick={onBack} className="p-2 hover:bg-zinc-100 rounded-full">
          <ChevronLeft className="w-5 h-5" />
        </button>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-zinc-100 rounded-full flex items-center justify-center">
            <UserIcon className="w-6 h-6 text-zinc-400" />
          </div>
          <div>
            <h3 className="font-bold text-sm">Chat</h3>
            <p className="text-[10px] text-zinc-500">Active now</p>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((msg) => (
          <div 
            key={msg.id} 
            className={cn(
              "flex flex-col max-w-[80%]",
              msg.senderId === user.uid ? "ml-auto items-end" : "mr-auto items-start"
            )}
          >
            <div className={cn(
              "p-3 rounded-2xl text-sm",
              msg.senderId === user.uid ? "bg-black text-white rounded-tr-none" : "bg-zinc-100 text-zinc-900 rounded-tl-none"
            )}>
              {msg.text}
            </div>
            <span className="text-[9px] text-zinc-400 mt-1">
              {msg.createdAt?.seconds ? format(new Date(msg.createdAt.seconds * 1000), 'h:mm a') : 'Just now'}
            </span>
          </div>
        ))}
      </div>

      <form onSubmit={handleSendMessage} className="p-4 border-t border-zinc-50 flex gap-2">
        <input 
          value={newMessage}
          onChange={(e) => setNewMessage(e.target.value)}
          placeholder="Type a message..."
          className="flex-1 p-3 bg-zinc-50 border border-zinc-200 rounded-xl focus:outline-none text-sm"
        />
        <Button type="submit" size="sm" className="rounded-xl">
          <Send className="w-4 h-4" />
        </Button>
      </form>
    </div>
  );
};

const ReviewModal = ({ 
  order, 
  onClose,
  onSubmit 
}: { 
  order: Order, 
  onClose: () => void,
  onSubmit: (rating: number, comment: string) => void 
}) => {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <motion.div 
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="bg-white w-full max-w-md rounded-3xl p-6 space-y-6"
      >
        <div className="text-center space-y-2">
          <div className="w-16 h-16 bg-amber-50 rounded-full flex items-center justify-center mx-auto">
            <Star className="w-8 h-8 text-amber-500 fill-amber-500" />
          </div>
          <h2 className="text-xl font-bold">Rate your experience</h2>
          <p className="text-sm text-zinc-500">How was your transaction for Order #{order.id.slice(-6)}?</p>
        </div>

        <div className="flex justify-center gap-2">
          {[1, 2, 3, 4, 5].map((s) => (
            <button 
              key={s} 
              onClick={() => setRating(s)}
              className="p-1 transition-transform hover:scale-110"
            >
              <Star className={cn("w-8 h-8", s <= rating ? "text-amber-500 fill-amber-500" : "text-zinc-200")} />
            </button>
          ))}
        </div>

        <div className="space-y-2">
          <label className="text-xs font-bold uppercase text-zinc-500">Your Review</label>
          <textarea 
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="What did you like or dislike? (Optional)"
            className="w-full p-3 bg-zinc-50 border border-zinc-200 rounded-xl focus:outline-none min-h-[100px] text-sm"
          />
        </div>

        <div className="flex gap-3">
          <Button variant="outline" className="flex-1" onClick={onClose}>Skip</Button>
          <Button className="flex-1" onClick={() => onSubmit(rating, comment)}>Submit Review</Button>
        </div>
      </motion.div>
    </div>
  );
};

const MutualResolution = ({ 
  order, 
  dispute, 
  user, 
  onPropose, 
  onAccept 
}: { 
  order: Order, 
  dispute: Dispute, 
  user: FirebaseUser, 
  onPropose: (amount: number, message: string) => void, 
  onAccept: () => void 
}) => {
  const [amount, setAmount] = useState(0);
  const [message, setMessage] = useState('');
  const isSeller = user.uid === order.sellerId;
  const isBuyer = user.uid === order.buyerId;

  return (
    <div className="p-4 bg-zinc-50 rounded-2xl border border-zinc-100 space-y-4">
      <div className="flex items-center gap-2 text-zinc-900 font-bold text-xs uppercase tracking-wider">
        <Handshake className="w-4 h-4" />
        Mutual Resolution Phase
      </div>
      
      {order.status === 'MUTUAL_RESOLUTION_OFFERED' ? (
        <div className="space-y-4">
          <div className="p-3 bg-white rounded-xl border border-zinc-200">
            <p className="text-xs font-bold text-zinc-500 uppercase mb-1">Proposed Resolution:</p>
            <p className="text-sm font-bold">Partial Refund: ₦{dispute.partialRefundAmount?.toLocaleString()}</p>
            <p className="text-xs text-zinc-600 mt-1 italic">"{dispute.sellerResponse}"</p>
          </div>
          
          {isBuyer && (
            <div className="flex gap-2">
              <Button className="flex-1" onClick={onAccept}>Accept & Resolve</Button>
              <Button variant="outline" className="flex-1" onClick={() => {}}>Decline (Escalate)</Button>
            </div>
          )}
          {isSeller && (
            <p className="text-xs text-zinc-400 italic text-center">Waiting for buyer to respond...</p>
          )}
        </div>
      ) : (
        isSeller && (
          <div className="space-y-4">
            <p className="text-xs text-zinc-500">You can resolve this dispute quickly by offering a partial refund to the buyer.</p>
            <div className="space-y-2">
              <label className="text-[10px] font-bold text-zinc-400 uppercase">Refund Amount (₦)</label>
              <input 
                type="number" 
                value={amount}
                onChange={(e) => setAmount(Number(e.target.value))}
                className="w-full p-2 bg-white border border-zinc-200 rounded-lg text-sm"
              />
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-bold text-zinc-400 uppercase">Message to Buyer</label>
              <textarea 
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="e.g. I'm sorry for the issue, here is a partial refund for the damage."
                className="w-full p-2 bg-white border border-zinc-200 rounded-lg text-sm min-h-[60px]"
              />
            </div>
            <Button 
              className="w-full" 
              size="sm" 
              disabled={amount <= 0 || !message}
              onClick={() => onPropose(amount, message)}
            >
              Propose Resolution
            </Button>
          </div>
        )
      )}
    </div>
  );
};

// --- Main App ---

export default function App() {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [view, setView] = useState<'home' | 'listing' | 'orders' | 'profile' | 'create' | 'admin' | 'dispute' | 'checkout' | 'payout_settings' | 'order_chat' | 'conversation_chat'>('home');
  const [selectedListing, setSelectedListing] = useState<Listing | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<'card' | 'bank_transfer'>('card');
  const [listings, setListings] = useState<Listing[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [disputes, setDisputes] = useState<Dispute[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  const [isPaywallOpen, setIsPaywallOpen] = useState(false);
  const [paywallFeature, setPaywallFeature] = useState<string>('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiSuggestions, setAiSuggestions] = useState<string[]>([]);
  const [listingEnhancement, setListingEnhancement] = useState<{ enhancedTitle: string, enhancedDescription: string, qualityFeedback: string, tags: string[] } | null>(null);
  const [riskAnalysis, setRiskAnalysis] = useState<{ riskScore: number, riskSignals: string[], recommendation: string, fraudIndicators: string[] } | null>(null);
  
  const [listingImages, setListingImages] = useState<string[]>([]);
  const [uploadingListingImage, setUploadingListingImage] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversation, setActiveConversation] = useState<Conversation | null>(null);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);
  const [safePickupLocations, setSafePickupLocations] = useState<{ text: string, links: string[] } | null>(null);
  const [loadingPickup, setLoadingPickup] = useState(false);
  const [analyzingImage, setAnalyzingImage] = useState(false);

  // Auth Listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        const docRef = doc(db, 'users', u.uid);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          const data = docSnap.data() as UserProfile;
          if (u.email === 'adedapoadeosun2019@gmail.com' && data.role !== 'admin') {
            await updateDoc(docRef, { role: 'admin' });
            data.role = 'admin';
          }
          // Ensure subscription fields exist
          if (!data.subscriptionTier) {
            await updateDoc(docRef, { 
              subscriptionTier: 'free', 
              subscriptionStatus: 'none' 
            });
            data.subscriptionTier = 'free';
            data.subscriptionStatus = 'none';
          }
          setProfile(data);
        } else {
          const newProfile: UserProfile = {
            uid: u.uid,
            displayName: u.displayName || 'Anonymous',
            email: u.email || '',
            photoURL: u.photoURL || '',
            campus: 'Main Campus',
            isVerified: false,
            rating: 0,
            completedTransactions: 0,
            role: u.email === 'adedapoadeosun2019@gmail.com' ? 'admin' : 'user',
            subscriptionTier: 'free',
            subscriptionStatus: 'none'
          };
          await setDoc(docRef, newProfile);
          setProfile(newProfile);
        }
      } else {
        setProfile(null);
      }
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  const handleUpgrade = async (tier: SubscriptionTier) => {
    if (!user) return;
    try {
      const docRef = doc(db, 'users', user.uid);
      await updateDoc(docRef, {
        subscriptionTier: tier,
        subscriptionStatus: 'active',
        subscriptionPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
      });
      setProfile(prev => prev ? { 
        ...prev, 
        subscriptionTier: tier, 
        subscriptionStatus: 'active' 
      } : null);
      setIsPaywallOpen(false);
    } catch (error) {
      console.error("Upgrade failed:", error);
    }
  };

  const checkAccess = (requiredTier: SubscriptionTier, featureName: string) => {
    const tiers: SubscriptionTier[] = ['free', 'starter', 'growth', 'power'];
    const currentIdx = tiers.indexOf(profile?.subscriptionTier || 'free');
    const requiredIdx = tiers.indexOf(requiredTier);
    
    if (currentIdx < requiredIdx) {
      setPaywallFeature(featureName);
      setIsPaywallOpen(true);
      return false;
    }
    return true;
  };

  // Admin Redirect
  useEffect(() => {
    if (profile?.role === 'admin' && view === 'home') {
      setView('admin');
    }
  }, [profile, view]);

  // Listings Listener
  useEffect(() => {
    const q = query(collection(db, 'listings'), where('status', '==', 'active'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const l = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Listing));
      setListings(l);
    });
    return unsubscribe;
  }, []);

  // Orders Listener
  useEffect(() => {
    if (!user) return;
    const q = query(
      collection(db, 'orders'), 
      where('buyerId', '==', user.uid),
      orderBy('createdAt', 'desc')
    );
    const q2 = query(
      collection(db, 'orders'), 
      where('sellerId', '==', user.uid),
      orderBy('createdAt', 'desc')
    );

    const unsub1 = onSnapshot(q, (snapshot) => {
      const o = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Order));
      setOrders(prev => {
        const otherOrders = prev.filter(order => order.sellerId === user.uid);
        return [...o, ...otherOrders].sort((a, b) => b.createdAt?.seconds - a.createdAt?.seconds);
      });
    });

    const unsub2 = onSnapshot(q2, (snapshot) => {
      const o = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Order));
      setOrders(prev => {
        const otherOrders = prev.filter(order => order.buyerId === user.uid);
        return [...o, ...otherOrders].sort((a, b) => b.createdAt?.seconds - a.createdAt?.seconds);
      });
    });

    return () => { unsub1(); unsub2(); };
  }, [user]);

  // Admin Orders Listener
  useEffect(() => {
    if (!profile || profile.role !== 'admin') return;
    const q = query(collection(db, 'orders'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const o = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Order));
      setOrders(o);
    });
    return unsubscribe;
  }, [profile]);

  // Disputes Listener
  useEffect(() => {
    const q = query(collection(db, 'disputes'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const d = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Dispute));
      setDisputes(d);
    });
    return unsubscribe;
  }, []);

  // Notifications Listener
  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, 'notifications'), where('userId', '==', user.uid), orderBy('createdAt', 'desc'), limit(20));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const n = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Notification));
      setNotifications(n);
    });
    return unsubscribe;
  }, [user]);

  // Conversations Listener
  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, 'conversations'), where('participants', 'array-contains', user.uid), orderBy('updatedAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const c = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Conversation));
      setConversations(c);
    });
    return unsubscribe;
  }, [user]);

  // Messages Listener
  useEffect(() => {
    if (!selectedOrder) return;
    const q = query(collection(db, 'messages'), where('orderId', '==', selectedOrder.id), orderBy('createdAt', 'asc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const m = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Message));
      setMessages(m);
    });
    return unsubscribe;
  }, [selectedOrder]);

  const handleLogin = async () => {
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
    } catch (error) {
      console.error('Login failed', error);
    }
  };

  const handleEnhanceListing = async (title: string, description: string, category: string) => {
    if (!profile || !user) return;
    if (profile.subscriptionTier === 'free' || profile.subscriptionTier === 'starter') {
      setPaywallFeature('Listing Enhancement');
      setIsPaywallOpen(true);
      return;
    }
    setAiLoading(true);
    try {
      const res = await aiService.getListingEnhancement(user.uid, profile.subscriptionTier, { title, description, category });
      setListingEnhancement(res);
    } catch (error) {
      console.error(error);
    } finally {
      setAiLoading(false);
    }
  };

  const handleAnalyzeImage = async (base64Image: string) => {
    if (!profile || !user) return;
    if (profile.subscriptionTier === 'free' || profile.subscriptionTier === 'starter') {
      setPaywallFeature('Image Analysis');
      setIsPaywallOpen(true);
      return;
    }
    setAnalyzingImage(true);
    try {
      const res = await aiService.analyzeImageForListing(user.uid, profile.subscriptionTier, base64Image);
      // Fill the form
      (document.getElementsByName('title')[0] as HTMLInputElement).value = res.title;
      (document.getElementsByName('description')[0] as HTMLTextAreaElement).value = res.description;
      (document.getElementsByName('category')[0] as HTMLSelectElement).value = res.category;
      (document.getElementsByName('price')[0] as HTMLInputElement).value = res.suggestedPrice.toString();
    } catch (error) {
      console.error(error);
    } finally {
      setAnalyzingImage(false);
    }
  };

  const handleGetSafePickupLocations = async () => {
    if (!profile || !user) return;
    setLoadingPickup(true);
    try {
      const res = await aiService.getSafePickupLocations(user.uid, profile.subscriptionTier, profile.campus);
      setSafePickupLocations(res);
    } catch (error) {
      console.error(error);
    } finally {
      setLoadingPickup(false);
    }
  };

  const handleRiskAnalysis = async (dispute: Dispute) => {
    if (!profile || !user) return;
    if (profile.subscriptionTier !== 'power') {
      setPaywallFeature('Risk Analysis');
      setIsPaywallOpen(true);
      return;
    }
    setAiLoading(true);
    try {
      const res = await aiService.getRiskAnalysis(user.uid, profile.subscriptionTier, dispute);
      setRiskAnalysis(res);
    } catch (error) {
      console.error(error);
    } finally {
      setAiLoading(false);
    }
  };

  const createOrder = async (listing: Listing, method: 'card' | 'bank_transfer') => {
    if (!user) return handleLogin();
    const newOrder = {
      buyerId: user.uid,
      sellerId: listing.sellerId,
      listingId: listing.id,
      amount: listing.price,
      commission: listing.price * COMMISSION_RATE,
      status: 'PAYMENT_HELD' as OrderStatus,
      paymentMethod: method,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    const docRef = await addDoc(collection(db, 'orders'), newOrder);
    
    // Notify Seller
    await addDoc(collection(db, 'notifications'), {
      userId: listing.sellerId,
      title: 'New Order!',
      message: `Someone just bought your ${listing.title}.`,
      type: 'order',
      read: false,
      createdAt: serverTimestamp(),
      orderId: docRef.id
    });

    setView('orders');
  };

  const updateOrderStatus = async (orderId: string, status: OrderStatus) => {
    await updateDoc(doc(db, 'orders', orderId), {
      status,
      updatedAt: serverTimestamp()
    });

    const order = orders.find(o => o.id === orderId);
    if (order) {
      const targetId = status === 'DELIVERED' ? order.buyerId : order.sellerId;
      await addDoc(collection(db, 'notifications'), {
        userId: targetId,
        title: 'Order Update',
        message: `Your order #${orderId.slice(-6)} is now ${status.replace('_', ' ')}.`,
        type: 'order',
        read: false,
        createdAt: serverTimestamp(),
        orderId
      });
    }
  };

  const updateOrderEstimatedDelivery = async (orderId: string, date: Date) => {
    await updateDoc(doc(db, 'orders', orderId), {
      estimatedDelivery: date,
      updatedAt: serverTimestamp()
    });

    const order = orders.find(o => o.id === orderId);
    if (order) {
      await addDoc(collection(db, 'notifications'), {
        userId: order.buyerId,
        title: 'Delivery Update',
        message: `The seller has set an estimated delivery date for order #${orderId.slice(-6)}.`,
        type: 'order',
        read: false,
        createdAt: serverTimestamp(),
        orderId
      });
    }
  };

  const openDispute = async (orderId: string, data: Partial<Dispute>) => {
    if (!user) return;
    const order = orders.find(o => o.id === orderId);
    if (!order) return;

    const newDispute = {
      orderId,
      buyerId: order.buyerId,
      sellerId: order.sellerId,
      status: 'open',
      createdAt: serverTimestamp(),
      ...data
    };

    await addDoc(collection(db, 'disputes'), newDispute);
    await updateOrderStatus(orderId, 'ISSUE_REPORTED');
  };

  const respondToDispute = async (disputeId: string, data: Partial<Dispute>) => {
    await updateDoc(doc(db, 'disputes', disputeId), {
      ...data,
      status: 'seller_responded'
    });
    const dispute = disputes.find(d => d.id === disputeId);
    if (dispute) {
      await updateOrderStatus(dispute.orderId, 'SELLER_RESPONDED');
    }
  };

  const resolveDispute = async (disputeId: string, resolution: Dispute['adminResolution'], notes: string, partialAmount?: number) => {
    const dispute = disputes.find(d => d.id === disputeId);
    if (!dispute) return;

    let orderStatus: OrderStatus = 'RELEASED';
    if (resolution === 'full_refund') orderStatus = 'REFUNDED';
    if (resolution === 'partial_refund') orderStatus = 'RELEASED'; // Logic for partial refund would be more complex in real app
    if (resolution === 'cancel_order') orderStatus = 'CANCELLED';
    if (resolution === 'seller_follow_up') orderStatus = 'UNDER_ADMIN_REVIEW';

    await updateDoc(doc(db, 'disputes', disputeId), {
      adminResolution: resolution,
      adminNotes: notes,
      partialRefundAmount: partialAmount,
      status: 'resolved',
      resolvedAt: serverTimestamp()
    });

    await updateOrderStatus(dispute.orderId, orderStatus);
  };

  const proposeMutualResolution = async (disputeId: string, amount: number, message: string) => {
    const dispute = disputes.find(d => d.id === disputeId);
    if (!dispute) return;

    await updateDoc(doc(db, 'disputes', disputeId), {
      partialRefundAmount: amount,
      sellerResponse: message,
      status: 'seller_responded'
    });

    await updateOrderStatus(dispute.orderId, 'MUTUAL_RESOLUTION_OFFERED');
  };

  const acceptMutualResolution = async (disputeId: string) => {
    const dispute = disputes.find(d => d.id === disputeId);
    if (!dispute) return;

    await updateDoc(doc(db, 'disputes', disputeId), {
      status: 'resolved',
      resolvedAt: serverTimestamp(),
      adminResolution: 'partial_refund',
      adminNotes: 'Resolved mutually by buyer and seller.'
    });

    await updateOrderStatus(dispute.orderId, 'RELEASED');
  };

  const sendMessage = async (orderId: string, text: string) => {
    if (!user) return;
    await addDoc(collection(db, 'messages'), {
      orderId,
      senderId: user.uid,
      text,
      createdAt: serverTimestamp()
    });
  };

  const submitReview = async (rating: number, comment: string) => {
    if (!user || !selectedOrder) return;
    const review: Partial<Review> = {
      orderId: selectedOrder.id,
      buyerId: user.uid,
      sellerId: selectedOrder.sellerId,
      rating,
      comment,
      createdAt: serverTimestamp()
    };
    await addDoc(collection(db, 'reviews'), review);
    
    // Update seller rating (simplified)
    const sellerRef = doc(db, 'users', selectedOrder.sellerId);
    const sellerSnap = await getDoc(sellerRef);
    if (sellerSnap.exists()) {
      const sellerData = sellerSnap.data() as UserProfile;
      const newCount = (sellerData.completedTransactions || 0) + 1;
      const newRating = ((sellerData.rating || 0) * (newCount - 1) + rating) / newCount;
      await updateDoc(sellerRef, {
        rating: newRating,
        completedTransactions: newCount
      });
    }

    setIsReviewModalOpen(false);
  };

  const filteredListings = listings.filter(l => {
    const matchesSearch = l.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
                         l.description.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = !selectedCategory || l.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const handleLogout = () => signOut(auth);

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center bg-zinc-50">
      <motion.div 
        animate={{ rotate: 360 }}
        transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
        className="w-8 h-8 border-4 border-black border-t-transparent rounded-full"
      />
    </div>
  );

  return (
    <div className="min-h-screen bg-zinc-50 font-sans text-zinc-900 pb-24">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-white/80 backdrop-blur-md border-b border-zinc-100 px-4 py-3">
        <div className="max-w-md mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2" onClick={() => setView('home')}>
            <div className="w-8 h-8 bg-black rounded-lg flex items-center justify-center">
              <ShieldCheck className="text-white w-5 h-5" />
            </div>
            <h1 className="text-xl font-bold tracking-tight">CampusLock</h1>
          </div>
          {user ? (
            <div className="flex items-center gap-3">
              <div className="relative">
                <button 
                  onClick={() => setIsNotificationsOpen(!isNotificationsOpen)}
                  className="p-2 hover:bg-zinc-100 rounded-full transition-colors relative"
                >
                  <Bell className="w-5 h-5 text-zinc-600" />
                  {notifications.some(n => !n.read) && (
                    <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full border-2 border-white" />
                  )}
                </button>
                <AnimatePresence>
                  {isNotificationsOpen && (
                    <NotificationCenter 
                      notifications={notifications} 
                      onClose={() => setIsNotificationsOpen(false)}
                      onMarkAsRead={async (id) => {
                        await updateDoc(doc(db, 'notifications', id), { read: true });
                      }}
                    />
                  )}
                </AnimatePresence>
              </div>
              <img 
                src={user.photoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.uid}`} 
                onClick={() => setView('profile')}
                className="w-8 h-8 rounded-full border border-zinc-200 cursor-pointer" 
                alt="Profile"
              />
            </div>
          ) : (
            <Button size="sm" onClick={handleLogin}>Sign In</Button>
          )}
        </div>
      </header>

      <main className="max-w-md mx-auto px-4 pt-4">
        <AnimatePresence mode="wait">
          {view === 'home' && (
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              key="home"
              className="space-y-6"
            >
              {/* Search */}
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400 w-5 h-5" />
                <input 
                  type="text"
                  placeholder="What are you looking for?"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 bg-white border border-zinc-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-black/5 transition-all"
                />
              </div>

              {/* Categories */}
              <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
                <button 
                  onClick={() => setSelectedCategory(null)}
                  className={cn(
                    "px-4 py-2 rounded-xl text-sm font-medium whitespace-nowrap transition-all",
                    !selectedCategory ? "bg-black text-white" : "bg-white text-zinc-600 border border-zinc-200"
                  )}
                >
                  All
                </button>
                {CATEGORIES.map(cat => (
                  <button 
                    key={cat}
                    onClick={() => setSelectedCategory(cat)}
                    className={cn(
                      "px-4 py-2 rounded-xl text-sm font-medium whitespace-nowrap transition-all",
                      selectedCategory === cat ? "bg-black text-white" : "bg-white text-zinc-600 border border-zinc-200"
                    )}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              {/* Listings Grid */}
              <div className="grid grid-cols-2 gap-4">
                {filteredListings.map(listing => (
                  <div 
                    key={listing.id}
                    onClick={() => { setSelectedListing(listing); setView('listing'); }}
                    className="bg-white rounded-2xl overflow-hidden border border-zinc-100 shadow-sm active:scale-95 transition-transform"
                  >
                    <div className="aspect-square bg-zinc-100 relative">
                      <img 
                        src={listing.images[0] || `https://picsum.photos/seed/${listing.id}/400/400`} 
                        className="w-full h-full object-cover"
                        alt={listing.title}
                        referrerPolicy="no-referrer"
                      />
                      <div className="absolute top-2 right-2">
                        <Badge variant="info">{listing.category}</Badge>
                      </div>
                    </div>
                    <div className="p-3">
                      <h3 className="font-semibold text-sm truncate">{listing.title}</h3>
                      <p className="text-zinc-500 text-xs mt-1">{listing.location}</p>
                      <div className="mt-2 flex items-center justify-between">
                        <span className="font-bold">₦{listing.price.toLocaleString()}</span>
                        <div className="flex items-center gap-0.5 text-xs text-amber-500 font-bold">
                          <Star className="w-3 h-3 fill-current" />
                          <span>4.8</span>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {filteredListings.length === 0 && (
                <div className="text-center py-12">
                  <div className="w-16 h-16 bg-zinc-100 rounded-full flex items-center justify-center mx-auto mb-4">
                    <Search className="text-zinc-400 w-8 h-8" />
                  </div>
                  <h3 className="font-semibold">No listings found</h3>
                  <p className="text-zinc-500 text-sm">Try a different search or category</p>
                </div>
              )}
            </motion.div>
          )}

          {view === 'listing' && selectedListing && (
            <motion.div 
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              key="listing"
              className="space-y-6"
            >
              <button onClick={() => setView('home')} className="flex items-center gap-1 text-zinc-500 font-medium">
                <ChevronLeft className="w-5 h-5" /> Back
              </button>

              <div className="aspect-square rounded-3xl overflow-hidden bg-zinc-100">
                <img 
                  src={selectedListing.images[0] || `https://picsum.photos/seed/${selectedListing.id}/800/800`} 
                  className="w-full h-full object-cover"
                  alt={selectedListing.title}
                  referrerPolicy="no-referrer"
                />
              </div>

              <div className="space-y-4">
                <div className="flex items-start justify-between">
                  <div>
                    <h2 className="text-2xl font-bold">{selectedListing.title}</h2>
                    <p className="text-zinc-500">{selectedListing.category} • {selectedListing.location}</p>
                  </div>
                  <div className="text-2xl font-bold text-black">₦{selectedListing.price.toLocaleString()}</div>
                </div>

                <div className="p-4 bg-emerald-50 border border-emerald-100 rounded-2xl flex gap-3">
                  <ShieldCheck className="text-emerald-600 w-6 h-6 shrink-0" />
                  <div>
                    <h4 className="font-bold text-emerald-900 text-sm">CampusLock Protected</h4>
                    <p className="text-emerald-700 text-xs mt-0.5">Your payment is held securely and only released when you confirm satisfaction.</p>
                  </div>
                </div>

                <div className="space-y-2">
                  <h3 className="font-bold">Description</h3>
                  <p className="text-zinc-600 text-sm leading-relaxed">{selectedListing.description}</p>
                </div>

                <div className="p-4 bg-zinc-50 border border-zinc-100 rounded-2xl space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-zinc-500 uppercase tracking-wider">Pickup Safety</h4>
                    <button 
                      onClick={handleGetSafePickupLocations}
                      disabled={loadingPickup}
                      className="text-[10px] font-bold text-emerald-600 hover:underline flex items-center gap-1"
                    >
                      {loadingPickup ? <Loader2 className="w-3 h-3 animate-spin" /> : <MapPin className="w-3 h-3" />}
                      {safePickupLocations ? 'Refresh Locations' : 'Find Safe Spots'}
                    </button>
                  </div>
                  
                  {safePickupLocations ? (
                    <div className="space-y-2">
                      <p className="text-xs text-zinc-600 leading-relaxed">{safePickupLocations.text}</p>
                      <div className="flex flex-wrap gap-2">
                        {safePickupLocations.links.map((link, i) => (
                          <a 
                            key={i} 
                            href={link} 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="flex items-center gap-1 px-2 py-1 bg-white border border-zinc-200 rounded-lg text-[10px] text-zinc-600 hover:bg-zinc-50"
                          >
                            <ExternalLink className="w-3 h-3" /> Location {i + 1}
                          </a>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <p className="text-[10px] text-zinc-400 italic">Get AI-suggested safe pickup spots on campus.</p>
                  )}
                </div>

                <div className="p-4 bg-white border border-zinc-100 rounded-2xl flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-zinc-100 rounded-full flex items-center justify-center">
                      <UserIcon className="w-6 h-6 text-zinc-400" />
                    </div>
                    <div>
                      <h4 className="font-bold text-sm">Seller Profile</h4>
                      <div className="flex items-center gap-1 text-xs text-zinc-500">
                        <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                        <span>4.9 (24 orders)</span>
                        <Badge variant="success" className="ml-1">Verified</Badge>
                      </div>
                    </div>
                  </div>
                  <Button variant="outline" size="sm">View</Button>
                </div>

                <div className="flex gap-3">
                  <Button 
                    variant="outline"
                    className="flex-1 py-4 rounded-2xl text-lg" 
                    onClick={async () => {
                      if (!user || !selectedListing) return;
                      // Find or create conversation
                      const q = query(
                        collection(db, 'conversations'),
                        where('participants', 'array-contains', user.uid)
                      );
                      const snap = await getDocFromServer(doc(db, 'conversations', 'dummy')); // Just to get the collection
                      // In a real app, we'd filter locally or use a more complex query
                      // For now, let's just create a new one or find one
                      const existingConv = conversations.find(c => 
                        c.participants.includes(user.uid) && 
                        c.participants.includes(selectedListing.sellerId) &&
                        !c.orderId
                      );

                      if (existingConv) {
                        setActiveConversation(existingConv);
                        setView('conversation_chat');
                      } else {
                        const newConv: Partial<Conversation> = {
                          participants: [user.uid, selectedListing.sellerId],
                          lastMessage: 'Starting a new conversation...',
                          updatedAt: serverTimestamp(),
                          createdAt: serverTimestamp(),
                          listingId: selectedListing.id
                        };
                        const docRef = await addDoc(collection(db, 'conversations'), newConv);
                        const fullConv = { id: docRef.id, ...newConv } as Conversation;
                        setActiveConversation(fullConv);
                        setView('conversation_chat');
                      }
                    }}
                    disabled={selectedListing.sellerId === user?.uid}
                  >
                    <MessageSquare className="w-5 h-5 mr-2" />
                    Message
                  </Button>
                  <Button 
                    className="flex-[2] py-4 rounded-2xl text-lg" 
                    onClick={() => setView('checkout')}
                    disabled={selectedListing.sellerId === user?.uid}
                  >
                    {selectedListing.sellerId === user?.uid ? "Your Listing" : "Buy Now"}
                  </Button>
                </div>
              </div>
            </motion.div>
          )}

          {view === 'checkout' && selectedListing && (
            <motion.div 
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              key="checkout"
              className="space-y-6"
            >
              <button onClick={() => setView('listing')} className="flex items-center gap-1 text-zinc-500 font-medium">
                <ChevronLeft className="w-5 h-5" /> Back to Listing
              </button>

              <h2 className="text-2xl font-bold">Checkout</h2>

              <div className="p-4 bg-white border border-zinc-100 rounded-2xl space-y-4">
                <div className="flex gap-4">
                  <div className="w-16 h-16 bg-zinc-100 rounded-xl overflow-hidden">
                    <img src={selectedListing.images[0] || `https://picsum.photos/seed/${selectedListing.id}/200/200`} className="w-full h-full object-cover" alt="" />
                  </div>
                  <div>
                    <h3 className="font-bold text-sm">{selectedListing.title}</h3>
                    <p className="text-xs text-zinc-500">{selectedListing.category}</p>
                    <p className="text-sm font-bold mt-1">₦{selectedListing.price.toLocaleString()}</p>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <h3 className="font-bold text-sm">Select Payment Method</h3>
                <div className="space-y-2">
                  <button 
                    onClick={() => setPaymentMethod('card')}
                    className={cn(
                      "w-full p-4 rounded-2xl border flex items-center justify-between transition-all",
                      paymentMethod === 'card' ? "border-black bg-black/5" : "border-zinc-100 bg-white"
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-zinc-100 rounded-full flex items-center justify-center">
                        <ShoppingBag className="w-5 h-5" />
                      </div>
                      <div className="text-left">
                        <p className="font-bold text-sm">Debit/Credit Card</p>
                        <p className="text-xs text-zinc-500">Pay securely with your card</p>
                      </div>
                    </div>
                    {paymentMethod === 'card' && <CheckCircle2 className="w-5 h-5 text-black" />}
                  </button>

                  <button 
                    onClick={() => setPaymentMethod('bank_transfer')}
                    className={cn(
                      "w-full p-4 rounded-2xl border flex items-center justify-between transition-all",
                      paymentMethod === 'bank_transfer' ? "border-black bg-black/5" : "border-zinc-100 bg-white"
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-zinc-100 rounded-full flex items-center justify-center">
                        <ArrowRight className="w-5 h-5" />
                      </div>
                      <div className="text-left">
                        <p className="font-bold text-sm">Bank Transfer</p>
                        <p className="text-xs text-zinc-500">Transfer directly to escrow</p>
                      </div>
                    </div>
                    {paymentMethod === 'bank_transfer' && <CheckCircle2 className="w-5 h-5 text-black" />}
                  </button>
                </div>
              </div>

              <div className="p-4 bg-zinc-100 rounded-2xl space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-zinc-500">Subtotal</span>
                  <span>₦{selectedListing.price.toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-zinc-500">Service Fee</span>
                  <span>₦{(selectedListing.price * COMMISSION_RATE).toLocaleString()}</span>
                </div>
                <div className="flex justify-between font-bold pt-2 border-t border-zinc-200">
                  <span>Total</span>
                  <span>₦{(selectedListing.price * (1 + COMMISSION_RATE)).toLocaleString()}</span>
                </div>
              </div>

              <Button 
                className="w-full py-4 rounded-2xl text-lg" 
                onClick={() => createOrder(selectedListing, paymentMethod)}
              >
                Pay ₦{(selectedListing.price * (1 + COMMISSION_RATE)).toLocaleString()}
              </Button>
            </motion.div>
          )}

          {view === 'payout_settings' && profile && (
            <motion.div 
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              key="payout_settings"
              className="space-y-6"
            >
              <button onClick={() => setView('profile')} className="flex items-center gap-1 text-zinc-500 font-medium">
                <ChevronLeft className="w-5 h-5" /> Back to Profile
              </button>

              <h2 className="text-2xl font-bold">Payout Settings</h2>
              <p className="text-zinc-500 text-sm">Set up where you want to receive your funds after successful sales. Only Bank Transfer is supported for payouts.</p>

              <form className="space-y-4" onSubmit={async (e) => {
                e.preventDefault();
                const formData = new FormData(e.currentTarget);
                const bankDetails = {
                  accountNumber: formData.get('accountNumber') as string,
                  bankName: formData.get('bankName') as string,
                  accountName: formData.get('accountName') as string,
                };
                await updateDoc(doc(db, 'users', user!.uid), {
                  payoutMethod: 'bank_transfer',
                  bankDetails
                });
                setView('profile');
              }}>
                <div className="space-y-1">
                  <label className="text-sm font-bold">Bank Name</label>
                  <input 
                    name="bankName" 
                    required 
                    defaultValue={profile.bankDetails?.bankName}
                    className="w-full p-3 bg-white border border-zinc-200 rounded-xl" 
                    placeholder="e.g. Kuda Bank" 
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-sm font-bold">Account Number</label>
                  <input 
                    name="accountNumber" 
                    required 
                    defaultValue={profile.bankDetails?.accountNumber}
                    className="w-full p-3 bg-white border border-zinc-200 rounded-xl" 
                    placeholder="10-digit account number" 
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-sm font-bold">Account Name</label>
                  <input 
                    name="accountName" 
                    required 
                    defaultValue={profile.bankDetails?.accountName}
                    className="w-full p-3 bg-white border border-zinc-200 rounded-xl" 
                    placeholder="Full name on account" 
                  />
                </div>

                <div className="p-4 bg-blue-50 border border-blue-100 rounded-2xl flex gap-3">
                  <AlertCircle className="text-blue-600 w-6 h-6 shrink-0" />
                  <p className="text-blue-700 text-xs">Ensure your details are correct. CampusLock is not responsible for transfers to incorrect accounts.</p>
                </div>

                <Button type="submit" className="w-full py-4">Save Payout Details</Button>
              </form>
            </motion.div>
          )}

          {view === 'admin' && profile?.role === 'admin' && (
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              key="admin"
              className="space-y-6"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-2xl font-bold">Admin Dashboard</h2>
                <Badge variant="error">Admin Access</Badge>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="bg-white p-4 rounded-2xl border border-zinc-100">
                  <div className="text-2xl font-bold text-red-600">
                    {orders.filter(o => ['ISSUE_REPORTED', 'SELLER_RESPONDED', 'UNDER_ADMIN_REVIEW'].includes(o.status)).length}
                  </div>
                  <div className="text-xs text-zinc-500 font-bold uppercase tracking-wider">Active Disputes</div>
                </div>
                <div className="bg-white p-4 rounded-2xl border border-zinc-100">
                  <div className="text-2xl font-bold">
                    {orders.length}
                  </div>
                  <div className="text-xs text-zinc-500 font-bold uppercase tracking-wider">Total Orders</div>
                </div>
              </div>

              <div className="space-y-4">
                <h3 className="font-bold">Recent Activity</h3>
                {orders.map(order => (
                  <div key={order.id} className="bg-white p-4 rounded-2xl border border-zinc-100 shadow-sm space-y-3">
                    <div className="flex justify-between items-start">
                      <div>
                        <h4 className="font-bold text-sm">Order #{order.id.slice(-6)}</h4>
                        <p className="text-xs text-zinc-500">Buyer: {order.buyerId.slice(0, 8)}...</p>
                        <p className="text-xs text-zinc-500">Seller: {order.sellerId.slice(0, 8)}...</p>
                      </div>
                      <Badge 
                        variant={
                          order.status === 'RELEASED' ? 'success' : 
                          ['ISSUE_REPORTED', 'SELLER_RESPONDED', 'UNDER_ADMIN_REVIEW'].includes(order.status) ? 'error' : 
                          order.status === 'PAYMENT_HELD' ? 'info' : 'default'
                        }
                      >
                        {order.status.replace('_', ' ')}
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-zinc-50">
                      <span className="text-sm font-bold">₦{order.amount.toLocaleString()}</span>
                      <div className="flex gap-2">
                        <Button variant="outline" size="sm" onClick={() => { setSelectedOrder(order); setView('dispute'); }}>
                          {['ISSUE_REPORTED', 'SELLER_RESPONDED', 'UNDER_ADMIN_REVIEW'].includes(order.status) ? 'Review Dispute' : 'View Details'}
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          )}

          {view === 'orders' && (
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              key="orders"
              className="space-y-6"
            >
              <h2 className="text-2xl font-bold">My Orders</h2>
              
              <div className="space-y-4">
                {orders.map(order => (
                  <div 
                    key={order.id} 
                    onClick={() => { setSelectedOrder(order); setView('dispute'); }} // Reusing view for detail
                    className="bg-white p-4 rounded-2xl border border-zinc-100 shadow-sm space-y-3"
                  >
                    <div className="flex justify-between items-start">
                      <div className="flex gap-3">
                        <div className="w-12 h-12 bg-zinc-100 rounded-xl overflow-hidden">
                           {/* In a real app we'd fetch the listing image here */}
                           <ShoppingBag className="w-full h-full p-3 text-zinc-400" />
                        </div>
                        <div>
                          <h4 className="font-bold text-sm">Order #{order.id.slice(-6)}</h4>
                          <p className="text-xs text-zinc-500">{order.createdAt?.seconds ? format(new Date(order.createdAt.seconds * 1000), 'MMM d, h:mm a') : 'Just now'}</p>
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-2">
                        <Badge 
                          variant={
                            order.status === 'RELEASED' ? 'success' : 
                            order.status === 'ISSUE_REPORTED' ? 'error' : 
                            order.status === 'PAYMENT_HELD' ? 'info' : 'default'
                          }
                        >
                          {order.status.replace('_', ' ')}
                        </Badge>
                        {order.status === 'RELEASED' && order.buyerId === user?.uid && (
                          <Button 
                            size="sm" 
                            variant="primary" 
                            className="text-[10px] font-bold py-1 px-2 h-auto"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedOrder(order);
                              setIsReviewModalOpen(true);
                            }}
                          >
                            Rate Seller
                          </Button>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-zinc-50">
                      <span className="text-sm font-medium">₦{order.amount.toLocaleString()}</span>
                      <div className="flex gap-2">
                        {order.status === 'DELIVERED' && order.buyerId === user?.uid && (
                          <Button size="sm" onClick={(e) => { e.stopPropagation(); updateOrderStatus(order.id, 'RELEASED'); }}>Confirm</Button>
                        )}
                        {order.status === 'PAYMENT_HELD' && order.sellerId === user?.uid && (
                          <Button size="sm" onClick={(e) => { e.stopPropagation(); updateOrderStatus(order.id, 'DELIVERED'); }}>Mark Delivered</Button>
                        )}
                        <Button variant="outline" size="sm">Details</Button>
                      </div>
                    </div>
                  </div>
                ))}

                {orders.length === 0 && (
                  <div className="text-center py-12">
                    <ShoppingBag className="w-12 h-12 text-zinc-300 mx-auto mb-3" />
                    <p className="text-zinc-500">No orders yet</p>
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {view === 'conversation_chat' && activeConversation && (
            <ChatView 
              conversation={activeConversation} 
              user={user} 
              onBack={() => setView('home')} 
            />
          )}

          {isReviewModalOpen && selectedOrder && (
            <ReviewModal 
              order={selectedOrder} 
              onClose={() => setIsReviewModalOpen(false)} 
              onSubmit={submitReview} 
            />
          )}

          {view === 'create' && (
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              key="create"
              className="space-y-6"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-2xl font-bold">Create Listing</h2>
                <div className="flex gap-2">
                  <button 
                    onClick={() => {
                      if (listingImages.length > 0) {
                        // In a real app, we'd fetch the image and convert to base64
                        // For this demo, let's assume we have it or use a placeholder
                        // Actually, I'll just use the first image URL if it's a data URL
                        const firstImg = listingImages[0];
                        if (firstImg.startsWith('data:')) {
                          handleAnalyzeImage(firstImg.split(',')[1]);
                        } else {
                          // If it's a remote URL, we'd need to fetch it
                          // For now, let's just show a message
                          alert("Please upload a local file first to analyze it.");
                        }
                      } else {
                        alert("Please upload at least one photo first.");
                      }
                    }}
                    disabled={analyzingImage || listingImages.length === 0}
                    className="flex items-center gap-2 px-3 py-1.5 bg-emerald-50 text-emerald-600 rounded-full text-[10px] font-bold uppercase tracking-wider hover:bg-emerald-100 transition-colors disabled:opacity-50"
                  >
                    <Bot className="w-3 h-3" />
                    {analyzingImage ? 'Analyzing...' : 'Analyze Image'}
                  </button>
                  <button 
                    onClick={() => {
                      const title = (document.getElementsByName('title')[0] as HTMLInputElement).value;
                      const desc = (document.getElementsByName('description')[0] as HTMLTextAreaElement).value;
                      const cat = (document.getElementsByName('category')[0] as HTMLSelectElement).value;
                      handleEnhanceListing(title, desc, cat);
                    }}
                    disabled={aiLoading}
                    className="flex items-center gap-2 px-3 py-1.5 bg-emerald-50 text-emerald-600 rounded-full text-[10px] font-bold uppercase tracking-wider hover:bg-emerald-100 transition-colors disabled:opacity-50"
                  >
                    <Sparkles className="w-3 h-3" />
                    {aiLoading ? 'Enhancing...' : 'AI Enhance'}
                  </button>
                </div>
              </div>

              {listingEnhancement && (
                <motion.div 
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  className="p-4 bg-emerald-50 rounded-2xl border border-emerald-100 space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-emerald-700 font-bold text-xs uppercase tracking-wider">
                      <Sparkles className="w-3 h-3" />
                      Gemini Listing Enhancement
                    </div>
                    <button onClick={() => setListingEnhancement(null)} className="text-emerald-400 hover:text-emerald-600">
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  
                  <div className="space-y-3">
                    <div className="p-3 bg-white rounded-xl border border-emerald-100">
                      <p className="text-[10px] font-bold text-emerald-800 uppercase mb-1">Enhanced Title:</p>
                      <p className="text-sm font-medium">{listingEnhancement.enhancedTitle}</p>
                      <button 
                        onClick={() => {
                          (document.getElementsByName('title')[0] as HTMLInputElement).value = listingEnhancement.enhancedTitle;
                        }}
                        className="mt-2 text-[10px] font-bold text-emerald-600 hover:underline"
                      >
                        Apply Title
                      </button>
                    </div>

                    <div className="p-3 bg-white rounded-xl border border-emerald-100">
                      <p className="text-[10px] font-bold text-emerald-800 uppercase mb-1">Enhanced Description:</p>
                      <p className="text-xs text-zinc-600">{listingEnhancement.enhancedDescription}</p>
                      <button 
                        onClick={() => {
                          (document.getElementsByName('description')[0] as HTMLTextAreaElement).value = listingEnhancement.enhancedDescription;
                        }}
                        className="mt-2 text-[10px] font-bold text-emerald-600 hover:underline"
                      >
                        Apply Description
                      </button>
                    </div>

                    <div className="p-3 bg-amber-50 rounded-xl border border-amber-100">
                      <p className="text-[10px] font-bold text-amber-800 uppercase mb-1 flex items-center gap-1">
                        <AlertCircle className="w-3 h-3" /> Quality Feedback:
                      </p>
                      <p className="text-xs text-amber-700">{listingEnhancement.qualityFeedback}</p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {listingEnhancement.tags.map(tag => (
                        <span key={tag} className="px-2 py-1 bg-zinc-100 text-zinc-600 rounded-md text-[10px] font-medium">#{tag}</span>
                      ))}
                    </div>
                  </div>
                </motion.div>
              )}

              <form className="space-y-4" onSubmit={async (e) => {
                e.preventDefault();
                const formData = new FormData(e.currentTarget);
                const newListing = {
                  sellerId: user?.uid,
                  title: formData.get('title'),
                  description: formData.get('description'),
                  category: formData.get('category'),
                  price: Number(formData.get('price')),
                  images: listingImages,
                  location: formData.get('location'),
                  type: 'product',
                  status: 'active',
                  createdAt: serverTimestamp()
                };
                await addDoc(collection(db, 'listings'), newListing);
                setListingImages([]);
                setView('home');
              }}>
                <div className="space-y-1">
                  <label className="text-sm font-bold">Title</label>
                  <input name="title" required className="w-full p-3 bg-white border border-zinc-200 rounded-xl" placeholder="e.g. Calculus Textbook" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-sm font-bold">Price (₦)</label>
                    <input name="price" type="number" required className="w-full p-3 bg-white border border-zinc-200 rounded-xl" placeholder="0" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-sm font-bold">Category</label>
                    <select name="category" className="w-full p-3 bg-white border border-zinc-200 rounded-xl">
                      {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="text-sm font-bold">Location</label>
                  <input name="location" required className="w-full p-3 bg-white border border-zinc-200 rounded-xl" placeholder="e.g. Hall 1 Gate" />
                </div>
                <div className="space-y-1">
                  <label className="text-sm font-bold">Description</label>
                  <textarea name="description" required rows={4} className="w-full p-3 bg-white border border-zinc-200 rounded-xl" placeholder="Tell buyers more about what you're selling..." />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-bold">Photos</label>
                  <div className="flex gap-2 overflow-x-auto pb-2">
                    {listingImages.map((img, i) => (
                      <div key={i} className="w-24 h-24 rounded-xl overflow-hidden border border-zinc-200 shrink-0 relative">
                        <img src={img} className="w-full h-full object-cover" alt="Listing" />
                        <button 
                          type="button"
                          onClick={() => setListingImages(listingImages.filter((_, idx) => idx !== i))}
                          className="absolute top-1 right-1 p-1 bg-black/50 text-white rounded-full"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                    <label className="w-24 h-24 rounded-xl border-2 border-dashed border-zinc-200 flex flex-col items-center justify-center text-zinc-400 cursor-pointer hover:bg-zinc-50 shrink-0">
                      {uploadingListingImage ? (
                        <div className="w-5 h-5 border-2 border-zinc-400 border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <>
                          <Camera className="w-6 h-6" />
                          <span className="text-[10px] font-bold mt-1">Add Photo</span>
                        </>
                      )}
                      <input 
                        type="file" 
                        accept="image/*" 
                        className="hidden" 
                        disabled={uploadingListingImage}
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (file && user) {
                            setUploadingListingImage(true);
                            try {
                              const url = await uploadFile(file, `listings/${user.uid}/${Date.now()}_${file.name}`);
                              setListingImages([...listingImages, url]);
                            } catch (error) {
                              console.error("Upload failed", error);
                            } finally {
                              setUploadingListingImage(false);
                            }
                          }
                        }} 
                      />
                    </label>
                  </div>
                </div>

                <Button type="submit" className="w-full py-4" disabled={uploadingListingImage || listingImages.length === 0}>
                  Post Listing
                </Button>
              </form>
            </motion.div>
          )}

          {view === 'profile' && profile && (
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              key="profile"
              className="space-y-8"
            >
              <div className="flex flex-col items-center gap-4">
                <div className="relative">
                  <img src={profile.photoURL || ''} className="w-24 h-24 rounded-full border-4 border-white shadow-lg" alt="Avatar" />
                  {profile.isVerified && (
                    <div className="absolute bottom-0 right-0 bg-black rounded-full p-1.5 border-2 border-white">
                      <ShieldCheck className="text-white w-4 h-4" />
                    </div>
                  )}
                </div>
                <div className="text-center">
                  <h2 className="text-2xl font-bold">{profile.displayName}</h2>
                  <p className="text-zinc-500">{profile.campus}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="bg-white p-4 rounded-2xl border border-zinc-100 text-center">
                  <div className="text-2xl font-bold">{profile.rating}</div>
                  <div className="text-xs text-zinc-500 font-medium uppercase tracking-wider">Rating</div>
                </div>
                <div className="bg-white p-4 rounded-2xl border border-zinc-100 text-center">
                  <div className="text-2xl font-bold">{profile.completedTransactions}</div>
                  <div className="text-xs text-zinc-500 font-medium uppercase tracking-wider">Orders</div>
                </div>
              </div>

              <div className="space-y-2">
                <Button variant="outline" className="w-full justify-start gap-3 py-4" onClick={() => setView('payout_settings')}>
                  <ShieldCheck className="w-5 h-5" /> Payout Settings (Bank Transfer)
                </Button>
                <Button variant="outline" className="w-full justify-start gap-3 py-4">
                  <ShoppingBag className="w-5 h-5" /> My Listings
                </Button>
                <Button variant="outline" className="w-full justify-start gap-3 py-4 text-red-500 hover:bg-red-50" onClick={handleLogout}>
                  <LogOut className="w-5 h-5" /> Sign Out
                </Button>
              </div>
            </motion.div>
          )}

          {view === 'order_chat' && selectedOrder && user && (
            <OrderChatView 
              order={selectedOrder} 
              user={user} 
              messages={messages} 
              onSendMessage={(text) => sendMessage(selectedOrder.id, text)}
              onBack={() => setView('dispute')}
            />
          )}

          {view === 'dispute' && selectedOrder && (
            <motion.div 
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              key="dispute"
              className="space-y-6"
            >
              <button onClick={() => setView('orders')} className="flex items-center gap-1 text-zinc-500 font-medium">
                <ChevronLeft className="w-5 h-5" /> Back to Orders
              </button>

              {/* Dispute Workflow Logic */}
              {(() => {
                const dispute = disputes.find(d => d.orderId === selectedOrder.id);
                const isBuyer = selectedOrder.buyerId === user?.uid;
                const isSeller = selectedOrder.sellerId === user?.uid;
                const isAdmin = profile?.role === 'admin';

                if (isAdmin && dispute && dispute.status !== 'resolved') {
                  return (
                    <AdminDisputeReview 
                      dispute={dispute} 
                      order={selectedOrder} 
                      messages={messages}
                      user={user}
                      profile={profile}
                      onResolve={(res, notes, partial) => resolveDispute(dispute.id, res, notes, partial)}
                      onShowPaywall={(feature) => {
                        setPaywallFeature(feature);
                        setIsPaywallOpen(true);
                      }}
                      onViewChat={() => setView('order_chat')}
                    />
                  );
                }

                if (dispute && (selectedOrder.status === 'ISSUE_REPORTED' || selectedOrder.status === 'MUTUAL_RESOLUTION_OFFERED')) {
                  return (
                    <div className="space-y-6">
                      <MutualResolution 
                        order={selectedOrder}
                        dispute={dispute}
                        user={user!}
                        onPropose={(amount, message) => proposeMutualResolution(dispute.id, amount, message)}
                        onAccept={() => acceptMutualResolution(dispute.id)}
                      />
                      
                      {isSeller && dispute.status === 'open' && (
                        <SellerDisputeResponse 
                          dispute={dispute}
                          user={user!}
                          profile={profile!}
                          onRespond={(data) => respondToDispute(dispute.id, data)}
                          onShowPaywall={(feature) => {
                            setPaywallFeature(feature);
                            setIsPaywallOpen(true);
                          }}
                        />
                      )}
                      
                      <div className="p-4 bg-white border border-zinc-100 rounded-2xl space-y-4">
                        <h3 className="font-bold text-sm">Dispute Details</h3>
                        <div className="space-y-2">
                          <p className="text-xs text-zinc-500 font-bold uppercase tracking-wider">Reason</p>
                          <p className="text-sm font-bold">{dispute.reason.replace('_', ' ')}</p>
                          <p className="text-xs text-zinc-600">{dispute.explanation}</p>
                        </div>
                      </div>
                    </div>
                  );
                }

                if (isBuyer && selectedOrder.status === 'DELIVERED' && !dispute) {
                  return (
                    <DisputeForm 
                      order={selectedOrder}
                      user={user}
                      profile={profile}
                      onCancel={() => setView('orders')}
                      onSubmit={(data) => openDispute(selectedOrder.id, data)}
                      onShowPaywall={(feature) => {
                        setPaywallFeature(feature);
                        setIsPaywallOpen(true);
                      }}
                    />
                  );
                }

                return (
                  <div className="space-y-6">
                    <div className="p-4 bg-white border border-zinc-100 rounded-2xl space-y-4">
                      <div className="flex justify-between items-center">
                        <h3 className="font-bold">Order Details</h3>
                        <Badge variant={
                          selectedOrder.status === 'RELEASED' ? 'success' : 
                          selectedOrder.status === 'ISSUE_REPORTED' ? 'error' : 'info'
                        }>
                          {selectedOrder.status.replace('_', ' ')}
                        </Badge>
                      </div>
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-zinc-500">Amount</span>
                          <span className="font-bold">₦{selectedOrder.amount.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-zinc-500">Platform Fee (7%)</span>
                          <span className="text-zinc-500">₦{selectedOrder.commission.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between pt-2 border-t border-zinc-50">
                          <span className="font-bold">Seller Payout</span>
                          <span className="font-bold text-emerald-600">₦{(selectedOrder.amount - selectedOrder.commission).toLocaleString()}</span>
                        </div>
                        {selectedOrder.estimatedDelivery && (
                          <div className="flex justify-between pt-2 border-t border-zinc-50">
                            <span className="text-zinc-500">Estimated Delivery</span>
                            <span className="font-bold text-amber-600">
                              {selectedOrder.estimatedDelivery?.seconds 
                                ? format(new Date(selectedOrder.estimatedDelivery.seconds * 1000), 'MMM d, yyyy') 
                                : format(new Date(selectedOrder.estimatedDelivery), 'MMM d, yyyy')}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    {isSeller && !dispute && ['PAYMENT_HELD', 'SELLER_ACCEPTED', 'IN_PROGRESS'].includes(selectedOrder.status) && (
                      <div className="p-4 bg-zinc-50 border border-zinc-100 rounded-2xl space-y-3">
                        <h4 className="text-xs font-bold text-zinc-500 uppercase tracking-wider">Set Estimated Delivery</h4>
                        <div className="flex gap-2">
                          <input 
                            type="date" 
                            className="flex-1 bg-white border border-zinc-200 rounded-xl px-3 py-2 text-sm"
                            onChange={(e) => {
                              const date = new Date(e.target.value);
                              if (!isNaN(date.getTime())) {
                                updateOrderEstimatedDelivery(selectedOrder.id, date);
                              }
                            }}
                            defaultValue={selectedOrder.estimatedDelivery?.seconds 
                              ? new Date(selectedOrder.estimatedDelivery.seconds * 1000).toISOString().split('T')[0]
                              : selectedOrder.estimatedDelivery ? new Date(selectedOrder.estimatedDelivery).toISOString().split('T')[0] : ''}
                          />
                        </div>
                        <p className="text-[10px] text-zinc-400 italic">This helps the buyer know when to expect their item.</p>
                      </div>
                    )}

                    {dispute && (
                      <div className={cn(
                        "p-6 rounded-2xl space-y-4 border",
                        dispute.status === 'resolved' ? "bg-emerald-50 border-emerald-100" : "bg-red-50 border-red-100"
                      )}>
                        <div className="flex items-center gap-2 text-red-600">
                          {dispute.status === 'resolved' ? <CheckCircle2 className="text-emerald-600 w-6 h-6" /> : <AlertCircle className="w-6 h-6" />}
                          <h3 className={cn("font-bold", dispute.status === 'resolved' ? "text-emerald-900" : "text-red-900")}>
                            {dispute.status === 'resolved' ? 'Dispute Resolved' : 'Dispute Under Review'}
                          </h3>
                        </div>
                        
                        {dispute.status === 'resolved' ? (
                          <div className="space-y-3">
                            <div className="p-3 bg-white rounded-xl border border-emerald-100">
                              <h4 className="text-[10px] font-bold text-zinc-400 uppercase">Resolution</h4>
                              <p className="text-sm font-bold text-emerald-700">{dispute.adminResolution?.replace('_', ' ').toUpperCase()}</p>
                              <p className="text-xs text-emerald-600 mt-1">{dispute.adminNotes}</p>
                            </div>
                          </div>
                        ) : (
                          <p className="text-red-700 text-sm">Funds are locked while our team reviews the claims. You can use the chat below to discuss with the other party.</p>
                        )}
                      </div>
                    )}

                    {!dispute && selectedOrder.status === 'PAYMENT_HELD' && (
                      <div className="p-4 bg-amber-50 border border-amber-100 rounded-2xl flex gap-3">
                        <Clock className="text-amber-600 w-6 h-6 shrink-0" />
                        <div>
                          <h4 className="font-bold text-amber-900 text-sm">Escrow Active</h4>
                          <p className="text-amber-700 text-xs mt-0.5">Funds are locked. Seller must fulfill the order to proceed.</p>
                        </div>
                      </div>
                    )}

                    <div className="space-y-3">
                      <h3 className="font-bold">Actions</h3>
                      {isBuyer && selectedOrder.status === 'DELIVERED' && !dispute && (
                        <div className="grid grid-cols-2 gap-3">
                          <Button className="bg-emerald-500 hover:bg-emerald-600" onClick={() => updateOrderStatus(selectedOrder.id, 'RELEASED')}>
                            Confirm Satisfied
                          </Button>
                          <Button variant="danger" onClick={() => setView('dispute')}>
                            Report Issue
                          </Button>
                        </div>
                      )}
                      {isSeller && selectedOrder.status === 'PAYMENT_HELD' && (
                        <Button className="w-full py-4" onClick={() => updateOrderStatus(selectedOrder.id, 'DELIVERED')}>
                          Mark as Delivered
                        </Button>
                      )}
                      <Button variant="outline" className="w-full gap-2" onClick={() => setView('order_chat')}>
                        <MessageSquare className="w-5 h-5" /> Order Chat
                      </Button>
                    </div>
                  </div>
                );
              })()}
            </motion.div>
          )}
        </AnimatePresence>

        {user && profile && <CampusAssistant user={user} profile={profile} />}
      </main>

      {/* Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-zinc-100 px-6 py-3 pb-8">
        <div className="max-w-md mx-auto flex items-center justify-between">
          <button 
            onClick={() => setView('home')}
            className={cn("flex flex-col items-center gap-1", view === 'home' ? "text-black" : "text-zinc-400")}
          >
            <Search className="w-6 h-6" />
            <span className="text-[10px] font-bold uppercase">Explore</span>
          </button>
          <button 
            onClick={() => setView('orders')}
            className={cn("flex flex-col items-center gap-1", view === 'orders' ? "text-black" : "text-zinc-400")}
          >
            <ShoppingBag className="w-6 h-6" />
            <span className="text-[10px] font-bold uppercase">Orders</span>
          </button>
          <button 
            onClick={() => setView('create')}
            className="flex flex-col items-center -mt-8"
          >
            <div className="w-14 h-14 bg-black rounded-full flex items-center justify-center shadow-lg border-4 border-white">
              <PlusCircle className="text-white w-7 h-7" />
            </div>
          </button>
          <button 
            onClick={() => setView('profile')}
            className={cn("flex flex-col items-center gap-1", view === 'profile' ? "text-black" : "text-zinc-400")}
          >
            <UserIcon className="w-6 h-6" />
            <span className="text-[10px] font-bold uppercase">Profile</span>
          </button>
          {profile?.role === 'admin' && (
            <button 
              onClick={() => setView('admin')}
              className={cn("flex flex-col items-center gap-1", view === 'admin' ? "text-black" : "text-zinc-400")}
            >
              <Menu className="w-6 h-6" />
              <span className="text-[10px] font-bold uppercase">Admin</span>
            </button>
          )}
        </div>
      </nav>
    </div>
  );
}
