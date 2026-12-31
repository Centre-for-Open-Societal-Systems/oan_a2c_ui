import { useKnownText } from '@/i18n/useKnownText';
import { KpiStat } from '@/features/leads/types/leads.types';
import { CheckCircle2, ClipboardList, Clock, FileCheck, FileText, Users, XCircle } from 'lucide-react';

interface LeadKpiCardProps {
  stat: KpiStat;
  index: number;
}

function getKpiIconCfg(id: string) {
  switch (id) {
    case 'total': return { bg: 'bg-blue-100', icon: <Users size={28} className="text-icon-blue" /> };
    case 'active': return { bg: 'bg-green-100', icon: <ClipboardList size={28} className="text-brand-green-dark" /> };
    case 'verified': return { bg: 'bg-teal-100', icon: <CheckCircle2 size={28} className="text-brand-green-dark" /> };
    case 'processed': return { bg: 'bg-info-wash', icon: <FileCheck size={28} className="text-icon-cyan" /> };
    case 'rejected': return { bg: 'bg-red-100', icon: <XCircle size={28} className="text-icon-red" /> };
    case 'dormant': return { bg: 'bg-gold-wash', icon: <Clock size={28} className="text-icon-gold" /> };
    default: return { bg: 'bg-slate-100', icon: <FileText size={28} className="text-icon-slate" /> };
  }
}

function LeadKpiCard({ stat, index }: LeadKpiCardProps) {
  const known = useKnownText();
  const cfg = getKpiIconCfg(stat.id);

  return (
    <div
      className="relative h-full bg-white border border-legacy-e9e9e9 rounded-2xl shadow-sm px-4 py-2 sm:px-5 sm:py-3 hover:-translate-y-0.5 hover:shadow-lg transition-all overflow-hidden flex items-center justify-between gap-2"
      style={{ animationDelay: `${index * 60}ms` }}
    >
      <div className="min-w-0 flex-1">
        <p className="text-text-muted font-bold text-sm sm:text-base leading-snug">{known(stat.label)}</p>
        <p className="mt-1 sm:mt-1.5 text-2xl sm:text-3xl font-bold text-text-primary">{stat.display}</p>
      </div>
      <div className={`flex h-11 w-11 sm:h-12 sm:w-12 shrink-0 items-center justify-center rounded-xl ${cfg.bg}`}>
        {cfg.icon}
      </div>
    </div>
  );
}

export default LeadKpiCard;
