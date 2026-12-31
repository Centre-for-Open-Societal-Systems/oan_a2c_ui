'use client';

import { useTranslations } from 'next-intl';
import { useAppSelector } from '@/store/hooks';
import { Ban, Check, Clock, History, MapPin, XCircle } from 'lucide-react';
import { selectVisitState } from '../store/visitSlice';

export function VisitHistoryCard() {
  const tx = useTranslations('app');
    const { visitHistory } = useAppSelector(selectVisitState);

    return (
        <div className="flex flex-col items-start p-5 gap-6 w-full bg-white border border-line-soft shadow-[0px_4px_6px_-1px_rgba(0,0,0,0.05),0px_2px_4px_-1px_rgba(0,0,0,0.03)] hover:-translate-y-1 hover:shadow-lg transition-all duration-300 rounded-xl">

            {/* Header */}
            <div className="flex flex-row items-center pb-3 w-full border-b border-black/10">
                <div className="flex flex-row items-center gap-2">
                    <History size={16} className="text-navy" />
                    <h2 className="font-roboto font-semibold text-base leading-6 text-gray-900">
                        {tx('visitHistory')}
                    </h2>
                </div>
            </div>

            {/* Timeline Container */}
            <div className="flex flex-col items-start pl-3 gap-6 w-full relative">
                {visitHistory && visitHistory.length > 0 ? (
                    visitHistory.map((visit, index) => {
                        const statusKey = (visit.status ?? '').toLowerCase();
                        const isCompleted = /complet/.test(statusKey);
                        const isMissed = /miss/.test(statusKey);
                        const isCancelled = /cancel/.test(statusKey);
                        const isOpen = visit.is_terminal === false;

                        let Icon = Clock;
                        let iconColorClass = "text-gray-500";
                        let bgClass = "bg-gray-100";
                        let borderColorClass = "border-gray-200";
                        let label = tx('scheduledVisit');

                        if (isCompleted) {
                            Icon = Check;
                            iconColorClass = "text-brand-green-dark";
                            bgClass = "bg-green-50";
                            borderColorClass = "border-green-200";
                            label = tx('completedVisit');
                        } else if (isMissed) {
                            Icon = XCircle;
                            iconColorClass = "text-icon-red";
                            bgClass = "bg-red-50";
                            borderColorClass = "border-red-200";
                            label = tx('missedVisit');
                        } else if (isCancelled) {
                            Icon = Ban;
                            iconColorClass = "text-gray-600";
                            bgClass = "bg-gray-100";
                            borderColorClass = "border-gray-300";
                            label = tx('cancelledVisit');
                        } else if (isOpen) {
                            Icon = Clock;
                            iconColorClass = "text-icon-blue";
                            bgClass = "bg-blue-50";
                            borderColorClass = "border-blue-200";
                            label = tx('scheduledVisit');
                        }

                        // Format date
                        let formattedDate = visit.visit_date;
                        try {
                            const d = new Date(visit.visit_date);
                            if (!isNaN(d.getTime())) {
                                formattedDate = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
                            }
                        } catch {}

                        const locationText = visit.meeting_location || (visit.region ? `${visit.region}, ${visit.zone}` : '');

                        return (
                            <div key={visit.name || index} className="flex flex-col items-start w-full relative group">
                                {/* Connector Line (except for last item) */}
                                {index < visitHistory.length - 1 && (
                                    <div className="absolute left-0 top-6 bottom-[-24px] w-[1px] bg-gray-200 z-0"></div>
                                )}

                                {/* Icon Bubble */}
                                <div className={`absolute flex justify-center items-center w-6 h-6 left-[-12px] top-[4px] ${bgClass} border ${borderColorClass} rounded-full z-10 transition-transform group-hover:scale-110`}>
                                    <Icon size={12} className={iconColorClass} strokeWidth={2.5} />
                                </div>

                                <div className="flex flex-col items-start pl-6 gap-[2px] w-full min-w-0">
                                    <div className="flex flex-row justify-between items-start w-full gap-2">
                                        <h4 className="font-roboto font-medium text-sm leading-5 text-gray-900 min-w-0 break-words [overflow-wrap:anywhere]">
                                            {label}
                                        </h4>
                                        <span className="font-roboto font-normal text-xs leading-4 text-gray-500 whitespace-nowrap shrink-0 pt-[2px]">
                                            {formattedDate} {visit.visit_time?.substring(0, 5)}
                                        </span>
                                    </div>
                                    <div className="font-roboto font-normal text-[14px] leading-[1.4] text-gray-600 pr-4 mt-1 space-y-1 w-full min-w-0">
                                        {locationText && (
                                            <div className="flex items-start gap-1.5 text-xs text-gray-500 min-w-0">
                                                <MapPin size={12} className="shrink-0 mt-0.5" />
                                                <span className="min-w-0 break-words [overflow-wrap:anywhere]">{locationText}</span>
                                            </div>
                                        )}
                                        {isOpen && (
                                            <span className="inline-block px-2 py-0.5 mt-1 rounded text-[10px] font-medium bg-blue-50 text-blue-700 border border-blue-200">
                                                {tx('upcoming')}
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </div>
                        );
                    })
                ) : (
                    <div className="flex items-center justify-center w-full py-4 text-sm text-gray-500 italic">
                        {tx('noVisitHistoryAvailable')}
                    </div>
                )}
            </div>
        </div>
    );
}
