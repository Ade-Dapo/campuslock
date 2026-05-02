import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, Check, X, Zap, Target, Rocket } from 'lucide-react';
import { SubscriptionTier } from '../types';

interface PaywallProps {
  isOpen: boolean;
  onClose: () => void;
  onUpgrade: (tier: SubscriptionTier) => void;
  currentTier: SubscriptionTier;
  featureName?: string;
}

const PLANS = [
  {
    id: 'starter' as SubscriptionTier,
    name: 'Starter AI',
    price: '$2',
    description: 'Entry-level help for occasional users.',
    icon: Zap,
    color: 'blue',
    features: [
      'Dispute assistant',
      'Seller response drafting',
      'Basic chat suggestions',
      'Simple complaint summary',
      '20 AI requests/month'
    ]
  },
  {
    id: 'growth' as SubscriptionTier,
    name: 'Growth AI',
    price: '$5',
    description: 'Better tools for active student sellers.',
    icon: Target,
    color: 'emerald',
    features: [
      'Everything in Starter',
      'Listing enhancer (rewrite)',
      'Image/Listing quality feedback',
      'Stronger dispute summaries',
      '100 AI requests/month'
    ]
  },
  {
    id: 'power' as SubscriptionTier,
    name: 'Power AI',
    price: '$10',
    description: 'Full AI copilot for power sellers.',
    icon: Rocket,
    color: 'violet',
    features: [
      'Everything in Growth',
      'Advanced dispute timeline',
      'Risk/Fraud insight signals',
      'Premium seller optimization',
      '500 AI requests/month'
    ]
  }
];

export const Paywall: React.FC<PaywallProps> = ({ isOpen, onClose, onUpgrade, currentTier, featureName }) => {
  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
          />
          
          <motion.div 
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="relative w-full max-w-4xl bg-white rounded-[32px] shadow-2xl overflow-hidden flex flex-col md:flex-row"
          >
            {/* Left Side: Info */}
            <div className="md:w-1/3 bg-zinc-900 p-8 text-white flex flex-col justify-between">
              <div>
                <div className="w-12 h-12 bg-white/10 rounded-2xl flex items-center justify-center mb-6">
                  <Sparkles className="w-6 h-6 text-amber-400" />
                </div>
                <h2 className="text-3xl font-bold mb-4 leading-tight">
                  Unlock {featureName || 'Premium AI'}
                </h2>
                <p className="text-zinc-400 text-sm leading-relaxed mb-6">
                  Upgrade your CampusLock experience with Gemini-powered assistance. Resolve disputes faster, create better listings, and trade with confidence.
                </p>
                
                <div className="space-y-4">
                  <div className="flex items-start gap-3">
                    <div className="w-5 h-5 rounded-full bg-emerald-500/20 flex items-center justify-center shrink-0 mt-0.5">
                      <Check className="w-3 h-3 text-emerald-400" />
                    </div>
                    <p className="text-xs text-zinc-300">Faster dispute filing & resolution</p>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="w-5 h-5 rounded-full bg-emerald-500/20 flex items-center justify-center shrink-0 mt-0.5">
                      <Check className="w-3 h-3 text-emerald-400" />
                    </div>
                    <p className="text-xs text-zinc-300">Professional seller responses</p>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="w-5 h-5 rounded-full bg-emerald-500/20 flex items-center justify-center shrink-0 mt-0.5">
                      <Check className="w-3 h-3 text-emerald-400" />
                    </div>
                    <p className="text-xs text-zinc-300">Optimized listings that sell faster</p>
                  </div>
                </div>
              </div>
              
              <button 
                onClick={onClose}
                className="mt-8 text-zinc-500 hover:text-white text-xs font-bold uppercase tracking-widest flex items-center gap-2 transition-colors"
              >
                <X className="w-4 h-4" /> Dismiss
              </button>
            </div>
            
            {/* Right Side: Plans */}
            <div className="md:w-2/3 p-8 bg-zinc-50 grid grid-cols-1 md:grid-cols-3 gap-4 overflow-y-auto max-h-[80vh] md:max-h-none">
              {PLANS.map((plan) => {
                const Icon = plan.icon;
                const isCurrent = currentTier === plan.id;
                
                return (
                  <div 
                    key={plan.id}
                    className={`relative p-6 rounded-2xl border-2 transition-all flex flex-col ${
                      isCurrent 
                        ? 'border-zinc-900 bg-white shadow-lg scale-105 z-10' 
                        : 'border-zinc-200 bg-white hover:border-zinc-300'
                    }`}
                  >
                    {isCurrent && (
                      <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-zinc-900 text-white text-[10px] font-bold px-3 py-1 rounded-full uppercase tracking-widest">
                        Current
                      </div>
                    )}
                    
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center mb-4 ${
                      plan.color === 'blue' ? 'bg-blue-100 text-blue-600' :
                      plan.color === 'emerald' ? 'bg-emerald-100 text-emerald-600' :
                      'bg-violet-100 text-violet-600'
                    }`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    
                    <h3 className="font-bold text-zinc-900 mb-1">{plan.name}</h3>
                    <div className="flex items-baseline gap-1 mb-2">
                      <span className="text-2xl font-black text-zinc-900">{plan.price}</span>
                      <span className="text-zinc-500 text-xs">/mo</span>
                    </div>
                    
                    <p className="text-[10px] text-zinc-500 mb-4 leading-relaxed">
                      {plan.description}
                    </p>
                    
                    <div className="space-y-2 mb-6 flex-grow">
                      {plan.features.map((feature, i) => (
                        <div key={i} className="flex items-start gap-2">
                          <Check className="w-3 h-3 text-zinc-400 mt-0.5 shrink-0" />
                          <span className="text-[10px] text-zinc-600">{feature}</span>
                        </div>
                      ))}
                    </div>
                    
                    <button 
                      onClick={() => onUpgrade(plan.id)}
                      disabled={isCurrent}
                      className={`w-full py-3 rounded-xl text-xs font-bold transition-all ${
                        isCurrent 
                          ? 'bg-zinc-100 text-zinc-400 cursor-not-allowed'
                          : 'bg-zinc-900 text-white hover:bg-zinc-800 active:scale-95'
                      }`}
                    >
                      {isCurrent ? 'Active' : 'Upgrade'}
                    </button>
                  </div>
                );
              })}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
