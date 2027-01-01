'use client';

import { useTranslations } from 'next-intl';
// eslint-disable-next-line boundaries/dependencies -- TODO (2026-08-23): needs to be fixed later; hiding for now as this existed before our changes
import { LeadLayoutGrid } from '@/features/leads/components/LeadLayoutGrid';
// eslint-disable-next-line boundaries/dependencies -- TODO (2026-08-23): needs to be fixed later; hiding for now as this existed before our changes
import { useLeadInitialization } from '@/features/leads/hooks/useLeadInitialization';
// eslint-disable-next-line boundaries/dependencies -- TODO (2026-08-23): needs to be fixed later; hiding for now as this existed before our changes
import { selectLeads } from '@/features/leads/store/leadSlice';
import {
    fetchActivitiesThunk, fetchCallDetailsThunk, fetchLeadDetailsThunk, fetchLeadMetadataThunk, fetchLeadProfileThunk, fetchVisitSchedulesThunk, selectFarmerState, selectIsLeadTerminal, selectLeadDuplicateOf, selectLeadFirstName,
    selectLeadLastName, selectLeadPhoneNumber, selectLeadStatus, selectVisitState
} from '@/features/new-lead';
import { ActivitySection } from '@/features/new-lead/components/ActivitySection';
import { BankStatusUpdatesSection } from '@/features/new-lead/components/BankStatusUpdatesSection';
import { CallDetailsSection } from '@/features/new-lead/components/CallDetailsSection';
import { ConsentFinalizationSection, ConsentManagementSection, selectConsentState } from '@/features/consent';
import { CreditInformationSection } from '@/features/new-lead/components/CreditInformationSection';
import { FarmerDetailsSection } from '@/features/new-lead/components/FarmerDetailsSection';
import { InteractionTimelineCard } from '@/features/new-lead/components/InteractionTimelineCard';
import { LeadAssignmentCard } from '@/features/new-lead/components/LeadAssignmentCard';
import LeadContextBanner from '@/features/new-lead/components/LeadContextBanner';
import { LeadDashboardActions } from '@/features/new-lead/components/LeadDashboardActions';
import { LeadInfoSection } from '@/features/new-lead/components/LeadInfoSection';
import { ScheduleVisitCard } from '@/features/new-lead/components/ScheduleVisitCard';
import { VoiceNoteCard } from '@/features/new-lead/components/VoiceNoteCard';
import { useCanWorkLead } from '@/features/new-lead/hooks/useCanWorkLead';
import { normalizeLeadId } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { useEffect } from 'react';

interface NewLeadDashboardProps {
    id?: string;
}

export function NewLeadDashboard({ id }: NewLeadDashboardProps) {
  const tx = useTranslations('app');
    const dispatch = useAppDispatch();
    useLeadInitialization(id);
    // For someone who only views leads, a disabled fieldset keeps the details readable and
    // their controls inert. It does not reach links, so sections with links check it too.
    const canWorkLead = useCanWorkLead();

    useEffect(() => {
        dispatch(fetchLeadMetadataThunk());
        if (id) {
            dispatch(fetchLeadDetailsThunk(id));
            dispatch(fetchVisitSchedulesThunk(id));
            dispatch(fetchLeadProfileThunk(id));
            dispatch(fetchActivitiesThunk(id));
            dispatch(fetchCallDetailsThunk(id));
        }
    }, [dispatch, id]);

    const leads = useAppSelector(selectLeads);
    const leadStatus = useAppSelector(selectLeadStatus);
    const isLeadTerminal = useAppSelector(selectIsLeadTerminal);
    const leadDuplicateOf = useAppSelector(selectLeadDuplicateOf);
    const { farmerDetails } = useAppSelector(selectFarmerState);
    const visitState = useAppSelector(selectVisitState);
    const { isOtpVerified, consentDate, duplicateOf: consentDuplicateOf } = useAppSelector(selectConsentState);
    const leadPhoneNumber = useAppSelector(selectLeadPhoneNumber);
    const leadFirstName = useAppSelector(selectLeadFirstName);
    const leadLastName = useAppSelector(selectLeadLastName);

    const currentLead = id ? leads.find(l => l.id.replace('#', '') === id.replace('#', '')) : null;
    const normalizedLeadId = normalizeLeadId(id ?? '');
    const currentVisitSchedule =
        visitState.visitSchedule?.id &&
        normalizeLeadId(visitState.visitSchedule.leadId) === normalizedLeadId
            ? visitState.visitSchedule
            : null;
    const schedulesLoadedForLead = visitState.schedulesLoadedForLeadId === normalizedLeadId;
    const hasScheduledVisit = schedulesLoadedForLead
        ? Boolean(currentVisitSchedule)
        : Boolean(currentLead?.visitDate) || Boolean(currentVisitSchedule);
    const displayedVisitDate =
        currentVisitSchedule?.date ?? (schedulesLoadedForLead ? undefined : currentLead?.visitDate ?? undefined);
    const effectiveDuplicateOf = leadDuplicateOf || currentLead?.duplicateOf || farmerDetails?.duplicateOf || consentDuplicateOf || null;

    const titleBanner = id ? (
        <LeadContextBanner
            leadId={`#${id}`}
            actionType="view"
            farmerName={leadFirstName ? `${leadFirstName} ${leadLastName}` : undefined}
            location={farmerDetails?.location || undefined}
            phoneNumber={leadPhoneNumber || undefined}
            status={leadStatus}
            statusLabel={farmerDetails?.statusLabel}
            duplicateOf={effectiveDuplicateOf}
            isTerminal={isLeadTerminal}
            actions={canWorkLead ? <LeadDashboardActions leadId={`#${id}`} status={leadStatus} /> : undefined}
        />
    ) : (
        <div className="flex flex-row justify-between items-center p-6 w-full bg-white border border-line-soft rounded-xl shadow-[0px_4px_6px_-1px_rgba(0,0,0,0.05),0px_2px_4px_-1px_rgba(0,0,0,0.03)] hover:-translate-y-1 hover:shadow-lg transition-all duration-300">
            <div className="flex flex-col items-start gap-1">
                <h2 className="font-roboto font-bold text-2xl leading-8 text-ink">
                    {tx('createNewLead')}
                </h2>
                <p className="font-roboto font-normal text-sm leading-5 text-muted">
                    {tx('manuallyEnterLeadDetailsToBeginThe')}
                </p>
            </div>
        </div>
    );

    const sidebar = (
        <>
            <fieldset disabled={Boolean(id) && !canWorkLead} className="contents">
                <ScheduleVisitCard
                    isScheduled={hasScheduledVisit}
                    visitDate={displayedVisitDate}
                    location={currentVisitSchedule?.location || undefined}
                />
            </fieldset>
            {id && <LeadAssignmentCard />}
            {id && <InteractionTimelineCard />}
        </>
    );

    return (
        <LeadLayoutGrid titleBanner={titleBanner} sidebar={sidebar} isViewMode={Boolean(id)}>
            {id && <VoiceNoteCard />}
            <LeadInfoSection />
            {id && <BankStatusUpdatesSection />}
            <fieldset disabled={Boolean(id) && !canWorkLead} className="contents">
                <ConsentManagementSection />
                {isOtpVerified && !consentDate && !farmerDetails?.farmer_profile_created && <ConsentFinalizationSection />}
                <FarmerDetailsSection />
                <CreditInformationSection canWorkLead={canWorkLead} />
                <CallDetailsSection />
                <ActivitySection />
            </fieldset>
        </LeadLayoutGrid>
    );
}
